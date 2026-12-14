import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import {
  compareReadPositions,
  createDatabaseService,
  type ReadPosition,
} from "../services/database";
import { db } from "../services/firebase";
import type { Chat, MemberProfile, Message, WithId } from "../types/database";

type InboxRow = {
  chat: WithId<Chat>;
  partner: MemberProfile | null;
  latest: WithId<Message> | null;
  unread: boolean;
};
const InboxContext = createContext({
  rows: [] as InboxRow[],
  loading: true,
  error: false,
  hasUnread: false,
  retry: () => {},
});

export function InboxProvider({ uid, children }: PropsWithChildren<{ uid: string }>) {
  const [rows, setRows] = useState<InboxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const service = createDatabaseService(db, uid);
    const subscriptions = new Map<string, () => void>();
    const entries = new Map<string, InboxRow>();
    let active = true;
    function publish() {
      if (!active) return;
      setRows([...entries.values()].sort((a, b) =>
        ((b.latest?.createdAt ?? b.chat.createdAt)?.toMillis() ?? 0)
        - ((a.latest?.createdAt ?? a.chat.createdAt)?.toMillis() ?? 0),
      ));
      setLoading(false);
    }
    function fail() {
      if (!active) return;
      setError(true);
      setLoading(false);
    }
    const stop = service.subscribeChats((chats) => {
      const ids = new Set(chats.map((chat) => chat.id));
      for (const [id, unsubscribe] of subscriptions) {
        if (ids.has(id)) continue;
        unsubscribe();
        subscriptions.delete(id);
        entries.delete(id);
      }
      for (const chat of chats) {
        if (entries.has(chat.id)) continue;
        const partnerId = chat.members.find((member) => member !== uid);
        if (!partnerId) continue;
        let listening = true;
        let incoming: WithId<Message> | null = null;
        let readPosition: ReadPosition | null | undefined;
        entries.set(chat.id, { chat, latest: null, partner: null, unread: false });
        function update(fields: Partial<InboxRow> = {}) {
          const entry = entries.get(chat.id);
          if (!listening || !entry) return;
          const unread = Boolean(incoming?.createdAt && readPosition !== undefined
            && (!readPosition || compareReadPositions(
              { id: incoming.id, createdAt: incoming.createdAt }, readPosition,
            ) > 0));
          entries.set(chat.id, { ...entry, ...fields, unread });
          publish();
        }
        const unsubscribers = [
          service.subscribeLatestMessage(chat.id, null, (latest) => update({ latest }), fail),
          service.subscribeLatestMessage(chat.id, partnerId, (message) => {
            incoming = message;
            update();
          }, fail),
          service.subscribeChatRead(chat.id, (position) => {
            readPosition = position;
            update();
          }, fail),
          service.subscribeMemberProfile(partnerId, (partner) => update({ partner })),
        ];
        subscriptions.set(chat.id, () => {
          listening = false;
          for (const unsubscribe of unsubscribers) unsubscribe();
        });
      }
      publish();
    }, fail);
    return () => {
      active = false;
      stop();
      for (const unsubscribe of subscriptions.values()) unsubscribe();
    };
  }, [uid, attempt]);

  return (
    <InboxContext.Provider value={{
      rows, loading, error,
      hasUnread: rows.some((row) => row.unread),
      retry: () => {
        setLoading(true);
        setError(false);
        setAttempt((value) => value + 1);
      },
    }}>
      {children}
    </InboxContext.Provider>
  );
}

export function useInbox() {
  return useContext(InboxContext);
}
