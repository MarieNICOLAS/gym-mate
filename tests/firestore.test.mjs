import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    serverTimestamp,
    setDoc,
    Timestamp,
    updateDoc,
    writeBatch,
} from "firebase/firestore";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, test } from "node:test";
import { promisify } from "node:util";
import { createDatabaseService } from "../src/services/database.ts";

let env;
const members = ["Alice", "Bob"];
const pair = "Alice__Bob";
const dbFor = (uid) => env.authenticatedContext(uid).firestore();
const service = (uid) => createDatabaseService(dbFor(uid), uid);
const stamp = () => serverTimestamp();
const future = () => Timestamp.fromMillis(Date.now() + 86400000);
const input = () => ({
  receiverId: "Bob",
  gymId: "gym_sqy",
  sport: "Musculation",
  startsAt: future(),
  endsAt: Timestamp.fromMillis(Date.now() + 90000000),
  timeZone: "Europe/Paris",
  message: "À demain !",
});
const laterInput = () => ({
  ...input(),
  startsAt: Timestamp.fromMillis(Date.now() + 172800000),
  endsAt: Timestamp.fromMillis(Date.now() + 176400000),
});
const profile = (gymId = "gym_sqy") => ({
  displayName: "Sportif",
  city: "Guyancourt",
  level: "beginner",
  goal: "Régularité",
  sports: ["Musculation"],
  availability: [{ day: 1, start: 1080, end: 1140 }],
  bio: "",
  gymId,
  createdAt: Timestamp.now(),
  updatedAt: Timestamp.now(),
});

before(async () => {
  // clearFirestore() must never target the developer's demo database.
  const target = process.env.FIRESTORE_EMULATOR_HOST ?? "";
  if (!/^(127\.0\.0\.1|localhost):8180$/.test(target) ||
      !/^(127\.0\.0\.1|localhost):9199$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "")) {
    throw new Error("Utilise npm run db:test avec les émulateurs isolés (8180 et 9199).");
  }
  const [host, port] = target.split(":");
  env = await initializeTestEnvironment({
    projectId: "demo-gymmate",
    firestore: {
      host,
      port: Number(port),
      rules: await readFile(
        new URL("../firestore.rules", import.meta.url),
        "utf8",
      ),
    },
  });
});
after(async () => {
  await env?.cleanup();
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, "gyms/gym_sqy"), { name: "SQY" }),
      setDoc(doc(db, "gyms/gym_paris"), { name: "Paris" }),
      ...["Alice", "Bob", "Carol"].map((uid) =>
        setDoc(
          doc(db, "users", uid),
          profile(uid === "Carol" ? "gym_paris" : "gym_sqy"),
        ),
      ),
    ]);
  });
});

test("photo de profil : publiée seulement aux membres de la même salle", async () => {
  const bob = service("Bob");
  const photoURL = "https://example.org/bob.jpg";
  await assertSucceeds(updateDoc(doc(dbFor("Bob"), "users/Bob"), {
    photoURL,
    updatedAt: stamp(),
  }));
  await assertSucceeds(bob.publishMemberProfile());
  const { gymId, createdAt, updatedAt, ...values } = profile();
  const availability = Array.from({ length: 7 }, (_, index) => ({
    day: index + 1,
    start: 1080,
    end: 1140,
  }));
  await assertSucceeds(bob.saveProfile({ ...values, availability }));

  assert.equal((await service("Alice").getMemberProfile("Bob")).photoURL, photoURL);
  assert.equal((await service("Alice").listGymDirectory("gym_sqy"))[0].photoURL, undefined);
  await assertFails(service("Carol").getMemberProfile("Bob"));
  await assertFails(updateDoc(doc(dbFor("Bob"), "memberProfilesV1/Bob"), {
    photoURL: "https://example.org/forged.jpg",
  }));
  await assertFails(updateDoc(doc(dbFor("Bob"), "users/Bob"), {
    photoURL: "http://example.org/bob.jpg",
    updatedAt: stamp(),
  }));
});

test("personnalisation du profil et restriction au sport du destinataire", async () => {
  const bob = service("Bob");
  const alice = service("Alice");
  const { gymId, createdAt, updatedAt, ...values } = profile();
  const photoURL = "data:image/jpeg;base64,/9j/4AAQ";
  await assertSucceeds(bob.saveProfile({
    ...values, photoURL, age: 27, sex: "female", sports: ["Yoga", "Pilates prénatal"],
  }));
  const shared = await alice.getMemberProfile("Bob");
  assert.equal(shared.age, 27);
  assert.equal(shared.sex, "female");
  assert.equal(shared.photoURL, photoURL);
  const directory = (await alice.listGymDirectory(gymId)).find(({ id }) => id === "Bob");
  assert.deepEqual(directory, { id: "Bob", displayName: values.displayName, gymId, sports: ["Yoga"] });
  await assertFails(updateDoc(doc(dbFor("Bob"), "memberProfilesV1/Bob"), { age: 29 }));
  await assertFails(alice.sendRequest("wrong-sport", input()));
  await assertSucceeds(alice.sendRequest("prenatal", { ...input(), sport: "Pilates prénatal" }));
  await assertFails(bob.saveProfile({ ...values, sex: "male", sports: ["Pilates prénatal"] }));
  await assertSucceeds(bob.saveProfile({ ...values, photoURL: "", age: null, sex: null }));
  const cleared = await alice.getMemberProfile("Bob");
  assert.equal(cleared.photoURL, undefined);
  assert.equal(cleared.age, undefined);
  assert.equal(cleared.sex, undefined);
});

test("catalogue : lecture connectée, aucune écriture cliente", async () => {
  await assertSucceeds(service("Alice").listGyms());
  await assertFails(
    getDocs(collection(env.unauthenticatedContext().firestore(), "gyms")),
  );
  await assertFails(
    setDoc(doc(dbFor("Alice"), "gyms/new"), { name: "Forgée" }),
  );
});
test("profil brouillon, reprise sans écrasement, complétion et salle fixe", async () => {
  const s = service("Dave");
  await assertSucceeds(s.ensureProfile("David"));
  await assertSucceeds(s.ensureProfile("Autre nom"));
  assert.equal((await s.getProfile()).displayName, "David");
  await assertFails(s.chooseGym("gym_sqy"));
  const { gymId, createdAt, updatedAt, ...values } = profile();
  await assertSucceeds(s.saveProfile(values));
  await assertFails(s.chooseGym("inconnue"));
  await assertSucceeds(s.chooseGym("gym_sqy"));
  await assertFails(s.chooseGym("gym_paris"));
  await assertFails(
    updateDoc(doc(dbFor("Dave"), "users/Dave"), {
      email: "secret@example.org",
      updatedAt: stamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(dbFor("Dave"), "users/Dave"), {
      gymId: null,
      updatedAt: stamp(),
    }),
  );
});
test("profils : même salle seulement et validation de chaque disponibilité", async () => {
  assert.equal((await service("Alice").getProfile("Bob")).id, "Bob");
  await assertSucceeds(service("Bob").publishMemberProfile());
  await assertSucceeds(service("Carol").publishMemberProfile());
  assert.deepEqual(
    (await service("Alice").listGymMembers("gym_sqy")).map(
      (member) => member.id,
    ),
    ["Bob"],
  );
  await assertFails(service("Alice").listGymMembers("gym_paris"));
  await assertFails(service("Alice").listGymDirectory("gym_paris"));
  await assertFails(service("Alice").listGymDirectory("gym_empty"));
  await assertFails(getDoc(doc(dbFor("Alice"), "gymMemberDirectory/Carol")));
  await assertFails(getDocs(collection(dbFor("Alice"), "gymMemberDirectory")));
  await assertSucceeds(getDoc(doc(dbFor("Alice"), "gymMemberDirectory/Bob")));
  await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), "gymMemberDirectory")));
  await assertFails(service("Alice").getMemberProfile("Carol"));
  await assertFails(
    setDoc(doc(dbFor("Alice"), "memberProfilesV1/Bob"), { gymId: "gym_sqy" }),
  );
  await assertFails(service("Alice").getProfile("Carol"));
  await assertFails(getDocs(collection(dbFor("Alice"), "users")));
  await assertFails(
    updateDoc(doc(dbFor("Bob"), "users/Alice"), {
      bio: "piraté",
      updatedAt: stamp(),
    }),
  );
  for (const invalid of [
    { day: 8, start: 0, end: 60 },
    { day: 1, start: 60, end: 0 },
    { day: 1, start: 0, end: 1500 },
  ]) {
    await assertFails(
      updateDoc(doc(dbFor("Alice"), "users/Alice"), {
        availability: [...profile().availability, invalid],
        updatedAt: stamp(),
      }),
    );
  }
  await assertFails(
    updateDoc(doc(dbFor("Alice"), "users/Alice"), {
      sports: ["Inconnu"],
      updatedAt: stamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(dbFor("Alice"), "users/Alice"), {
      bio: "x".repeat(281),
      updatedAt: stamp(),
    }),
  );
  const seven = Array.from({ length: 7 }, (_, i) => ({
    day: (i % 7) + 1,
    start: i < 7 ? 600 : 1080,
    end: i < 7 ? 660 : 1140,
  }));
  const { gymId, createdAt, updatedAt, ...fields } = profile();
  await assertSucceeds(
    service("Alice").saveProfile({ ...fields, availability: seven }),
  );
  await assertFails(
    updateDoc(doc(dbFor("Alice"), "users/Alice"), {
      availability: [...seven.slice(0, 6), { day: 99, start: 0, end: 10 }],
      updatedAt: stamp(),
    }),
  );
});
test("profil absent : création, conservation des dates et de la salle, champs interdits", async () => {
  const s = service("Dave");
  assert.equal(await s.getOwnProfileFromServer(), null);
  const { gymId, createdAt, updatedAt, ...values } = profile();
  await assertSucceeds(s.saveProfile(values));
  const created = await s.getOwnProfileFromServer();
  assert.equal(created.gymId, null);
  await assertSucceeds(s.chooseGym("gym_sqy"));
  await assertSucceeds(s.saveProfile({ ...values, goal: "Progression" }));
  const updated = await s.getOwnProfileFromServer();
  assert.equal(
    (await service("Alice").getMemberProfile("Dave")).goal,
    "Progression",
  );
  assert.equal(updated.gymId, "gym_sqy");
  assert.ok(created.createdAt.isEqual(updated.createdAt));
  assert.equal(updated.goal, "Progression");
  await assertFails(
    updateDoc(doc(dbFor("Dave"), "users/Dave"), {
      displayName: " x ",
      updatedAt: stamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(dbFor("Dave"), "users/Dave"), {
      city: " x ",
      updatedAt: stamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(dbFor("Dave"), "users/Dave"), {
      createdAt: stamp(),
      updatedAt: stamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(dbFor("Alice"), "users/Dave"), {
      goal: "Autre",
      updatedAt: stamp(),
    }),
  );
});
test("profil historique privé : lisible par son propriétaire uniquement", async () => {
  await env.withSecurityRulesDisabled((context) =>
    updateDoc(doc(context.firestore(), "users/Bob"), {
      email: "private@example.test",
    }),
  );
  await assertSucceeds(service("Bob").getProfile());
  await assertFails(service("Alice").getProfile("Bob"));
  await assertSucceeds(service("Bob").publishMemberProfile());
  const publicProfile = await service("Alice").getMemberProfile("Bob");
  assert.equal(publicProfile.email, undefined);
  await assertFails(
    updateDoc(doc(dbFor("Bob"), "memberProfilesV1/Bob"), {
      email: "private@example.test",
    }),
  );
  await assertFails(
    updateDoc(doc(dbFor("Bob"), "memberProfilesV1/Bob"), {
      displayName: "Faux",
    }),
  );
  await env.withSecurityRulesDisabled((context) =>
    updateDoc(doc(context.firestore(), "users/Bob"), {
      bio: { secret: "private" },
    }),
  );
  await assertFails(service("Bob").publishMemberProfile());
});
test("demande : création, retry stable, listes reçues/envoyées, tiers refusé", async () => {
  const i = input();
  assert.equal(await service("Alice").sendRequest("request1", i), "created");
  assert.equal(
    await service("Alice").sendRequest("request1", i),
    "already-created",
  );
  assert.equal(
    (await service("Bob").listRequests("received", "pending")).length,
    1,
  );
  assert.equal((await service("Alice").listRequests("sent")).length, 1);
  await assertFails(service("Carol").getRequest("request1"));
  // Test server rules directly, without client-side calendar checks.
  for (const [id, fields] of [
    ["otherGym", { receiverId: "Carol", members: ["Alice", "Carol"] }],
    ["past", { startsAt: Timestamp.fromMillis(0) }],
    ["end", { endsAt: Timestamp.fromMillis(0) }],
    ["long", { message: "x".repeat(501) }],
  ]) {
    await assertFails(setDoc(doc(dbFor("Alice"), "trainingRequests", id), {
      ...i, senderId: "Alice", members, ...fields,
      status: "pending", createdAt: stamp(), respondedAt: null,
    }));
  }
  await assert.rejects(
    service("Alice").sendRequest("self", { ...input(), receiverId: "Alice" }),
  );
  await assertFails(
    setDoc(doc(dbFor("Bob"), "trainingRequests/forged"), {
      ...input(),
      senderId: "Alice",
      members,
      status: "pending",
      createdAt: stamp(),
      respondedAt: null,
    }),
  );
});
test("agenda : concurrence entre appareils, doublon inverse et séance déjà planifiée", async () => {
  const proposal = input();
  const results = await Promise.allSettled(["a", "b"].map((id) =>
    service("Alice").sendRequest(id, proposal)));
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  const sent = await service("Alice").listRequests("sent");
  assert.equal(sent.length, 1);
  await assert.rejects(service("Bob").sendRequest("inverse", {
    ...proposal, receiverId: "Alice",
  }), /déjà proposé/);
  await service("Bob").respondToRequest(sent[0].id, "accepted");
  await assert.rejects(service("Alice").sendRequest("duplicate", proposal), /séance prévue/);
  await assertFails(getDoc(doc(dbFor("Carol"), "planningVersions/Alice")));
  await assertFails(setDoc(doc(dbFor("Carol"), "planningVersions/Alice__Bob"), { updatedAt: stamp() }));
  await assertFails(setDoc(doc(dbFor("Alice"), "planningVersions/Alice"), { updatedAt: stamp(), extra: true }));
});

test("agenda : deux partenaires proposent le même créneau au même destinataire", async () => {
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "users/Dave"), profile()));
  const proposal = input();
  await service("Alice").sendRequest("a", proposal);
  await service("Dave").sendRequest("b", proposal);
  const decisions = await Promise.allSettled(["a", "b"].map((id) =>
    service("Bob").respondToRequest(id, "accepted")));
  assert.equal(decisions.filter((result) => result.status === "fulfilled").length, 1);
  const bob = service("Bob");
  assert.equal((await bob.listSessions()).length, 1);
  const pending = await bob.listRequests("received", "pending");
  assert.equal(pending.length, 1);
  await assert.rejects(bob.respondToRequest(pending[0].id, "accepted"), /séance prévue/);
  await assertSucceeds(bob.respondToRequest(pending[0].id, "rejected"));
});

test("une demande expirée ne compte plus dans les invitations", async () => {
  await service("Alice").sendRequest("expired", input());
  await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), "trainingRequests/expired"), {
    startsAt: Timestamp.fromMillis(0),
  }));
  const bob = service("Bob");
  const count = await new Promise((resolve) => {
    const stop = bob.subscribeToPendingRequestCount((n) => { stop(); resolve(n); });
  });
  assert.equal(count, 0);
  await assert.rejects(bob.respondToRequest("expired", "accepted"), /passé/);
});

test("refus : destinataire uniquement, aucune relation créée", async () => {
  await service("Alice").sendRequest("r", input());
  await assert.rejects(service("Alice").respondToRequest("r", "accepted"));
  await assertFails(
    updateDoc(doc(dbFor("Alice"), "trainingRequests/r"), {
      status: "accepted",
      respondedAt: stamp(),
    }),
  );
  await service("Bob").respondToRequest("r", "rejected");
  assert.deepEqual(await service("Alice").listRelations(), []);
  assert.deepEqual(await service("Bob").listChats(), []);
  assert.equal(
    await service("Bob").respondToRequest("r", "rejected"),
    "already-processed",
  );
  assert.equal(
    (await getDoc(doc(dbFor("Alice"), "relations", pair))).exists(),
    false,
  );
  await assert.rejects(service("Bob").respondToRequest("r", "accepted"));
});
test("acceptation atomique : un statut isolé et une séance forgée sont refusés", async () => {
  await service("Alice").sendRequest("r", input());
  await assertFails(
    updateDoc(doc(dbFor("Bob"), "trainingRequests/r"), {
      status: "accepted",
      respondedAt: stamp(),
    }),
  );
  await assertFails(
    setDoc(doc(dbFor("Bob"), "relations", pair), {
      members,
      gymId: "gym_sqy",
      sourceRequestId: "r",
      createdAt: stamp(),
    }),
  );
  await assertFails(
    setDoc(doc(dbFor("Bob"), "chats", pair), {
      members,
      relationId: pair,
      createdAt: stamp(),
    }),
  );
  const r = (await getDoc(doc(dbFor("Bob"), "trainingRequests/r"))).data();
  const db = dbFor("Bob");
  const batch = writeBatch(db);
  batch.update(doc(db, "trainingRequests/r"), {
    status: "accepted",
    respondedAt: stamp(),
  });
  batch.set(doc(db, "relations", pair), {
    members,
    gymId: "gym_sqy",
    sourceRequestId: "r",
    createdAt: stamp(),
  });
  batch.set(doc(db, "chats", pair), {
    members,
    relationId: pair,
    createdAt: stamp(),
  });
  batch.set(doc(db, "trainingSessions/r"), {
    requestId: "r",
    relationId: pair,
    members,
    gymId: r.gymId,
    sport: r.sport,
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    timeZone: r.timeZone,
    status: "planned",
    createdAt: stamp(),
    updatedAt: stamp(),
    forged: true,
  });
  await assertFails(batch.commit());
  assert.equal((await service("Bob").getRequest("r")).status, "pending");
});
test("acceptation concurrente/rejouée : une relation, un chat et une séance par demande", async () => {
  await service("Alice").sendRequest("r", input());
  await Promise.all([
    service("Bob").respondToRequest("r", "accepted"),
    service("Bob").respondToRequest("r", "accepted"),
  ]);
  assert.equal(
    await service("Bob").respondToRequest("r", "accepted"),
    "already-processed",
  );
  await service("Alice").sendRequest("r2", laterInput());
  await service("Bob").respondToRequest("r2", "accepted");
  for (const uid of members) {
    const relations = await service(uid).listRelations();
    assert.deepEqual(relations.map((relation) => relation.id), [pair]);
    assert.equal(relations[0].sourceRequestId, "r");
    assert.deepEqual(relations[0].members, members);
  }
  assert.deepEqual(await service("Carol").listRelations(), []);
  assert.equal((await service("Bob").listChats()).length, 1);
  assert.equal((await service("Alice").listSessions()).length, 2);
  await assertFails(getDoc(doc(dbFor("Carol"), "relations", pair)));
  await assertFails(getDoc(doc(dbFor("Carol"), "chats", pair)));
  await assertFails(getDoc(doc(dbFor("Carol"), "trainingSessions/r")));
});
test("séance : annulation conserve le chat, done seulement après la fin", async () => {
  await service("Alice").sendRequest("r", input());
  await service("Bob").respondToRequest("r", "accepted");
  await assertFails(service("Alice").changeSessionStatus("r", "done"));
  await assertFails(
    updateDoc(doc(dbFor("Alice"), "trainingSessions/r"), {
      sport: "Yoga",
      updatedAt: stamp(),
    }),
  );
  await assertFails(service("Carol").changeSessionStatus("r", "cancelled"));
  await assertSucceeds(service("Alice").changeSessionStatus("r", "cancelled"));
  await assertFails(service("Bob").changeSessionStatus("r", "done"));
  assert.equal((await service("Bob").listChats()).length, 1);
  await service("Alice").sendRequest("r2", input());
  await service("Bob").respondToRequest("r2", "accepted");
  await env.withSecurityRulesDisabled((c) =>
    updateDoc(doc(c.firestore(), "trainingSessions/r2"), {
      endsAt: Timestamp.fromMillis(0),
    }),
  );
  await assertFails(service("Alice").changeSessionStatus("r2", "cancelled"));
  await assertSucceeds(service("Bob").changeSessionStatus("r2", "done"));
  await assertFails(deleteDoc(doc(dbFor("Alice"), "relations", pair)));
});
test("un tiers de la même salle peut consulter le profil mais pas la conversation", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "users/Dave"), profile());
  });
  const third = service("Dave");
  await assertSucceeds(third.getProfile("Bob"));
  await service("Alice").sendRequest("r", input());
  await service("Bob").respondToRequest("r", "accepted");
  await service("Alice").sendMessage(pair, "m", "Bonjour");
  assert.deepEqual(await third.listChats(), []);
  assert.deepEqual(await third.listRelations(), []);
  await assertFails(third.getChat(pair));
  await assertFails(third.getRelation(pair));
  await assertFails(getDocs(collection(dbFor("Dave"), "chats", pair, "messages")));
  await assertFails(third.sendMessage(pair, "other", "Intrusion"));
});

test("messages : relation requise, auteur réel, immutabilité, tiers et texte vide refusés", async () => {
  await assertFails(
    service("Alice").sendMessage(pair, "m", "Avant acceptation"),
  );
  await service("Alice").sendRequest("r", input());
  await service("Bob").respondToRequest("r", "accepted");
  await service("Alice").sendMessage(pair, "m", "Bonjour");
  await service("Alice").sendMessage(pair, "m", "Bonjour");
  await assert.rejects(service("Alice").sendMessage(pair, "empty", "  "));
  await assertFails(
    setDoc(doc(dbFor("Bob"), `chats/${pair}/messages/forged`), {
      senderId: "Alice",
      text: "Faux",
      createdAt: stamp(),
    }),
  );
  await assertFails(
    setDoc(doc(dbFor("Bob"), `chats/${pair}/messages/empty`), {
      senderId: "Bob",
      text: "   ",
      createdAt: stamp(),
    }),
  );
  await assertFails(service("Carol").sendMessage(pair, "other", "Intrusion"));
  await assertFails(
    getDocs(collection(dbFor("Carol"), `chats/${pair}/messages`)),
  );
  await assertFails(
    updateDoc(doc(dbFor("Alice"), `chats/${pair}/messages/m`), {
      text: "Modifié",
    }),
  );
  await service("Alice").sendRequest("r2", laterInput());
  await service("Bob").respondToRequest("r2", "rejected");
  await assertSucceeds(
    service("Bob").sendMessage(pair, "reply", "Le chat reste ouvert"),
  );
  const messages = await new Promise((resolve, reject) => {
    let stop = () => {};
    stop = service("Bob").subscribeMessages(
      pair,
      (rows) => {
        if (rows.length === 2) {
          stop();
          resolve(rows);
        }
      },
      reject,
    );
  });
  assert.equal(messages.length, 2);
});
test("chat : un abonnement déjà ouvert reçoit le nouveau message une seule fois", { timeout: 15000 }, async () => {
  const alice = service("Alice");
  const bob = service("Bob");
  await alice.sendRequest("live", input());
  await bob.respondToRequest("live", "accepted");
  let stop = () => {};
  try {
    const rows = await new Promise((resolve, reject) => {
      let sent = false;
      stop = bob.subscribeMessages(pair, (items) => {
        if (!sent) {
          sent = true;
          void alice.sendMessage(pair, "liveMessage", "À demain").catch(reject);
        } else if (items.some((item) => item.id === "liveMessage" && item.createdAt)) {
          resolve(items);
        }
      }, reject);
    });
    assert.deepEqual(rows.map((item) => item.text), ["À demain"]);
    await assert.rejects(alice.sendMessage(pair, "liveMessage", "Autre texte"));
  } finally {
    stop();
  }
});
test("lecture des messages : accusé privé, lié à un message et monotone", async () => {
  await service("Alice").sendRequest("r", input());
  await service("Bob").respondToRequest("r", "accepted");
  await service("Alice").sendMessage(pair, "first", "Bonjour");
  await service("Alice").sendMessage(pair, "second", "À bientôt");
  const bob = dbFor("Bob");
  const path = `chats/${pair}/reads/Bob`;
  const position = async (id) => ({
    id,
    createdAt: (await getDoc(doc(bob, `chats/${pair}/messages/${id}`))).data().createdAt,
  });
  const first = await position("first");
  const second = await position("second");
  await assertFails(setDoc(doc(bob, path), { ...first, id: "missing" }));
  await assertFails(setDoc(doc(dbFor("Alice"), path), first));
  await assertFails(setDoc(doc(dbFor("Carol"), `chats/${pair}/reads/Carol`), first));
  await assertSucceeds(service("Bob").markChatRead(pair, second));
  await assertSucceeds(service("Bob").markChatRead(pair, first));
  assert.equal((await getDoc(doc(bob, path))).data().id, "second");
  await assertFails(setDoc(doc(bob, path), first));
  await assertFails(getDoc(doc(dbFor("Alice"), path)));
});

test("inscription push : le jeton est privé et lié au compte authentifié", async () => {
  const token = "ExponentPushToken[test_device_123]";
  const alice = doc(dbFor("Alice"), "messagePushDevices", token);
  const bob = doc(dbFor("Bob"), "messagePushDevices", token);
  await assertFails(setDoc(alice, { uid: "Bob", updatedAt: stamp() }));
  await assertSucceeds(setDoc(alice, { uid: "Alice", updatedAt: stamp() }));
  await assertFails(getDoc(alice));
  await assertFails(deleteDoc(bob));
  await assertSucceeds(setDoc(bob, { uid: "Bob", updatedAt: stamp() }));
  await assertFails(deleteDoc(alice));
  await assertSucceeds(deleteDoc(bob));
});

test("clé de paire absente : accès limité aux deux UID exacts", async () => {
  await assertSucceeds(getDoc(doc(dbFor("Alice"), "relations/Alice__Bob")));
  await assertFails(getDoc(doc(dbFor("Carol"), "relations/Alice__Bob")));
  await assertFails(getDoc(doc(dbFor("Alice"), "relations/AliceX__Bob")));
  await assertFails(getDoc(doc(dbFor("Alice"), "relations/Bob__Alice")));
});

test("seed complet et rejouable : comptes Auth, toutes les collections, aucune réécriture", async () => {
  await env.clearFirestore();
  const exec = promisify(execFile);
  await exec(process.execPath, ["scripts/seed.mjs"]);
  const lina = service("GymMateSeedLina2026");
  const sami = service("GymMateSeedSami2026");
  const gyms = await lina.listGyms();
  const membersAtSqy = await lina.listGymMembers("gym_sqy");
  assert.equal(membersAtSqy.length, 7);
  assert.deepEqual(
    membersAtSqy.map((member) => member.displayName).sort(),
    ["Jeanne", "Louis", "Pierre", "Lucie", "Gabriel", "Cécile", "Antoine"].sort(),
  );
  assert.equal((await lina.getProfile()).displayName, "Marie");
  assert.ok(membersAtSqy.every((member) => member.availability.length >= 3));
  assert.equal(gyms.length, 7);
  assert.ok(
    gyms.every(
      (g) =>
        g.location && g.geohash.length === 9 && !g.address.includes("fictive") && g.website,
    ),
  );
  assert.equal((await lina.listRequests("sent")).length, 5);
  const sessions = await lina.listSessions();
  assert.equal(sessions.length, 7);
  const gymTime = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit",
  });
  assert.deepEqual(
    sessions.filter((session) => session.status === "planned").map(
      (session) => gymTime.format(session.startsAt.toDate()),
    ),
    ["18:00", "12:15", "18:30", "10:00", "19:00"],
  );
  assert.equal(
    sessions.filter((session) => session.status === "planned" && session.startsAt.toMillis() > Date.now()).length,
    5,
  );
  const pending = await new Promise((resolve) => {
    const unsubscribe = lina.subscribeToPendingRequestCount((count) => {
      unsubscribe();
      resolve(count);
    });
  });
  assert.equal(pending, 1);
  assert.equal((await sami.listChats()).length, 1);
  const before = await lina.getRequest("seedPlanned");
  await exec(process.execPath, ["scripts/seed.mjs"]);
  const after = await lina.getRequest("seedPlanned");
  assert.ok(before.startsAt.isEqual(after.startsAt));
  assert.deepEqual(await lina.listSessions(), sessions);
  // Reproduce the old seed's timestamp relative to creation on an imported database.
  const legacyStart = Timestamp.fromMillis(before.createdAt.toMillis() + 120 * 3600000);
  const legacyEnd = Timestamp.fromMillis(legacyStart.toMillis() + 3600000);
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    const legacyTimes = { startsAt: legacyStart, endsAt: legacyEnd };
    batch.update(doc(db, "trainingRequests/seedPlanned"), legacyTimes);
    batch.update(doc(db, "trainingSessions/seedPlanned"), legacyTimes);
    await batch.commit();
  });
  await exec(process.execPath, ["scripts/seed.mjs"]);
  const repairedRequest = await lina.getRequest("seedPlanned");
  const repairedSession = (await lina.listSessions()).find(({ id }) => id === "seedPlanned");
  assert.equal(gymTime.format(repairedRequest.startsAt.toDate()), "18:00");
  assert.ok(repairedRequest.startsAt.isEqual(repairedSession.startsAt));
  assert.ok(repairedRequest.endsAt.isEqual(repairedSession.endsAt));
  await assertFails(service("GymMateSeedNora2026").getRequest("seedPlanned"));
  // Auth emulator REST verifies that these are usable accounts, not just profiles.
  const login = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "lina@gymmate.example",
        password: "GymMateDemo2026!",
        returnSecureToken: true,
      }),
    },
  );
  assert.equal(login.status, 200);
  assert.equal((await login.json()).localId, "GymMateSeedLina2026");
});
