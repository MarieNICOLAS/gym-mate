import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp, GeoPoint, FieldValue } from 'firebase-admin/firestore';

// Explicit targets only. No deletion, no overwriting existing documents/accounts.
const args = process.argv.slice(2);
const remote = args.includes('--remote');
const gymsOnly = args.includes('--gyms-only');
const projectId = remote ? process.env.GCLOUD_PROJECT : 'demo-gymmate';
if (remote && (!projectId || process.env.SEED_CONFIRM_PROJECT !== projectId)) {
  throw new Error('Remote seed: GCLOUD_PROJECT et SEED_CONFIRM_PROJECT doivent désigner explicitement le même projet.');
}
if (remote && (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
  throw new Error('Retirer les variables des émulateurs avant un seed distant.');
}
if (!remote) {
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
  for (const host of [process.env.FIRESTORE_EMULATOR_HOST, process.env.FIREBASE_AUTH_EMULATOR_HOST]) {
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host)) throw new Error('Le seed local exige des émulateurs sur localhost.');
  }
}
const app = initializeApp({ projectId, ...(remote ? { credential: applicationDefault() } : {}) });
const db = getFirestore(app);
const auth = getAuth(app);
const base = Date.now();
const at = hours => Timestamp.fromMillis(base + hours * 3600000);
const serverDate = () => FieldValue.serverTimestamp();
const created = [];
const skipped = [];
async function create(path, data) {
  try { await db.doc(path).create(data); created.push(path); }
  catch (error) { if (error.code === 6 || error.code === 'already-exists') skipped.push(path); else throw error; }
}
// Geohash encodes the exact seeded coordinates; locations are illustrative only.
function geohash(lat, lng, precision = 9) {
  const alphabet = '0123456789bcdefghjkmnpqrstuvwxyz';
  const bounds = [[-180, 180], [-90, 90]];
  let output = '', bit = 0, value = 0, axis = 0;
  while (output.length < precision) {
    const mid = (bounds[axis][0] + bounds[axis][1]) / 2;
    const coordinate = axis === 0 ? lng : lat;
    const high = coordinate >= mid;
    value = value * 2 + Number(high);
    bounds[axis][high ? 0 : 1] = mid;
    axis = 1 - axis;
    if (++bit === 5) { output += alphabet[value]; bit = 0; value = 0; }
  }
  return output;
}
const gyms = [
  ['gym_sqy', 'Campus Gym SQY', 'Guyancourt', 48.770, 2.073],
  ['gym_versailles', 'Studio Forme Versailles', 'Versailles', 48.804, 2.130],
  ['gym_paris', 'Campus Training Paris', 'Paris', 48.857, 2.352],
];
for (const [id, name, city, lat, lng] of gyms) {
  await create(`gyms/${id}`, { name, city, address: `Adresse fictive de démonstration — ${city}`,
    createdAt: serverDate(), location: new GeoPoint(lat, lng), geohash: geohash(lat, lng) });
}
if (!gymsOnly) {
  const password = remote ? process.env.SEED_PASSWORD : 'GymMateDemo2026!';
  if (!password || password.length < 12) throw new Error('Définir SEED_PASSWORD (12 caractères minimum) pour les comptes distants.');
  const accounts = [
    ['lina', 'Lina', 'gym_sqy', 'Guyancourt', 'beginner', 'Remise en forme'],
    ['sami', 'Sami', 'gym_sqy', 'Guyancourt', 'intermediate', 'Régularité'],
    ['nora', 'Nora', 'gym_paris', 'Paris', 'beginner', 'Cardio'],
  ];
  const ids = {};
  for (const [key, name, gymId, city, level, goal] of accounts) {
    // Fixed namespace, never adopts an unrelated account with a matching email.
    const uid = `GymMateSeed${name}2026`;
    const email = `${key}@gymmate.example`;
    try {
      const existing = await auth.getUser(uid);
      if (existing.email !== email) throw new Error(`Collision UID ${uid}: compte non géré par ce seed.`);
    } catch (error) {
      if (error.code !== 'auth/user-not-found') throw error;
      await auth.createUser({ uid, email, password, displayName: name });
    }
    ids[key] = uid;
    await create(`users/${uid}`, { displayName: name, city, level, goal,
      sports: ['Musculation', 'Cardio'], availability: [{ day: 2, start: 1080, end: 1140 }],
      bio: 'Profil fictif de démonstration.', gymId, createdAt: serverDate(), updatedAt: serverDate() });
  }
  const members = [ids.lina, ids.sami].sort();
  const pairId = members.join('__');
  const requestData = (status, hours) => ({ senderId: ids.lina, receiverId: ids.sami, members,
    gymId: 'gym_sqy', sport: 'Musculation', startsAt: at(hours), endsAt: at(hours + 1),
    timeZone: 'Europe/Paris', message: 'Séance fictive de démonstration.', status,
    createdAt: at(-96), respondedAt: status === 'pending' ? null : at(-72) });
  await create('trainingRequests/seedPending', requestData('pending', 48));
  await create('trainingRequests/seedRejected', requestData('rejected', 72));
  // All linked fixtures are committed together, only on the first run.
  await db.runTransaction(async tx => {
    const paths = ['trainingRequests/seedPlanned', 'trainingRequests/seedDone', 'trainingRequests/seedCancelled',
      `relations/${pairId}`, `chats/${pairId}`, 'trainingSessions/seedPlanned', 'trainingSessions/seedDone',
      'trainingSessions/seedCancelled', `chats/${pairId}/messages/seedHello`, `chats/${pairId}/messages/seedReply`];
    const snapshots = await tx.getAll(...paths.map(p => db.doc(p)));
    if (snapshots.every(s => s.exists)) return;
    if (snapshots.some(s => s.exists)) throw new Error('Jeu lié partiellement présent : aucune donnée écrasée. Utiliser un émulateur vierge.');
    for (const [id, hours, status] of [['seedPlanned', 24, 'planned'], ['seedDone', -48, 'done'], ['seedCancelled', 96, 'cancelled']]) {
      const r = requestData('accepted', hours);
      tx.create(db.doc(`trainingRequests/${id}`), r);
      tx.create(db.doc(`trainingSessions/${id}`), { requestId: id, relationId: pairId, members,
        gymId: r.gymId, sport: r.sport, startsAt: r.startsAt, endsAt: r.endsAt, timeZone: r.timeZone,
        status, createdAt: at(-72), updatedAt: status === 'planned' ? at(-72) : at(-1) });
    }
    tx.create(db.doc(`relations/${pairId}`), { members, gymId: 'gym_sqy', sourceRequestId: 'seedPlanned', createdAt: at(-72) });
    tx.create(db.doc(`chats/${pairId}`), { relationId: pairId, members, createdAt: at(-72) });
    tx.create(db.doc(`chats/${pairId}/messages/seedHello`), { senderId: ids.lina, text: 'Salut Sami, prêt pour notre séance ?', createdAt: at(-2) });
    tx.create(db.doc(`chats/${pairId}/messages/seedReply`), { senderId: ids.sami, text: 'Oui, à bientôt à la salle !', createdAt: at(-1) });
  });
  console.log('Comptes : lina@gymmate.example, sami@gymmate.example, nora@gymmate.example');
  console.log(remote ? 'Mot de passe : valeur fournie dans SEED_PASSWORD (comptes nouveaux uniquement).' : 'Mot de passe local : GymMateDemo2026!');
}
console.log(JSON.stringify({ projectId, created, preserved: skipped, linkedFixtures: gymsOnly ? 'omitted' : 'created or preserved' }, null, 2));
