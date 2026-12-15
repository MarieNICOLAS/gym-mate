import { partnerSports, ScheduleConflict } from "../../../services/training";
import { router, useLocalSearchParams } from "expo-router";
import { FirebaseError } from "firebase/app";
import { Timestamp } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { ProfileAvatar } from "../../../components/profile-avatar";
import { useAuth } from "../../../hooks/use-auth";
import { createDatabaseService } from "../../../services/database";
import { db } from "../../../services/firebase";
import { DAYS, LEVELS, SEX_LABELS } from "../../../services/profile-validation";
import { styles } from "../../../styles/common";
import { dashboardStyles as page } from "../../../styles/dashboard";
import type { MemberProfile, Sport, WithId } from "../../../types/database";

function parseDate(date: string, time: string): Date | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const hours = /^(\d{2}):(\d{2})$/.exec(time);
  if (!parts || !hours) return null;
  const year = Number(parts[1]),
    month = Number(parts[2]),
    day = Number(parts[3]);
  const hour = Number(hours[1]),
    minute = Number(hours[2]);
  const result = new Date(year, month - 1, day, hour, minute);
  return hour < 24 &&
    minute < 60 &&
    result.getFullYear() === year &&
    result.getMonth() === month - 1 &&
    result.getDate() === day &&
    result.getHours() === hour &&
    result.getMinutes() === minute
    ? result
    : null;
}
function time(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export default function MemberPage() {
  const { user } = useAuth();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  if (!user || !userId) return null;
  return <MemberDetail key={`${user.uid}:${userId}`} userId={userId} />;
}

function MemberDetail({ userId }: { userId: string }) {
  const { user, profile } = useAuth();
  const uid = user?.uid;
  const [member, setMember] = useState<WithId<MemberProfile> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selectedSport, setSelectedSport] = useState<Sport>();
  const sports = partnerSports(member?.sports ?? [], profile?.sports ?? []);
  const sport = selectedSport && sports.includes(selectedSport) ? selectedSport : sports[0];
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const submitting = useRef(false);
  const requestId = useRef<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!uid || !userId || userId === uid) return;
    createDatabaseService(db, uid)
      .getMemberProfile(userId)
      .then((result) => {
        if (active) setMember(result);
      })
      .catch(() => {
        if (active) setError("Profil inaccessible ou indisponible.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid, userId, attempt]);

  async function send() {
    if (!uid || !profile?.gymId || !member || !sport || submitting.current) return;
    const startsAt = parseDate(date, start),
      endsAt = parseDate(date, end);
    if (
      !startsAt ||
      !endsAt ||
      startsAt.getTime() <= Date.now() ||
      endsAt <= startsAt
    ) {
      requestId.current = null;
      setLocked(false);
      setError(
        "Indique une date future et des heures valides, avec une fin après le début.",
      );
      return;
    }
    if (message.trim().length > 500) {
      setError("Le message ne peut pas dépasser 500 caractères.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setLocked(true);
    setError("");
    const service = createDatabaseService(db, uid);
    requestId.current ??= service.newRequestId();
    try {
      await service.sendRequest(requestId.current, {
        receiverId: member.id,
        gymId: profile.gymId,
        sport,
        startsAt: Timestamp.fromDate(startsAt),
        endsAt: Timestamp.fromDate(endsAt),
        timeZone:
          Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris",
        message,
      });
      if (!mounted.current) return;
      requestId.current = null;
      setLocked(false);
      setDate("");
      setStart("");
      setEnd("");
      setMessage("");
      router.replace({
        pathname: "/dashbord/requests",
        params: { direction: "sent" },
      });
    } catch (failure) {
      if (!mounted.current) return;
      if (failure instanceof ScheduleConflict) {
        requestId.current = null;
        setLocked(false);
        setError(failure.message);
      } else if (failure instanceof FirebaseError && failure.code === "permission-denied") {
        requestId.current = null;
        setLocked(false);
        const refreshed = await service.getMemberProfile(userId).catch(() => null);
        if (!mounted.current) return;
        if (refreshed) setMember(refreshed);
        setError("Cette proposition a été refusée. Vérifie le sport et le créneau, puis réessaie.");
      } else {
        setError("Envoi non confirmé. Réessaie avec cette même proposition.");
      }
    } finally {
      submitting.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  if (loading && uid && userId !== uid)
    return (
      <View style={styles.screen}>
        <ActivityIndicator />
      </View>
    );
  if (!member)
    return (
      <View style={[styles.screen, styles.content]}>
        <Text style={styles.text}>{error || "Profil introuvable."}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setLoading(true);
            setError("");
            setAttempt((value) => value + 1);
          }}
          style={styles.button}
        >
          <Text style={styles.buttonText}>Réessayer</Text>
        </Pressable>
      </View>
    );
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={page.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text accessibilityRole="header" style={page.title}>{member.displayName}</Text>
            <Text style={styles.text}>
              {member.city} · {member.level ? LEVELS[member.level] : "Niveau non renseigné"}
            </Text>
            {member.age != null || member.sex ? (
              <Text style={styles.text}>
                {[member.age != null ? `${member.age} ans` : null, member.sex ? SEX_LABELS[member.sex] : null]
                  .filter(Boolean).join(" · ")}
              </Text>
            ) : null}
          </View>
          <ProfileAvatar name={member.displayName} photoURL={member.photoURL} size={80} />
        </View>
        <Text style={page.heading}>Objectif</Text>
        <Text style={styles.text}>{member.goal}</Text>
        <Text style={page.heading}>Sports</Text>
        <Text style={styles.text}>{member.sports.join(", ")}</Text>
        <Text style={page.heading}>Disponibilités</Text>
        {member.availability.map((slot, index) => (
          <Text key={index} style={styles.text}>
            {DAYS[slot.day - 1]} · {time(slot.start)} - {time(slot.end)}
          </Text>
        ))}
        {member.bio ? <Text style={styles.text}>{member.bio}</Text> : null}
        <Text accessibilityRole="header" style={page.heading}>
          Proposer une séance
        </Text>
        {sports.length === 0 ? (
          <Text style={styles.text}>Ce partenaire n’a sélectionné aucun sport.</Text>
        ) : (
          <>
            <Text style={styles.label}>Sport</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {sports.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: sport === option,
                    disabled: locked,
                  }}
                  disabled={locked}
                  onPress={() => setSelectedSport(option)}
                  style={[styles.button, sport !== option && styles.buttonOutline]}
                >
                  <Text style={styles.buttonText}>
                    {option}{profile?.sports.includes(option) ? " · En commun" : ""}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Date (AAAA-MM-JJ)</Text>
            <TextInput
              accessibilityLabel="Date"
              value={date}
              onChangeText={setDate}
              editable={!locked}
              style={styles.input}
              placeholder="2026-12-01"
            />
            <Text style={styles.label}>Début (HH:MM)</Text>
            <TextInput
              accessibilityLabel="Début"
              value={start}
              onChangeText={setStart}
              editable={!locked}
              style={styles.input}
              placeholder="18:00"
            />
            <Text style={styles.label}>Fin (HH:MM)</Text>
            <TextInput
              accessibilityLabel="Fin"
              value={end}
              onChangeText={setEnd}
              editable={!locked}
              style={styles.input}
              placeholder="19:00"
            />
            <Text style={styles.text}>Une demande envoyée bloque ton créneau jusqu’à la réponse ou l’expiration.</Text>
            <Text style={styles.label}>Message facultatif</Text>
            <TextInput
              accessibilityLabel="Message"
              value={message}
              onChangeText={setMessage}
              editable={!locked}
              maxLength={500}
              multiline
              style={styles.input}
            />
            {error ? (
              <Text accessibilityLiveRegion="polite" style={styles.text}>
                {error}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy, disabled: busy }}
              disabled={busy}
              onPress={() => void send()}
              style={styles.button}
            >
              <Text style={styles.buttonText}>
                {busy
                  ? "Envoi…"
                  : locked
                    ? "Réessayer l’envoi"
                    : "Envoyer la demande"}
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
