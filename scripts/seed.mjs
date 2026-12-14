import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import {
    FieldValue,
    GeoPoint,
    getFirestore,
    Timestamp,
} from "firebase-admin/firestore";

import { gyms } from "./gym-catalog.mjs";

// Explicit targets only. Local migrations are limited to known demo fixtures.
const args = process.argv.slice(2);
const remote = args.includes("--remote");
const gymsOnly = args.includes("--gyms-only");
const projectId = remote ? process.env.GCLOUD_PROJECT : "demo-gymmate";
if (remote && (!projectId || process.env.SEED_CONFIRM_PROJECT !== projectId)) {
  throw new Error(
    "Remote seed: GCLOUD_PROJECT et SEED_CONFIRM_PROJECT doivent désigner explicitement le même projet.",
  );
}
if (
  remote &&
  (process.env.FIRESTORE_EMULATOR_HOST ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST)
) {
  throw new Error(
    "Retirer les variables des émulateurs avant un seed distant.",
  );
}
if (!remote) {
  process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
  for (const host of [
    process.env.FIRESTORE_EMULATOR_HOST,
    process.env.FIREBASE_AUTH_EMULATOR_HOST,
  ]) {
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host))
      throw new Error("Le seed local exige des émulateurs sur localhost.");
  }
}
const app = initializeApp({
  projectId,
  ...(remote ? { credential: applicationDefault() } : {}),
});
const db = getFirestore(app);
const auth = getAuth(app);
const base = Date.now();
const at = (hours) => Timestamp.fromMillis(base + hours * 3600000);
const timeZone = "Europe/Paris";
const parisDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
}).format(base);
const parisOffset = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" });
function slotTime(day, hour, minute = 0) {
  const local = Date.parse(`${parisDay}T00:00:00Z`) + ((day * 24 + hour) * 60 + minute) * 60000;
  const offset = parisOffset.formatToParts(local).find((part) => part.type === "timeZoneName").value;
  return Timestamp.fromMillis(Date.parse(new Date(local).toISOString().replace("Z", offset.slice(3))));
}
const serverDate = () => FieldValue.serverTimestamp();
const created = [];
const skipped = [];
async function create(path, data) {
  try {
    await db.doc(path).create(data);
    created.push(path);
  } catch (error) {
    if (error.code === 6 || error.code === "already-exists") skipped.push(path);
    else throw error;
  }
}
// Geohash encodes the coordinates available from the venue directory.
function geohash(lat, lng, precision = 9) {
  const alphabet = "0123456789bcdefghjkmnpqrstuvwxyz";
  const bounds = [
    [-180, 180],
    [-90, 90],
  ];
  let output = "",
    bit = 0,
    value = 0,
    axis = 0;
  while (output.length < precision) {
    const mid = (bounds[axis][0] + bounds[axis][1]) / 2;
    const coordinate = axis === 0 ? lng : lat;
    const high = coordinate >= mid;
    value = value * 2 + Number(high);
    bounds[axis][high ? 0 : 1] = mid;
    axis = 1 - axis;
    if (++bit === 5) {
      output += alphabet[value];
      bit = 0;
      value = 0;
    }
  }
  return output;
}
for (const [id, { coordinates, ...details }] of Object.entries(gyms)) {
  const ref = db.doc(`gyms/${id}`);
  const [lat, lng] = coordinates ?? [];
  const position = coordinates
    ? { location: new GeoPoint(lat, lng), geohash: geohash(lat, lng) }
    : {};
  await db.runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const current = snapshot.data();
    if (!snapshot.exists) {
      tx.create(ref, { ...details, ...position, createdAt: serverDate() });
    } else if (
      !remote && /^Adresse fictive de démonstration [—-] /.test(current.address ?? "")
    ) {
      tx.update(ref, { ...details, ...position });
    } else if (!remote && current.address === details.address && current.website === details.website) {
      const additions = Object.fromEntries(
        Object.entries({ ...details, ...position }).filter(([field]) => current[field] == null),
      );
      if (Object.keys(additions).length) tx.update(ref, additions);
    }
  });
}
if (!gymsOnly) {
  const password = remote ? process.env.SEED_PASSWORD : "GymMateDemo2026!";
  if (!password || password.length < 12)
    throw new Error(
      "Définir SEED_PASSWORD (12 caractères minimum) pour les comptes distants.",
    );
  const accounts = [
    ["lina", "Lina", "gym_sqy", "beginner", "Remise en forme", ["Musculation", "Cardio"], [[2, 1080, 1140], [4, 1110, 1200], [6, 600, 660]]],
    ["sami", "Sami", "gym_sqy", "intermediate", "Régularité", ["Musculation", "Cardio"], [[2, 1080, 1140], [5, 1080, 1170], [7, 600, 690]]],
    ["nora", "Nora", "gym_paris", "beginner", "Cardio", ["Cardio", "Fitness"], [[1, 1050, 1140], [3, 1080, 1170], [6, 660, 720]]],
    ["jade", "Jade", "gym_sqy", "intermediate", "Travailler la mobilité", ["Yoga", "Fitness"], [[1, 720, 780], [4, 1110, 1200], [7, 630, 720]]],
    ["malik", "Malik", "gym_sqy", "advanced", "Améliorer mon endurance", ["Cardio", "Cross-training"], [[2, 450, 510], [5, 1080, 1170], [6, 600, 690]]],
    ["ines", "Inès", "gym_versailles", "beginner", "Reprendre le sport", ["Fitness", "Cardio"], [[1, 1080, 1140], [3, 720, 780], [6, 570, 630]]],
    ["theo", "Théo", "gym_paris", "intermediate", "Gagner en force", ["Musculation", "Cross-training"], [[2, 1080, 1170], [4, 1080, 1170], [7, 660, 750]]],
    ["zoe", "Zoé", "gym_boisdarcy", "beginner", "Mieux bouger au quotidien", ["Yoga", "Cardio"], [[3, 1080, 1140], [5, 1080, 1140], [6, 600, 660]]],
    ["yanis", "Yanis", "gym_montigny", "advanced", "Préparer une course", ["Cardio", "Musculation"], [[1, 450, 510], [4, 1080, 1170], [7, 540, 630]]],
    ["emma", "Emma", "gym_voisins", "intermediate", "Renforcer le dos", ["Yoga", "Musculation"], [[2, 720, 780], [4, 1080, 1140], [6, 660, 720]]],
    ["leo", "Léo", "gym_saintcyr", "beginner", "Tenir deux entraînements par semaine", ["Fitness", "Cross-training"], [[1, 1080, 1140], [3, 1080, 1140], [7, 600, 660]]],
  ];
  const ids = {};
  for (const [key, name, gymId, level, goal, sports, slots] of accounts) {
    // Fixed namespace, never adopts an unrelated account with a matching email.
    const uid = `GymMateSeed${key[0].toUpperCase()}${key.slice(1)}2026`;
    const email = `${key}@gymmate.example`;
    try {
      const existing = await auth.getUser(uid);
      if (existing.email !== email)
        throw new Error(`Collision UID ${uid}: compte non géré par ce seed.`);
    } catch (error) {
      if (error.code !== "auth/user-not-found") throw error;
      await auth.createUser({ uid, email, password, displayName: name });
    }
    ids[key] = uid;
    const publicProfile = {
      displayName: name,
      city: gyms[gymId].city,
      level,
      goal,
      sports,
      availability: slots.map(([day, start, end]) => ({ day, start, end })),
      bio: "Profil fictif de démonstration.",
      gymId,
    };
    const profileRef = db.doc(`users/${uid}`);
    const memberRef = db.doc(`memberProfilesV1/${uid}`);
    const directoryRef = db.doc(`gymMemberDirectory/${uid}`);
    await db.runTransaction(async (tx) => {
      const [profile, member, directory] = await tx.getAll(profileRef, memberRef, directoryRef);
      if (!profile.exists) {
        tx.create(profileRef, { ...publicProfile, createdAt: serverDate(), updatedAt: serverDate() });
        if (!member.exists) tx.create(memberRef, publicProfile);
      }
      const current = profile.exists ? profile.data() : publicProfile;
      if (!directory.exists && typeof current.gymId === "string" &&
          typeof current.displayName === "string" && Array.isArray(current.sports)) {
        const { displayName, sports, gymId } = current;
        tx.create(directoryRef, { displayName, sports, gymId });
      }
    });
  }
  const members = [ids.lina, ids.sami].sort();
  const pairId = members.join("__");
  const requestData = (status, hours) => ({
    senderId: ids.lina,
    receiverId: ids.sami,
    members,
    gymId: "gym_sqy",
    sport: "Musculation",
    startsAt: at(hours),
    endsAt: at(hours + 1),
    timeZone,
    message: "Séance fictive de démonstration.",
    status,
    createdAt: at(-96),
    respondedAt: status === "pending" ? null : at(-72),
  });
  const demoSlots = [
    ["seedCardioFirst", 36, 1, 2, 12, 15],
    ["seedCardioSecond", 84, 1.5, 4, 18, 30],
    ["seedCardioThird", 132, 1, 6, 10, 0],
    ["seedCardioFourth", 180, 1, 8, 19, 0],
  ];
  const plannedSchedule = [["seedPlanned", 24, 1, 1, 18, 0], ...demoSlots];
  function plannedTimes(hours, duration) {
    const [, , , day, hour, minute] = plannedSchedule.find((slot) => slot[1] === hours);
    const startsAt = slotTime(day, hour, minute);
    return { startsAt, endsAt: Timestamp.fromMillis(startsAt.toMillis() + duration * 3600000) };
  }
  await create("trainingRequests/seedPending", requestData("pending", 48));
  await create("trainingRequests/seedRejected", requestData("rejected", 72));
  // All linked fixtures are committed together, only on the first run.
  await db.runTransaction(async (tx) => {
    const paths = [
      "trainingRequests/seedPlanned",
      "trainingRequests/seedDone",
      "trainingRequests/seedCancelled",
      `relations/${pairId}`,
      `chats/${pairId}`,
      "trainingSessions/seedPlanned",
      "trainingSessions/seedDone",
      "trainingSessions/seedCancelled",
      `chats/${pairId}/messages/seedHello`,
      `chats/${pairId}/messages/seedReply`,
    ];
    const snapshots = await tx.getAll(...paths.map((p) => db.doc(p)));
    if (snapshots.every((s) => s.exists)) return;
    if (snapshots.some((s) => s.exists))
      throw new Error(
        "Jeu lié partiellement présent : aucune donnée écrasée. Utiliser un émulateur vierge.",
      );
    for (const [id, hours, status] of [
      ["seedPlanned", 24, "planned"],
      ["seedDone", -48, "done"],
      ["seedCancelled", 96, "cancelled"],
    ]) {
      const r = {
        ...requestData("accepted", hours),
        ...(status === "planned" ? plannedTimes(hours, 1) : {}),
      };
      tx.create(db.doc(`trainingRequests/${id}`), r);
      tx.create(db.doc(`trainingSessions/${id}`), {
        requestId: id,
        relationId: pairId,
        members,
        gymId: r.gymId,
        sport: r.sport,
        startsAt: r.startsAt,
        endsAt: r.endsAt,
        timeZone: r.timeZone,
        status,
        createdAt: at(-72),
        updatedAt: status === "planned" ? at(-72) : at(-1),
      });
    }
    tx.create(db.doc(`relations/${pairId}`), {
      members,
      gymId: "gym_sqy",
      sourceRequestId: "seedPlanned",
      createdAt: at(-72),
    });
    tx.create(db.doc(`chats/${pairId}`), {
      relationId: pairId,
      members,
      createdAt: at(-72),
    });
    tx.create(db.doc(`chats/${pairId}/messages/seedHello`), {
      senderId: ids.lina,
      text: "Salut Sami, prêt pour notre séance ?",
      createdAt: at(-2),
    });
    tx.create(db.doc(`chats/${pairId}/messages/seedReply`), {
      senderId: ids.sami,
      text: "Oui, à bientôt à la salle !",
      createdAt: at(-1),
    });
  });
  const demoPair = [ids.lina, ids.malik].sort();
  const demoPairId = demoPair.join("__");
  const demoRequest = (hours, duration) => ({
    ...requestData("accepted", hours),
    senderId: ids.malik,
    receiverId: ids.lina,
    members: demoPair,
    sport: "Cardio",
    ...plannedTimes(hours, duration),
  });
  if (!remote) {
    for (const [id, hours, duration] of plannedSchedule) {
      const requestRef = db.doc(`trainingRequests/${id}`);
      const sessionRef = db.doc(`trainingSessions/${id}`);
      await db.runTransaction(async (tx) => {
        const [request, session] = await tx.getAll(requestRef, sessionRef);
        const r = request.data();
        const s = session.data();
        if (r?.status !== "accepted" || s?.status !== "planned" ||
            r.gymId !== "gym_sqy" || s.requestId !== id ||
            r.receiverId !== (id === "seedPlanned" ? ids.sami : ids.lina) ||
            r.senderId !== (id === "seedPlanned" ? ids.lina : ids.malik) ||
            !(r.startsAt instanceof Timestamp) || !(r.endsAt instanceof Timestamp) ||
            !(r.createdAt instanceof Timestamp) ||
            !r.startsAt.isEqual(s.startsAt) || !r.endsAt.isEqual(s.endsAt) ||
            r.startsAt.toMillis() - r.createdAt.toMillis() !== (hours + 96) * 3600000 ||
            r.endsAt.toMillis() - r.startsAt.toMillis() !== duration * 3600000) return;

        const times = plannedTimes(hours, duration);
        tx.update(requestRef, times);
        tx.update(sessionRef, { ...times, updatedAt: serverDate() });
      });
    }
  }
  // Add a second pair without touching the existing Lina/Sami demo data.
  await db.runTransaction(async (tx) => {
    const relation = db.doc(`relations/${demoPairId}`);
    const chat = db.doc(`chats/${demoPairId}`);
    const fixtures = demoSlots.map(([id, hours, duration]) => ({
      request: db.doc(`trainingRequests/${id}`),
      session: db.doc(`trainingSessions/${id}`),
      data: demoRequest(hours, duration),
    }));
    const snapshots = await tx.getAll(
      relation,
      chat,
      ...fixtures.flatMap(({ request, session }) => [request, session]),
    );
    if (snapshots.every((snapshot) => snapshot.exists)) return;
    if (snapshots.some((snapshot) => snapshot.exists))
      throw new Error("Jeu de séances Lina/Malik incomplet. Aucune donnée écrasée.");

    tx.create(relation, {
      members: demoPair,
      gymId: "gym_sqy",
      sourceRequestId: fixtures[0].request.id,
      createdAt: at(-72),
    });
    tx.create(chat, { relationId: demoPairId, members: demoPair, createdAt: at(-72) });
    for (const { request, session, data } of fixtures) {
      tx.create(request, data);
      tx.create(session, {
        requestId: request.id,
        relationId: demoPairId,
        members: data.members,
        gymId: data.gymId,
        sport: data.sport,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        timeZone: data.timeZone,
        status: "planned",
        createdAt: at(-72),
        updatedAt: at(-72),
      });
    }
  });
  await create("trainingRequests/seedPendingForLina", {
    ...requestData("pending", 204),
    senderId: ids.jade,
    receiverId: ids.lina,
    members: [ids.jade, ids.lina].sort(),
    sport: "Fitness",
  });
  console.log(`Comptes : ${accounts.map(([key]) => `${key}@gymmate.example`).join(", ")}`);
  console.log(
    remote
      ? "Mot de passe : valeur fournie dans SEED_PASSWORD (comptes nouveaux uniquement)."
      : "Mot de passe local : GymMateDemo2026!",
  );
}
console.log(
  JSON.stringify(
    {
      projectId,
      created,
      preserved: skipped,
      linkedFixtures: gymsOnly ? "omitted" : "created or preserved",
    },
    null,
    2,
  ),
);
