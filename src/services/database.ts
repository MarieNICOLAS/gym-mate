import { checkSchedule, overlaps, requestStatus, ScheduleConflict } from "./training.ts";
import {
    collection,
    deleteField,
    doc,
    documentId,
    getDoc,
    getDocFromServer,
    getDocs,
    getDocsFromServer,
    limit,
    onSnapshot,
    orderBy,
    query,
    runTransaction,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
    type Firestore,
    type QueryConstraint,
    type Timestamp,
    type Transaction,
} from "firebase/firestore";
import type {
    Chat,
    Gym,
    GymMemberSummary,
    MemberProfile,
    Message,
    Profile,
    Relation,
    TrainingRequest,
    TrainingSession,
    WithId,
} from "../types/database";
import { PRENATAL_SPORTS, type ProfileValues } from "./profile-validation.ts";

export function pairFor(a: string, b: string) {
  if (a === b || !/^[A-Za-z0-9]+$/.test(a) || !/^[A-Za-z0-9]+$/.test(b)) {
    throw new Error("Deux UID Firebase distincts sont nécessaires.");
  }
  const members = [a, b].sort() as [string, string];
  return { members, id: members.join("__") };
}

export type ReadPosition = { createdAt: Timestamp; id: string };

export function compareReadPositions(a: ReadPosition, b: ReadPosition) {
  return a.createdAt.seconds - b.createdAt.seconds
    || a.createdAt.nanoseconds - b.createdAt.nanoseconds
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

// Explicit dependencies let the same services run against the emulator in tests.
// uid is the current Auth UID, never an authorization substitute for Firestore rules.
export function createDatabaseService(db: Firestore, uid: string) {
  function memberFields(
    profile: ProfileValues,
    gymId: string,
  ): MemberProfile {
    return {
      displayName: profile.displayName,
      city: profile.city,
      level: profile.level,
      goal: profile.goal,
      sports: profile.sports,
      availability: profile.availability,
      bio: profile.bio ?? "",
      ...(profile.photoURL ? { photoURL: profile.photoURL } : {}),
      ...(profile.age != null ? { age: profile.age } : {}),
      ...(profile.sex != null ? { sex: profile.sex } : {}),
      gymId,
    };
  }
  function publish(tx: Transaction, profile: MemberProfile) {
    const { displayName, sports, gymId } = profile;
    tx.set(doc(db, "memberProfilesV1", uid), profile);
    tx.set(doc(db, "gymMemberDirectory", uid), {
      displayName,
      sports: sports.filter((sport) => !PRENATAL_SPORTS.includes(sport)),
      gymId,
    });
  }

  async function read<T>(path: string): Promise<WithId<T> | null> {
    const result = await getDoc(doc(db, path));
    return result.exists()
      ? ({ ...result.data(), id: result.id } as WithId<T>)
      : null;
  }
  // A local optimistic snapshot is not a server acknowledgement after a failed write.
  async function confirmed<T>(path: string): Promise<T | null> {
    const snapshot = await getDocFromServer(doc(db, path));
    return snapshot.exists() && !snapshot.metadata.hasPendingWrites ? snapshot.data() as T : null;
  }
  async function list<T>(
    path: string,
    ...constraints: QueryConstraint[]
  ): Promise<WithId<T>[]> {
    const result = await getDocs(query(collection(db, path), ...constraints));
    return result.docs.map((d) => ({ ...d.data(), id: d.id }) as WithId<T>);
  }
  // The Web SDK cannot query inside tx.get. Read version documents first.
  // Concurrent submissions touching the same account or pair force a fresh check.
  async function checkCalendar(
    tx: Transaction,
    id: string,
    slot: Pick<TrainingRequest, "startsAt" | "endsAt">,
    recipient?: string,
  ) {
    const versions = [doc(db, "planningVersions", uid)];
    if (recipient) versions.push(doc(db, "planningVersions", pairFor(uid, recipient).id));
    await Promise.all(versions.map((ref) => tx.get(ref)));
    const pending = (field: "senderId" | "receiverId") => getDocsFromServer(query(
      collection(db, "trainingRequests"), where(field, "==", uid), where("status", "==", "pending"),
    ));
    const [outgoing, incoming] = await Promise.all([
      pending("senderId"), recipient ? pending("receiverId") : undefined,
    ]);
    // Read sessions AFTER pending requests so an acceptance cannot fall between reads.
    const planned = await getDocsFromServer(query(
      collection(db, "trainingSessions"), where("members", "array-contains", uid),
      where("endsAt", ">", slot.startsAt),
    ));
    const now = Date.now();
    checkSchedule(
      slot,
      outgoing.docs.filter((r) => r.id !== id).map((r) => r.data() as TrainingRequest),
      planned.docs.filter((s) => s.id !== id).map((s) => s.data() as TrainingSession),
      now,
    );
    if (incoming?.docs.some((row) => {
      const r = row.data() as TrainingRequest;
      return r.senderId === recipient && requestStatus(r, now) === "pending" && overlaps(slot, r);
    })) {
      throw new ScheduleConflict("Ce partenaire t’a déjà proposé ce créneau. Consulte tes demandes reçues.");
    }
    return () => {
      for (const ref of versions) tx.set(ref, { updatedAt: serverTimestamp() });
    };
  }

  return {
    async ensureProfile(displayName: string) {
      const ref = doc(db, "users", uid);
      return runTransaction(db, async (tx) => {
        const existing = await tx.get(ref);
        if (existing.exists()) return;
        tx.set(ref, {
          displayName: displayName.trim(),
          city: "",
          level: null,
          goal: "",
          sports: [],
          availability: [],
          bio: "",
          gymId: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    },
    getProfile: (id = uid) => read<Profile>(`users/${id}`),
    async getOwnProfileFromServer(): Promise<WithId<Profile> | null> {
      const snapshot = await getDocFromServer(doc(db, "users", uid));
      return snapshot.exists()
        ? ({ ...snapshot.data(), id: snapshot.id } as WithId<Profile>)
        : null;
    },
    async saveProfile(values: ProfileValues) {
      const ref = doc(db, "users", uid);
      const fields = {
        displayName: values.displayName.trim(),
        city: values.city.trim(),
        level: values.level,
        goal: values.goal.trim(),
        sports: values.sports,
        availability: values.availability,
        bio: (values.bio ?? "").trim(),
        updatedAt: serverTimestamp(),
      };
      await runTransaction(db, async (tx) => {
        const existing = await tx.get(ref);
        const previous = existing.data() as Profile | undefined;
        const submittedPhoto = values.photoURL?.trim();
        const photoURL = submittedPhoto === undefined
          ? previous?.photoURL
          : submittedPhoto || undefined;
        const age = values.age === undefined ? previous?.age : values.age;
        const sex = values.sex === undefined ? previous?.sex : values.sex;
        if (previous) {
          tx.update(ref, {
            ...fields,
            ...(submittedPhoto === undefined ? {} : { photoURL: photoURL ?? deleteField() }),
            ...(values.age === undefined ? {} : { age: age ?? deleteField() }),
            ...(values.sex === undefined ? {} : { sex: sex ?? deleteField() }),
          });
          if (typeof previous.gymId === "string")
            publish(tx, memberFields({ ...fields, photoURL, age, sex }, previous.gymId));
        } else
          tx.set(ref, {
            ...fields,
            ...(photoURL ? { photoURL } : {}),
            ...(age != null ? { age } : {}),
            ...(sex != null ? { sex } : {}),
            gymId: null,
            createdAt: serverTimestamp(),
          });
      });
    },
    async chooseGym(gymId: string) {
      const ref = doc(db, "users", uid);
      await runTransaction(db, async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists()) throw new Error("Profil introuvable.");
        tx.update(ref, { gymId, updatedAt: serverTimestamp() });
        publish(tx, memberFields(snapshot.data() as Profile, gymId));
      });
    },
    listGyms: () => list<Gym>("gyms"),
    getGym: (id: string) => read<Gym>(`gyms/${id}`),
    async publishMemberProfile() {
      await runTransaction(db, async (tx) => {
        const snapshot = await tx.get(doc(db, "users", uid));
        if (!snapshot.exists()) throw new Error("Profil introuvable.");
        const profile = snapshot.data() as Profile;
        if (!profile.gymId) throw new Error("Salle non sélectionnée.");
        publish(tx, memberFields(profile, profile.gymId));
      });
    },
    getMemberProfile: (id: string) =>
      read<MemberProfile>(`memberProfilesV1/${id}`),
    subscribeMemberProfile(id: string, onChange: (profile: MemberProfile | null) => void) {
      return onSnapshot(doc(db, "memberProfilesV1", id),
        (snapshot) => onChange(snapshot.exists() ? snapshot.data() as MemberProfile : null),
        () => onChange(null),
      );
    },
    listGymDirectory: (gymId: string) =>
      list<GymMemberSummary>("gymMemberDirectory", where("gymId", "==", gymId)),
    listGymMembers: async (gymId: string) =>
      (
        await list<MemberProfile>(
          "memberProfilesV1",
          where("gymId", "==", gymId),
        )
      ).filter((p) => p.id !== uid),
    // Generate ONCE per form submission; retain the ID for retries.
    newRequestId: () => doc(collection(db, "trainingRequests")).id,
    async sendRequest(
      id: string,
      input: {
        receiverId: string;
        gymId: string;
        sport: TrainingRequest["sport"];
        startsAt: Timestamp;
        endsAt: Timestamp;
        timeZone: string;
        message?: string;
      },
    ) {
      const { members } = pairFor(uid, input.receiverId);
      const data = {
        ...input,
        message: (input.message ?? "").trim(),
        senderId: uid,
        members,
        status: "pending",
        respondedAt: null,
        createdAt: serverTimestamp(),
      };
      // Creation-only rules prevent replacing an existing request on retry.
      try {
        await runTransaction(db, async (tx) => {
          const advance = await checkCalendar(tx, id, input, input.receiverId);
          advance();
          tx.set(doc(db, "trainingRequests", id), data);
        });
        return "created" as const;
      } catch (error) {
        const existing = await confirmed<TrainingRequest>(
          `trainingRequests/${id}`,
        ).catch(() => null);
        if (
          existing &&
          existing.senderId === uid &&
          existing.receiverId === input.receiverId &&
          existing.gymId === input.gymId &&
          existing.sport === input.sport &&
          existing.startsAt.isEqual(input.startsAt) &&
          existing.endsAt.isEqual(input.endsAt) &&
          existing.timeZone === input.timeZone &&
          (existing.message ?? "") === data.message
        )
          return "already-created" as const;
        throw error;
      }
    },
    getRequest: (id: string) => read<TrainingRequest>(`trainingRequests/${id}`),
    subscribeToPendingRequestCount(onCount: (count: number) => void) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const stop = onSnapshot(
        query(
          collection(db, "trainingRequests"),
          where("receiverId", "==", uid),
          where("status", "==", "pending"),
        ),
        (snapshot) => {
          clearTimeout(timer);
          const requests = snapshot.docs.map((row) => row.data() as TrainingRequest);
          function refresh() {
            const now = Date.now();
            const pending = requests.filter((r) => requestStatus(r, now) === "pending");
            if (pending.length) {
              const next = pending.reduce((min, r) => Math.min(min, r.startsAt.toMillis()), Infinity);
              timer = setTimeout(refresh, Math.min(2147483647, Math.ceil(next - now)));
            }
            onCount(pending.length);
          }
          refresh();
        },
        () => {
          clearTimeout(timer);
          onCount(0);
        },
      );
      return () => {
        stop();
        clearTimeout(timer);
      };
    },
    listRequests: (
      direction: "received" | "sent",
      status?: TrainingRequest["status"],
    ) =>
      list<TrainingRequest>(
        "trainingRequests",
        where(direction === "received" ? "receiverId" : "senderId", "==", uid),
        ...(status ? [where("status", "==", status)] : []),
        orderBy("createdAt", "desc"),
      ),
    async respondToRequest(id: string, decision: "accepted" | "rejected") {
      const attempt = () =>
        runTransaction(db, async (tx) => {
          const requestRef = doc(db, "trainingRequests", id);
          const snapshot = await tx.get(requestRef);
          if (!snapshot.exists()) throw new Error("Demande introuvable.");
          const r = snapshot.data() as TrainingRequest;
          if (r.receiverId !== uid)
            throw new Error("Seul le destinataire peut répondre.");
          if (r.status !== "pending") {
            if (r.status !== decision)
              throw new Error("Cette demande a déjà reçu une autre réponse.");
            if (decision === "accepted") {
              const p = pairFor(r.senderId, r.receiverId).id;
              const rel = await tx.get(doc(db, "relations", p));
              const chat = await tx.get(doc(db, "chats", p));
              const session = await tx.get(doc(db, "trainingSessions", id));
              if (!rel.exists() || !chat.exists() || !session.exists())
                throw new Error("Acceptation incohérente.");
            }
            return "already-processed" as const;
          }
          if (decision === "accepted") {
            if (r.startsAt.toMillis() <= Date.now())
              throw new Error("Ce créneau est passé.");
            const { id: p, members } = pairFor(r.senderId, r.receiverId);
            const advance = await checkCalendar(tx, id, r);
            const relationRef = doc(db, "relations", p);
            const relation = await tx.get(relationRef); // All reads precede all writes.
            advance();
            if (!relation.exists()) {
              tx.set(relationRef, {
                members,
                gymId: r.gymId,
                sourceRequestId: id,
                createdAt: serverTimestamp(),
              });
              tx.set(doc(db, "chats", p), {
                relationId: p,
                members,
                createdAt: serverTimestamp(),
              });
            }
            tx.set(doc(db, "trainingSessions", id), {
              requestId: id,
              relationId: p,
              members: r.members,
              gymId: r.gymId,
              sport: r.sport,
              startsAt: r.startsAt,
              endsAt: r.endsAt,
              timeZone: r.timeZone,
              status: "planned",
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          tx.update(requestRef, {
            status: decision,
            respondedAt: serverTimestamp(),
          });
          return "processed" as const;
        });
      try {
        return await attempt();
      } catch (error) {
        // A competing acceptance can commit before rule evaluation of this write.
        // Recheck the resulting state, without relaxing any rule or repeating writes.
        const current = await confirmed<TrainingRequest>(
          `trainingRequests/${id}`,
        ).catch(() => null);
        if (current?.status === decision && current.receiverId === uid)
          return attempt();
        throw error;
      }
    },
    listRelations: () =>
      list<Relation>("relations", where("members", "array-contains", uid)),
    getRelation: (id: string) => read<Relation>(`relations/${id}`),
    listSessions: () =>
      list<TrainingSession>(
        "trainingSessions",
        where("members", "array-contains", uid),
        orderBy("startsAt", "asc"),
      ),
    changeSessionStatus: (id: string, status: "done" | "cancelled") =>
      updateDoc(doc(db, "trainingSessions", id), {
        status,
        updatedAt: serverTimestamp(),
      }),
    listChats: () =>
      list<Chat>("chats", where("members", "array-contains", uid)),
    subscribeChats(onChange: (chats: WithId<Chat>[]) => void, onError: (error: Error) => void) {
      return onSnapshot(
        query(collection(db, "chats"), where("members", "array-contains", uid)),
        (snapshot) => onChange(snapshot.docs.map((row) => ({ ...row.data(), id: row.id }) as WithId<Chat>)),
        onError,
      );
    },
    subscribeLatestMessage(
      chatId: string,
      senderId: string | null,
      onChange: (message: WithId<Message> | null) => void,
      onError: (error: Error) => void,
    ) {
      return onSnapshot(
        query(
          collection(db, "chats", chatId, "messages"),
          ...(senderId ? [where("senderId", "==", senderId)] : []),
          orderBy("createdAt", "desc"),
          orderBy(documentId(), "desc"),
          limit(1),
        ),
        (snapshot) => {
          const item = snapshot.docs[0];
          onChange(item ? ({ ...item.data(), id: item.id } as WithId<Message>) : null);
        },
        onError,
      );
    },
    subscribeChatRead(chatId: string, onChange: (position: ReadPosition | null) => void, onError: (error: Error) => void) {
      return onSnapshot(doc(db, "chats", chatId, "reads", uid), (snapshot) => {
        onChange(snapshot.exists() ? snapshot.data() as ReadPosition : null);
      }, onError);
    },
    async markChatRead(chatId: string, position: ReadPosition) {
      const ref = doc(db, "chats", chatId, "reads", uid);
      await runTransaction(db, async (tx) => {
        const previous = await tx.get(ref);
        if (previous.exists() && compareReadPositions(position, previous.data() as ReadPosition) <= 0) return;
        tx.set(ref, position);
      });
    },
    getChat: (id: string) => read<Chat>(`chats/${id}`),
    newMessageId: (chatId: string) =>
      doc(collection(db, "chats", chatId, "messages")).id,
    async sendMessage(chatId: string, messageId: string, draft: string) {
      const text = draft.trim();
      if (!text || text.length > 1000)
        throw new Error("Un message contient entre 1 et 1 000 caractères.");
      const path = `chats/${chatId}/messages/${messageId}`;
      try {
        await setDoc(doc(db, path), {
          senderId: uid,
          text,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        const existing = await confirmed<Message>(path).catch(() => null);
        if (!existing || existing.senderId !== uid || existing.text !== text)
          throw error;
      }
    },
    // The screen calls the returned cleanup on unmount / account or chat change.
    subscribeMessages(
      chatId: string,
      onChange: (rows: WithId<Message>[]) => void,
      onError: (error: Error) => void,
    ) {
      return onSnapshot(
        query(
          collection(db, "chats", chatId, "messages"),
          orderBy("createdAt", "desc"),
          orderBy(documentId(), "desc"),
          limit(50),
        ),
        { includeMetadataChanges: true },
        (snap) =>
          onChange(
            snap.docs
              .map((d) => ({ ...d.data(), id: d.id }) as WithId<Message>)
              .reverse(),
          ),
        (error) => {
          onChange([]);
          onError(error);
        },
      );
    },
  };
}
