import {
  collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp, setDoc, updateDoc, where,
  type Firestore, type QueryConstraint, type Timestamp,
} from 'firebase/firestore';
import type { Chat, Gym, Message, Profile, Relation, TrainingRequest, TrainingSession, WithId } from '../types/database';

export function pairFor(a: string, b: string) {
  if (a === b || !/^[A-Za-z0-9]+$/.test(a) || !/^[A-Za-z0-9]+$/.test(b)) {
    throw new Error('Deux UID Firebase distincts sont nécessaires.');
  }
  const members = [a, b].sort() as [string, string];
  return { members, id: members.join('__') };
}

// Explicit dependencies let the same services run against the emulator in tests.
// uid is the current Auth UID, never an authorization substitute for Firestore rules.
export function createDatabaseService(db: Firestore, uid: string) {
  async function read<T>(path: string): Promise<WithId<T> | null> {
    const result = await getDoc(doc(db, path));
    return result.exists() ? { ...result.data(), id: result.id } as WithId<T> : null;
  }
  async function list<T>(path: string, ...constraints: QueryConstraint[]): Promise<WithId<T>[]> {
    const result = await getDocs(query(collection(db, path), ...constraints));
    return result.docs.map(d => ({ ...d.data(), id: d.id } as WithId<T>));
  }
  return {
    async ensureProfile(displayName: string) {
      const ref = doc(db, 'users', uid);
      return runTransaction(db, async tx => {
        const existing = await tx.get(ref);
        if (existing.exists()) return;
        tx.set(ref, { displayName: displayName.trim(), city: '', level: null, goal: '',
          sports: [], availability: [], bio: '', gymId: null,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });
    },
    getProfile: (id = uid) => read<Profile>(`users/${id}`),
    saveProfile: (values: Pick<Profile, 'displayName' | 'city' | 'level' | 'goal' | 'sports' | 'availability' | 'bio'>) =>
      updateDoc(doc(db, 'users', uid), { ...values, displayName: values.displayName.trim(), city: values.city.trim(),
        goal: values.goal.trim(), bio: (values.bio ?? '').trim(), updatedAt: serverTimestamp() }),
    chooseGym: (gymId: string) => updateDoc(doc(db, 'users', uid), { gymId, updatedAt: serverTimestamp() }),
    listGyms: () => list<Gym>('gyms'),
    listGymMembers: async (gymId: string) => (await list<Profile>('users', where('gymId', '==', gymId))).filter(p => p.id !== uid),
    // Generate ONCE per form submission; retain the ID for retries.
    newRequestId: () => doc(collection(db, 'trainingRequests')).id,
    async sendRequest(id: string, input: { receiverId: string; gymId: string; sport: TrainingRequest['sport']; startsAt: Timestamp; endsAt: Timestamp; timeZone: string; message?: string }) {
      const { members } = pairFor(uid, input.receiverId);
      const data = { ...input, message: (input.message ?? '').trim(), senderId: uid, members,
        status: 'pending', respondedAt: null, createdAt: serverTimestamp() };
      // Creation-only rules prevent replacing an existing request on retry.
      try { await setDoc(doc(db, 'trainingRequests', id), data); return 'created' as const; }
      catch (error) {
        const existing = await read<TrainingRequest>(`trainingRequests/${id}`).catch(() => null);
        if (existing && existing.senderId === uid && existing.receiverId === input.receiverId
          && existing.gymId === input.gymId && existing.sport === input.sport
          && existing.startsAt.isEqual(input.startsAt) && existing.endsAt.isEqual(input.endsAt)
          && existing.timeZone === input.timeZone && (existing.message ?? '') === data.message) return 'already-created' as const;
        throw error;
      }
    },
    getRequest: (id: string) => read<TrainingRequest>(`trainingRequests/${id}`),
    listRequests: (direction: 'received' | 'sent', status?: TrainingRequest['status']) => list<TrainingRequest>('trainingRequests',
      where(direction === 'received' ? 'receiverId' : 'senderId', '==', uid),
      ...(status ? [where('status', '==', status)] : []), orderBy('createdAt', 'desc')),
    async respondToRequest(id: string, decision: 'accepted' | 'rejected') {
      const attempt = () => runTransaction(db, async tx => {
        const requestRef = doc(db, 'trainingRequests', id);
        const snapshot = await tx.get(requestRef);
        if (!snapshot.exists()) throw new Error('Demande introuvable.');
        const r = snapshot.data() as TrainingRequest;
        if (r.receiverId !== uid) throw new Error('Seul le destinataire peut répondre.');
        if (r.status !== 'pending') {
          if (r.status !== decision) throw new Error('Cette demande a déjà reçu une autre réponse.');
          if (decision === 'accepted') {
            const p = pairFor(r.senderId, r.receiverId).id;
            const rel = await tx.get(doc(db, 'relations', p));
            const chat = await tx.get(doc(db, 'chats', p));
            const session = await tx.get(doc(db, 'trainingSessions', id));
            if (!rel.exists() || !chat.exists() || !session.exists()) throw new Error('Acceptation incohérente.');
          }
          return 'already-processed' as const;
        }
        if (decision === 'accepted') {
          if (r.startsAt.toMillis() <= Date.now()) throw new Error('Ce créneau est passé.');
          const { id: p, members } = pairFor(r.senderId, r.receiverId);
          const relationRef = doc(db, 'relations', p);
          const relation = await tx.get(relationRef); // All reads precede all writes.
          if (!relation.exists()) {
            tx.set(relationRef, { members, gymId: r.gymId, sourceRequestId: id, createdAt: serverTimestamp() });
            tx.set(doc(db, 'chats', p), { relationId: p, members, createdAt: serverTimestamp() });
          }
          tx.set(doc(db, 'trainingSessions', id), {
            requestId: id, relationId: p, members: r.members, gymId: r.gymId, sport: r.sport,
            startsAt: r.startsAt, endsAt: r.endsAt, timeZone: r.timeZone, status: 'planned',
            createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
          });
        }
        tx.update(requestRef, { status: decision, respondedAt: serverTimestamp() });
        return 'processed' as const;
      });
      try { return await attempt(); }
      catch (error) {
        // A competing acceptance can commit before rule evaluation of this write.
        // Recheck the resulting state, without relaxing any rule or repeating writes.
        const current = await read<TrainingRequest>(`trainingRequests/${id}`).catch(() => null);
        if (current?.status === decision && current.receiverId === uid) return attempt();
        throw error;
      }
    },
    listRelations: () => list<Relation>('relations', where('members', 'array-contains', uid)),
    listSessions: () => list<TrainingSession>('trainingSessions', where('members', 'array-contains', uid), orderBy('startsAt', 'asc')),
    changeSessionStatus: (id: string, status: 'done' | 'cancelled') =>
      updateDoc(doc(db, 'trainingSessions', id), { status, updatedAt: serverTimestamp() }),
    listChats: () => list<Chat>('chats', where('members', 'array-contains', uid)),
    newMessageId: (chatId: string) => doc(collection(db, 'chats', chatId, 'messages')).id,
    async sendMessage(chatId: string, messageId: string, draft: string) {
      const text = draft.trim();
      if (!text || text.length > 1000) throw new Error('Un message contient entre 1 et 1 000 caractères.');
      const path = `chats/${chatId}/messages/${messageId}`;
      try { await setDoc(doc(db, path), { senderId: uid, text, createdAt: serverTimestamp() }); }
      catch (error) {
        const existing = await read<Message>(path).catch(() => null);
        if (!existing || existing.senderId !== uid || existing.text !== text) throw error;
      }
    },
    // The screen calls the returned cleanup on unmount / account or chat change.
    subscribeMessages(chatId: string, onChange: (rows: WithId<Message>[]) => void, onError: (error: Error) => void) {
      onChange([]);
      return onSnapshot(query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'desc'), limit(50)),
        snap => onChange(snap.docs.map(d => ({ ...d.data(), id: d.id } as WithId<Message>)).reverse()),
        error => { onChange([]); onError(error); });
    },
  };
}
