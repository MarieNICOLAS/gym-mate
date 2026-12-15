import { useRefreshOnFocus } from "../../../hooks/use-refresh-on-focus";
import { Link, useIsFocused, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    AppState,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { ProfileAvatar } from "../../../components/profile-avatar";
import { palette } from "../../../constants/palette";
import { useAuth } from "../../../hooks/use-auth";
import { useInbox } from "../../../hooks/use-inbox";
import { createDatabaseService } from "../../../services/database";
import { db } from "../../../services/firebase";
import { chatLoadError, isOwnChatId } from "../../../services/navigation";
import { styles } from "../../../styles/common";
import { dashboardStyles as page } from "../../../styles/dashboard";
import type { Message, WithId } from "../../../types/database";

export default function ChatPage() {
  const { user } = useAuth();
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  if (!user || !chatId) return null;
  return (
    <Conversation
      key={`${user.uid}:${chatId}`}
      uid={user.uid}
      chatId={chatId}
    />
  );
}

function Conversation({ uid, chatId }: { uid: string; chatId: string }) {
  const partner = useInbox().rows.find((row) => row.chat.id === chatId)?.partner;
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState !== "background");
  const scroll = useRef<ScrollView>(null);
  const [messages, setMessages] = useState<WithId<Message>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const sendDisabled = busy || !draft.trim();
  const pending = useRef<{ id: string; text: string } | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!focused || !foreground || loading || error) return;
    const last = messages.findLast((item) => item.createdAt !== null);
    if (!last?.createdAt) return;
    void createDatabaseService(db, uid).markChatRead(chatId, {
      id: last.id,
      createdAt: last.createdAt,
    }).catch(() => {
      // The unread badge is retained until a read position can be committed.
    });
  }, [chatId, error, focused, foreground, loading, messages, uid]);

  useRefreshOnFocus(
    attempt,
    useCallback(() => {
      let active = true;
      let stop = () => {};
      setMessages([]);
      setLoading(true);
      setError("");
      if (!isOwnChatId(chatId, uid)) {
        setError("Lien de conversation invalide pour ce compte.");
        setLoading(false);
        return () => { active = false; };
      }
      const service = createDatabaseService(db, uid);
      void service
        .getChat(chatId)
        .then(async (chat) => {
          if (!active) return;
          if (!chat || chat.relationId !== chatId || !chat.members.includes(uid)) {
            setError(chatLoadError({ code: chat ? "permission-denied" : "not-found" }));
            setLoading(false);
            return;
          }
          const relation = await service.getRelation(chatId);
          if (!active) return;
          if (
            !relation ||
            !relation.members.includes(uid) ||
            relation.members.join("__") !== chat.members.join("__")
          ) {
            setError(chatLoadError({ code: "permission-denied" }));
            setLoading(false);
            return;
          }
          if (active)
            stop = service.subscribeMessages(
              chatId,
              (rows) => {
                if (active) {
                  setMessages(rows);
                  setLoading(false);
                }
              },
              (error) => {
                if (active) {
                  setMessages([]);
                  setLoading(false);
                  setError(chatLoadError(error));
                }
              },
            );
        })
        .catch((error) => {
          if (active) {
            setLoading(false);
            setError(chatLoadError(error));
          }
        });
      return () => {
        active = false;
        stop();
      };
    }, [uid, chatId]),
  );

  async function send() {
    if (submitting.current || loading || error) return;
    const text = draft.trim();
    if (!text || text.length > 1000) {
      setSendError("Le message doit contenir 1 à 1 000 caractères.");
      return;
    }
    const service = createDatabaseService(db, uid);
    pending.current ??= { id: service.newMessageId(chatId), text };
    submitting.current = true;
    setBusy(true);
    setLocked(true);
    setSendError("");
    try {
      await service.sendMessage(
        chatId,
        pending.current.id,
        pending.current.text,
      );
      pending.current = null;
      setDraft("");
      setLocked(false);
    } catch (failure) {
      if (failure && typeof failure === "object" && "code" in failure && failure.code === "permission-denied") {
        pending.current = null;
        setLocked(false);
        setMessages([]);
        setError(chatLoadError(failure));
        return;
      }
      setSendError("Envoi non confirmé. Réessaie avec le même message.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={conversation.header}>
        <ProfileAvatar name={partner?.displayName || "Sportif"} photoURL={partner?.photoURL} size={40} />
        <Text accessibilityRole="header" style={[page.heading, conversation.name]} numberOfLines={1}>
          {partner?.displayName || "Conversation"}
        </Text>
        <Link href="/dashbord/chats" style={styles.link}>Messages</Link>
      </View>
      <ScrollView
        ref={scroll}
        contentContainerStyle={conversation.history}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {loading ? <ActivityIndicator /> : null}
        {error ? (
          <>
            <Text style={styles.text}>{error}</Text>
            <Pressable
              accessibilityRole="button"
              style={styles.button}
              onPress={() => setAttempt((value) => value + 1)}
            >
              <Text style={styles.buttonText}>Réessayer</Text>
            </Pressable>
          </>
        ) : null}
        {!loading && !error && !messages.length ? (
          <Text style={styles.text}>Aucun message.</Text>
        ) : null}
        {messages.map((message) => {
          const own = message.senderId === uid;
          return (
            <View
              key={message.id}
              style={[conversation.bubble, own ? conversation.sent : conversation.received]}
            >
              <Text style={[conversation.message, own && conversation.sentText]}>{message.text}</Text>
              <Text style={[conversation.time, own && conversation.sentText]}>
                {message.createdAt
                  ? message.createdAt.toDate().toLocaleTimeString("fr-FR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "Envoi en cours"}
              </Text>
            </View>
          );
        })}
      </ScrollView>
      {!error && !loading ? (
        <View style={conversation.composer}>
          <View style={conversation.inputRow}>
            <TextInput
              accessibilityLabel="Message"
              style={[styles.input, conversation.input]}
              multiline
              value={draft}
              onChangeText={setDraft}
              maxLength={1000}
              editable={!locked}
              placeholder="Écrire un message"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy, disabled: sendDisabled }}
              disabled={sendDisabled}
              style={[styles.button, conversation.send, sendDisabled && conversation.disabled]}
              onPress={() => void send()}
            >
              <Text style={styles.buttonText}>
                {busy ? "Envoi…" : locked ? "Réessayer l’envoi" : "Envoyer"}
              </Text>
            </Pressable>
          </View>
          {sendError ? (
            <Text accessibilityLiveRegion="polite" style={styles.text}>{sendError}</Text>
          ) : null}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const conversation = StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingVertical: 10,
    backgroundColor: palette.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.border,
  },
  name: { flex: 1 },
  history: { padding: 18, gap: 8 },
  bubble: { borderRadius: 20, maxWidth: "85%", paddingVertical: 8, paddingHorizontal: 14, gap: 3 },
  received: { alignSelf: "flex-start", backgroundColor: palette.surface, borderBottomLeftRadius: 6 },
  sent: { alignSelf: "flex-end", backgroundColor: palette.secondary, borderBottomRightRadius: 6 },
  message: { color: palette.text, fontSize: 16 },
  time: { color: palette.muted, fontSize: 11, alignSelf: "flex-end" },
  sentText: { color: palette.textInverse },
  composer: { backgroundColor: palette.surface, padding: 12, gap: 6 },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: { flex: 1, maxHeight: 120, borderRadius: 22 },
  send: { borderRadius: 22 },
  disabled: { opacity: 0.55 },
});
