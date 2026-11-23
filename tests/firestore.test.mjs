import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch, deleteDoc } from 'firebase/firestore';
import { createDatabaseService } from '../src/services/database.ts';

let env;
const members = ['Alice', 'Bob'];
const pair = 'Alice__Bob';
const dbFor = uid => env.authenticatedContext(uid).firestore();
const service = uid => createDatabaseService(dbFor(uid), uid);
const stamp = () => serverTimestamp();
const future = () => Timestamp.fromMillis(Date.now() + 86400000);
const input = () => ({ receiverId: 'Bob', gymId: 'gym_sqy', sport: 'Musculation', startsAt: future(),
  endsAt: Timestamp.fromMillis(Date.now() + 90000000), timeZone: 'Europe/Paris', message: 'À demain !' });
const profile = (gymId = 'gym_sqy') => ({ displayName: 'Sportif', city: 'Guyancourt', level: 'beginner',
  goal: 'Régularité', sports: ['Musculation'], availability: [{ day: 1, start: 1080, end: 1140 }], bio: '', gymId,
  createdAt: Timestamp.now(), updatedAt: Timestamp.now() });

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-gymmate', firestore: {
    host: '127.0.0.1', port: 8080, rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8'),
  } });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, 'gyms/gym_sqy'), { name: 'SQY' }), setDoc(doc(db, 'gyms/gym_paris'), { name: 'Paris' }),
      ...['Alice', 'Bob', 'Carol'].map(uid => setDoc(doc(db, 'users', uid), profile(uid === 'Carol' ? 'gym_paris' : 'gym_sqy'))),
    ]);
  });
});

test('catalogue : lecture connectée, aucune écriture cliente', async () => {
  await assertSucceeds(service('Alice').listGyms());
  await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), 'gyms')));
  await assertFails(setDoc(doc(dbFor('Alice'), 'gyms/new'), { name: 'Forgée' }));
});
test('profil brouillon, reprise sans écrasement, complétion et salle fixe', async () => {
  const s = service('Dave');
  await assertSucceeds(s.ensureProfile('David'));
  await assertSucceeds(s.ensureProfile('Autre nom'));
  assert.equal((await s.getProfile()).displayName, 'David');
  await assertFails(s.chooseGym('gym_sqy'));
  const { gymId, createdAt, updatedAt, ...values } = profile();
  await assertSucceeds(s.saveProfile(values));
  await assertFails(s.chooseGym('inconnue'));
  await assertSucceeds(s.chooseGym('gym_sqy'));
  await assertFails(s.chooseGym('gym_paris'));
  await assertFails(updateDoc(doc(dbFor('Dave'), 'users/Dave'), { email: 'secret@example.org', updatedAt: stamp() }));
  await assertFails(updateDoc(doc(dbFor('Dave'), 'users/Dave'), { gymId: null, updatedAt: stamp() }));
});
test('profils : même salle seulement et validation de chaque disponibilité', async () => {
  assert.deepEqual((await service('Alice').listGymMembers('gym_sqy')).map(p => p.id), ['Bob']);
  await assertFails(service('Alice').getProfile('Carol'));
  await assertFails(getDocs(collection(dbFor('Alice'), 'users')));
  await assertFails(updateDoc(doc(dbFor('Bob'), 'users/Alice'), { bio: 'piraté', updatedAt: stamp() }));
  for (const invalid of [{ day: 8, start: 0, end: 60 }, { day: 1, start: 60, end: 0 }, { day: 1, start: 0, end: 1500 }]) {
    await assertFails(updateDoc(doc(dbFor('Alice'), 'users/Alice'), {
      availability: [...profile().availability, invalid], updatedAt: stamp(),
    }));
  }
  await assertFails(updateDoc(doc(dbFor('Alice'), 'users/Alice'), { sports: ['Inconnu'], updatedAt: stamp() }));
  await assertFails(updateDoc(doc(dbFor('Alice'), 'users/Alice'), { bio: 'x'.repeat(281), updatedAt: stamp() }));
  const seven = Array.from({ length: 7 }, (_, i) => ({ day: i % 7 + 1, start: i < 7 ? 600 : 1080, end: i < 7 ? 660 : 1140 }));
  await assertSucceeds(updateDoc(doc(dbFor('Alice'), 'users/Alice'), { availability: seven, updatedAt: stamp() }));
  await assertFails(updateDoc(doc(dbFor('Alice'), 'users/Alice'), { availability: [...seven.slice(0, 6), { day: 99, start: 0, end: 10 }], updatedAt: stamp() }));
});
test('demande : création, retry stable, listes reçues/envoyées, tiers refusé', async () => {
  const i = input();
  assert.equal(await service('Alice').sendRequest('request1', i), 'created');
  assert.equal(await service('Alice').sendRequest('request1', i), 'already-created');
  assert.equal((await service('Bob').listRequests('received', 'pending')).length, 1);
  assert.equal((await service('Alice').listRequests('sent')).length, 1);
  await assertFails(service('Carol').getRequest('request1'));
  await assertFails(service('Alice').sendRequest('otherGym', { ...input(), receiverId: 'Carol' }));
  await assertFails(service('Alice').sendRequest('past', { ...input(), startsAt: Timestamp.fromMillis(0) }));
  await assertFails(service('Alice').sendRequest('end', { ...input(), endsAt: Timestamp.fromMillis(0) }));
  await assertFails(service('Alice').sendRequest('long', { ...input(), message: 'x'.repeat(501) }));
  await assert.rejects(service('Alice').sendRequest('self', { ...input(), receiverId: 'Alice' }));
  await assertFails(setDoc(doc(dbFor('Bob'), 'trainingRequests/forged'), {
    ...input(), senderId: 'Alice', members, status: 'pending', createdAt: stamp(), respondedAt: null,
  }));
});
test('refus : destinataire uniquement, aucune relation créée', async () => {
  await service('Alice').sendRequest('r', input());
  await assert.rejects(service('Alice').respondToRequest('r', 'accepted'));
  await assertFails(updateDoc(doc(dbFor('Alice'), 'trainingRequests/r'), { status: 'accepted', respondedAt: stamp() }));
  await service('Bob').respondToRequest('r', 'rejected');
  assert.equal(await service('Bob').respondToRequest('r', 'rejected'), 'already-processed');
  assert.equal((await getDoc(doc(dbFor('Alice'), 'relations', pair))).exists(), false);
  await assert.rejects(service('Bob').respondToRequest('r', 'accepted'));
});
test('acceptation atomique : un statut isolé et une séance forgée sont refusés', async () => {
  await service('Alice').sendRequest('r', input());
  await assertFails(updateDoc(doc(dbFor('Bob'), 'trainingRequests/r'), { status: 'accepted', respondedAt: stamp() }));
  await assertFails(setDoc(doc(dbFor('Bob'), 'relations', pair), { members, gymId: 'gym_sqy', sourceRequestId: 'r', createdAt: stamp() }));
  await assertFails(setDoc(doc(dbFor('Bob'), 'chats', pair), { members, relationId: pair, createdAt: stamp() }));
  const r = (await getDoc(doc(dbFor('Bob'), 'trainingRequests/r'))).data();
  const db = dbFor('Bob');
  const batch = writeBatch(db);
  batch.update(doc(db, 'trainingRequests/r'), { status: 'accepted', respondedAt: stamp() });
  batch.set(doc(db, 'relations', pair), { members, gymId: 'gym_sqy', sourceRequestId: 'r', createdAt: stamp() });
  batch.set(doc(db, 'chats', pair), { members, relationId: pair, createdAt: stamp() });
  batch.set(doc(db, 'trainingSessions/r'), { requestId: 'r', relationId: pair, members, gymId: r.gymId,
    sport: r.sport, startsAt: r.startsAt, endsAt: r.endsAt, timeZone: r.timeZone,
    status: 'planned', createdAt: stamp(), updatedAt: stamp(), forged: true });
  await assertFails(batch.commit());
  assert.equal((await service('Bob').getRequest('r')).status, 'pending');
});
test('acceptation concurrente/rejouée : une relation, un chat et une séance par demande', async () => {
  await service('Alice').sendRequest('r', input());
  await Promise.all([service('Bob').respondToRequest('r', 'accepted'), service('Bob').respondToRequest('r', 'accepted')]);
  assert.equal(await service('Bob').respondToRequest('r', 'accepted'), 'already-processed');
  await service('Alice').sendRequest('r2', input());
  await service('Bob').respondToRequest('r2', 'accepted');
  assert.equal((await service('Alice').listRelations()).length, 1);
  assert.equal((await service('Bob').listChats()).length, 1);
  assert.equal((await service('Alice').listSessions()).length, 2);
  await assertFails(getDoc(doc(dbFor('Carol'), 'relations', pair)));
  await assertFails(getDoc(doc(dbFor('Carol'), 'chats', pair)));
  await assertFails(getDoc(doc(dbFor('Carol'), 'trainingSessions/r')));
});
test('séance : annulation conserve le chat, done seulement après la fin', async () => {
  await service('Alice').sendRequest('r', input());
  await service('Bob').respondToRequest('r', 'accepted');
  await assertFails(service('Alice').changeSessionStatus('r', 'done'));
  await assertFails(updateDoc(doc(dbFor('Alice'), 'trainingSessions/r'), { sport: 'Yoga', updatedAt: stamp() }));
  await assertFails(service('Carol').changeSessionStatus('r', 'cancelled'));
  await assertSucceeds(service('Alice').changeSessionStatus('r', 'cancelled'));
  await assertFails(service('Bob').changeSessionStatus('r', 'done'));
  assert.equal((await service('Bob').listChats()).length, 1);
  await service('Alice').sendRequest('r2', input());
  await service('Bob').respondToRequest('r2', 'accepted');
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), 'trainingSessions/r2'), { endsAt: Timestamp.fromMillis(0) }));
  await assertSucceeds(service('Bob').changeSessionStatus('r2', 'done'));
  await assertFails(deleteDoc(doc(dbFor('Alice'), 'relations', pair)));
});
test('messages : relation requise, auteur réel, immutabilité, tiers et texte vide refusés', async () => {
  await assertFails(service('Alice').sendMessage(pair, 'm', 'Avant acceptation'));
  await service('Alice').sendRequest('r', input());
  await service('Bob').respondToRequest('r', 'accepted');
  await service('Alice').sendMessage(pair, 'm', 'Bonjour');
  await service('Alice').sendMessage(pair, 'm', 'Bonjour');
  await assert.rejects(service('Alice').sendMessage(pair, 'empty', '  '));
  await assertFails(setDoc(doc(dbFor('Bob'), `chats/${pair}/messages/forged`), { senderId: 'Alice', text: 'Faux', createdAt: stamp() }));
  await assertFails(setDoc(doc(dbFor('Bob'), `chats/${pair}/messages/empty`), { senderId: 'Bob', text: '   ', createdAt: stamp() }));
  await assertFails(service('Carol').sendMessage(pair, 'other', 'Intrusion'));
  await assertFails(getDocs(collection(dbFor('Carol'), `chats/${pair}/messages`)));
  await assertFails(updateDoc(doc(dbFor('Alice'), `chats/${pair}/messages/m`), { text: 'Modifié' }));
  await service('Alice').sendRequest('r2', input());
  await service('Bob').respondToRequest('r2', 'rejected');
  await assertSucceeds(service('Bob').sendMessage(pair, 'reply', 'Le chat reste ouvert'));
  const messages = await new Promise((resolve, reject) => {
    let stop = () => {};
    stop = service('Bob').subscribeMessages(pair, rows => { if (rows.length === 2) { stop(); resolve(rows); } }, reject);
  });
  assert.equal(messages.length, 2);
});
test('clé de paire absente : accès limité aux deux UID exacts', async () => {
  await assertSucceeds(getDoc(doc(dbFor('Alice'), 'relations/Alice__Bob')));
  await assertFails(getDoc(doc(dbFor('Carol'), 'relations/Alice__Bob')));
  await assertFails(getDoc(doc(dbFor('Alice'), 'relations/AliceX__Bob')));
  await assertFails(getDoc(doc(dbFor('Alice'), 'relations/Bob__Alice')));
});

test('seed complet et rejouable : comptes Auth, toutes les collections, aucune réécriture', async () => {
  await env.clearFirestore();
  const exec = promisify(execFile);
  await exec(process.execPath, ['scripts/seed.mjs']);
  const lina = service('GymMateSeedLina2026');
  const sami = service('GymMateSeedSami2026');
  const gyms = await lina.listGyms();
  assert.equal(gyms.length, 3);
  assert.ok(gyms.every(g => g.location && g.geohash.length === 9 && g.address.includes('fictive')));
  assert.equal((await lina.listRequests('sent')).length, 5);
  assert.equal((await lina.listSessions()).length, 3);
  assert.equal((await sami.listChats()).length, 1);
  const before = await lina.getRequest('seedPlanned');
  await exec(process.execPath, ['scripts/seed.mjs']);
  const after = await lina.getRequest('seedPlanned');
  assert.ok(before.startsAt.isEqual(after.startsAt));
  assert.equal((await lina.listSessions()).length, 3);
  await assertFails(service('GymMateSeedNora2026').getRequest('seedPlanned'));
  // Auth emulator REST verifies that these are usable accounts, not just profiles.
  const login = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'lina@gymmate.example', password: 'GymMateDemo2026!', returnSecureToken: true }),
  });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).localId, 'GymMateSeedLina2026');
});
