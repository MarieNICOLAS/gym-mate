import { displayZone, sessionStatus } from "../../services/training";
import { Link } from "expo-router";
import { useRefreshOnFocus, useScreenTime } from "../../hooks/use-refresh-on-focus";
import { useCallback, useRef, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { useAuth } from "../../hooks/use-auth";
import { createDatabaseService } from "../../services/database";
import { db } from "../../services/firebase";
import { styles } from "../../styles/common";
import { dashboardStyles as page } from "../../styles/dashboard";
import type { TrainingSession, WithId } from "../../types/database";

type Row = WithId<TrainingSession> & { partner: string; gym: string };
type State = { uid: string; loading: boolean; error: boolean; sessions: Row[] };
const labels = { planned: "Prévue", ongoing: "En cours", elapsed: "À confirmer", done: "Terminée", cancelled: "Annulée" };

export default function SessionsPage() {
  const { user } = useAuth();
  const now = useScreenTime();
  const uid = user?.uid;
  const [state, setState] = useState<State | null>(null);
  const [view, setView] = useState<"upcoming" | "history">("upcoming");
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  useRefreshOnFocus(
    attempt,
    useCallback(() => {
      let active = true;
      if (!uid)
        return () => {
          active = false;
        };
      setState({ uid, loading: true, error: false, sessions: [] });
      const service = createDatabaseService(db, uid);
      void service
        .listSessions()
        .then(async (sessions) => {
          const ids = [
            ...new Set(
              sessions
                .map((session) =>
                  session.members.find((member) => member !== uid),
                )
                .filter((id): id is string => !!id),
            ),
          ];
          const names = new Map(
            await Promise.all(
              ids.map(
                async (id) =>
                  [
                    id,
                    (await service.getMemberProfile(id).catch(() => null))
                      ?.displayName || "Sportif",
                  ] as const,
              ),
            ),
          );
          const gyms = new Map(
            await Promise.all(
              [...new Set(sessions.map((session) => session.gymId))].map(
                async (id) =>
                  [
                    id,
                    (await service.getGym(id).catch(() => null))?.name ||
                      "Salle indisponible",
                  ] as const,
              ),
            ),
          );
          if (active)
            setState({
              uid,
              loading: false,
              error: false,
              sessions: sessions.map((session) => ({
                ...session,
                partner:
                  names.get(
                    session.members.find((member) => member !== uid) || "",
                  ) || "Sportif",
                gym: gyms.get(session.gymId) || "Salle indisponible",
              })),
            });
        })
        .catch(() => {
          if (active)
            setState({ uid, loading: false, error: true, sessions: [] });
        });
      return () => {
        active = false;
      };
    }, [uid]),
  );
  async function change(id: string, status: "done" | "cancelled") {
    if (!uid || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      await createDatabaseService(db, uid).changeSessionStatus(id, status);
      setMessage("Séance mise à jour.");
      setAttempt((value) => value + 1);
    } catch {
      setMessage("Modification impossible. Réessaie.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const current = state?.uid === uid ? state : null;
  const sessions = (current?.sessions ?? []).filter((session) =>
    view === "upcoming"
      ? session.status === "planned" && session.endsAt.toMillis() > now
      : session.status !== "planned" || session.endsAt.toMillis() <= now,
  );
  if (view === "history") sessions.reverse();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={page.content}>
      <Text accessibilityRole="header" style={page.title}>
        Mes séances
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(
          [
            ["upcoming", "À venir"],
            ["history", "Historique"],
          ] as const
        ).map(([value, label]) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: view === value }}
            onPress={() => setView(value)}
            style={[styles.button, view !== value && styles.buttonOutline]}
          >
            <Text style={styles.buttonText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {message}
        </Text>
      ) : null}
      {!current || current.loading ? <ActivityIndicator /> : null}
      {current?.error ? (
        <>
          <Text style={styles.text}>Impossible de charger les séances.</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.button}
            onPress={() => setAttempt((value) => value + 1)}
          >
            <Text style={styles.buttonText}>Réessayer</Text>
          </Pressable>
        </>
      ) : null}
      {current &&
      !current.loading &&
      !current.error &&
      sessions.length === 0 ? (
        <View style={page.section}>
          <Text style={styles.text}>
            Aucune séance {view === "upcoming" ? "à venir" : "dans l’historique"}.
          </Text>
          {view === "upcoming" ? (
            <Link href="/dashbord/gyms" style={styles.link}>Proposer une séance à un sportif</Link>
          ) : null}
        </View>
      ) : null}
      {sessions.map((session) => (
        <View key={session.id} style={[page.card, { borderRadius: 6 }]}>
          <Text style={page.heading}>{session.partner}</Text>
          <Text style={styles.text}>
            {session.sport} · {labels[sessionStatus(session, now)]}
          </Text>
          <Text style={styles.text}>{session.gym}</Text>
          <Text style={styles.text}>
            {session.startsAt.toDate().toLocaleString("fr-FR", {
              timeZone: displayZone(session.timeZone),
              day: "numeric",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })} -{" "}
            {session.endsAt.toDate().toLocaleTimeString("fr-FR", {
              timeZone: displayZone(session.timeZone),
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
          {session.status === "planned" ? (
            <View style={{ gap: 8 }}>
              {session.endsAt.toMillis() <= now ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  style={styles.button}
                  onPress={() => void change(session.id, "done")}
                >
                  <Text style={styles.buttonText}>Marquer terminée</Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  style={[styles.button, styles.buttonOutline]}
                  onPress={() => void change(session.id, "cancelled")}
                >
                  <Text style={styles.buttonText}>Annuler la séance</Text>
                </Pressable>
              )}
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}
