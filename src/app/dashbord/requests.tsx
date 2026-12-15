import { displayZone, requestStatus, ScheduleConflict } from "../../services/training";
import { useRefreshOnFocus, useScreenTime } from "../../hooks/use-refresh-on-focus";
import {
    Link,
    router,
    useLocalSearchParams,
} from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { ProfileAvatar } from "../../components/profile-avatar";
import { useAuth } from "../../hooks/use-auth";
import { createDatabaseService, pairFor } from "../../services/database";
import { db } from "../../services/firebase";
import { styles } from "../../styles/common";
import { dashboardStyles as page } from "../../styles/dashboard";
import type { MemberProfile, TrainingRequest, WithId } from "../../types/database";

type Row = WithId<TrainingRequest> & { partner: MemberProfile | null };
type State = {
  uid: string;
  loading: boolean;
  error: boolean;
  received: Row[];
  sent: Row[];
};
const labels = {
  pending: "En attente",
  expired: "Expirée",
  accepted: "Acceptée",
  rejected: "Refusée",
};

export default function RequestsPage() {
  const { user } = useAuth();
  const now = useScreenTime();
  const { direction: requestedDirection } = useLocalSearchParams<{
    direction?: string;
  }>();
  const uid = user?.uid;
  const [state, setState] = useState<State | null>(null);
  const direction = requestedDirection === "sent" ? "sent" : "received";
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const submitting = useRef(false);
  useRefreshOnFocus(
    attempt,
    useCallback(() => {
      let active = true;
      if (!uid)
        return () => {
          active = false;
        };
      setState({ uid, loading: true, error: false, received: [], sent: [] });
      const service = createDatabaseService(db, uid);
      void Promise.all([
        service.listRequests("received"),
        service.listRequests("sent"),
      ])
        .then(async ([received, sent]) => {
          const partnerIds = [
            ...new Set(
              [...received, ...sent].map((request) =>
                request.senderId === uid
                  ? request.receiverId
                  : request.senderId,
              ),
            ),
          ];
          const partners = new Map(
            await Promise.all(
              partnerIds.map(
                async (id) =>
                  [
                    id,
                    await service.getMemberProfile(id).catch(() => null),
                  ] as const,
              ),
            ),
          );
          const rows = (items: WithId<TrainingRequest>[]) =>
            items.map((request) => ({
              ...request,
              partner:
                partners.get(
                  request.senderId === uid
                    ? request.receiverId
                    : request.senderId,
                ) ?? null,
            }));
          if (active)
            setState({
              uid,
              loading: false,
              error: false,
              received: rows(received),
              sent: rows(sent),
            });
        })
        .catch(() => {
          if (active)
            setState({
              uid,
              loading: false,
              error: true,
              received: [],
              sent: [],
            });
        });
      return () => {
        active = false;
      };
    }, [uid]),
  );
  async function respond(id: string, decision: "accepted" | "rejected") {
    if (!uid || submitting.current) return;
    submitting.current = true;
    setBusy(id);
    setMessage("");
    try {
      await createDatabaseService(db, uid).respondToRequest(id, decision);
      setMessage(
        decision === "accepted" ? "Demande acceptée." : "Demande refusée.",
      );
      setAttempt((value) => value + 1);
    } catch (error) {
      setMessage(
        error instanceof ScheduleConflict ? error.message : "Réponse impossible. Vérifie le créneau et ta connexion, puis réessaie.",
      );
    } finally {
      submitting.current = false;
      setBusy("");
    }
  }
  const current = state?.uid === uid ? state : null;
  const rows = current?.[direction] ?? [];
  return (
    <ScrollView style={styles.screen} contentContainerStyle={page.content}>
      <Text accessibilityRole="header" style={page.title}>
        {direction === "received" ? "Demandes reçues" : "Demandes envoyées"}
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(
          [
            ["received", "Reçues"],
            ["sent", "Envoyées"],
          ] as const
        ).map(([value, label]) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: direction === value }}
            onPress={() => {
              setMessage("");
              router.setParams({ direction: value });
            }}
            style={[styles.button, direction !== value && styles.buttonOutline]}
          >
            <Text style={styles.buttonText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {current && !current.loading && !current.error ? (
        <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => setAttempt((value) => value + 1)}>
          <Text style={styles.link}>Actualiser les demandes</Text>
        </Pressable>
      ) : null}
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {message}
        </Text>
      ) : null}
      {!current || current.loading ? <ActivityIndicator /> : null}
      {current?.error ? (
        <>
          <Text style={styles.text}>Impossible de charger les demandes.</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.button}
            onPress={() => setAttempt((value) => value + 1)}
          >
            <Text style={styles.buttonText}>Réessayer</Text>
          </Pressable>
        </>
      ) : null}
      {current && !current.loading && !current.error && rows.length === 0 ? (
        <View style={page.section}>
          <Text style={styles.text}>
            Aucune demande {direction === "received" ? "reçue" : "envoyée"}.
          </Text>
          <Link href="/dashbord/gyms" style={styles.link}>Trouver un partenaire</Link>
        </View>
      ) : null}
      {rows.map((request) => (
        <View key={request.id} style={[page.card, { borderRadius: 6 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <ProfileAvatar name={request.partner?.displayName || "Sportif"} photoURL={request.partner?.photoURL} size={40} />
            <Text style={page.heading}>{request.partner?.displayName || "Sportif"}</Text>
          </View>
          <Text style={styles.text}>
            {request.sport} · {labels[requestStatus(request, now)]}
          </Text>
          <Text style={styles.text}>
            {request.startsAt.toDate().toLocaleString("fr-FR", { timeZone: displayZone(request.timeZone), dateStyle: "short", timeStyle: "short" })} -{" "}
            {request.endsAt.toDate().toLocaleTimeString("fr-FR", {
              timeZone: displayZone(request.timeZone),
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
          {request.message ? (
            <Text style={styles.text}>{request.message}</Text>
          ) : null}
          {request.status === "accepted" ? (
            <View style={page.section}>
              <Link href={{
                pathname: "/dashbord/chat/[chatId]",
                params: { chatId: pairFor(request.senderId, request.receiverId).id },
              }} style={styles.link}>Ouvrir la conversation</Link>
              <Link href="/dashbord/sessions" style={styles.link}>Mes séances</Link>
            </View>
          ) : null}
          {direction === "received" && requestStatus(request, now) === "pending" ? (
            <View style={{ gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                disabled={!!busy}
                onPress={() => void respond(request.id, "accepted")}
                style={styles.button}
              >
                <Text style={styles.buttonText}>
                  {busy === request.id ? "Validation…" : "Accepter"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!!busy}
                onPress={() => void respond(request.id, "rejected")}
                style={[styles.button, styles.buttonOutline]}
              >
                <Text style={styles.buttonText}>Refuser</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}
