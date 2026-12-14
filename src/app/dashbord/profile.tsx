import { signOutOfGymMate } from "../../services/session";
import { Link, useLocalSearchParams } from "expo-router";

import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { ProfileAvatar } from "../../components/profile-avatar";
import { useAuth } from "../../hooks/use-auth";
import { createDatabaseService } from "../../services/database";
import { db } from "../../services/firebase";
import { DAYS, LEVELS, SEX_LABELS } from "../../services/profile-validation";
import { styles } from "../../styles/common";
import { dashboardStyles as page } from "../../styles/dashboard";

export default function ProfilePage() {
  const { user, profile } = useAuth();
  const { saved } = useLocalSearchParams<{ saved?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [gymName, setGymName] = useState("");
  const [gymError, setGymError] = useState(false);
  const [gymAttempt, setGymAttempt] = useState(0);
  const gymId = profile?.gymId;
  const uid = user?.uid;
  useEffect(() => {
    let active = true;
    if (uid && gymId)
      createDatabaseService(db, uid)
        .getGym(gymId)
        .then((gym) => {
          if (active) {
            if (gym) setGymName(gym.name);
            else setGymError(true);
          }
        })
        .catch(() => {
          if (active) setGymError(true);
        });
    return () => {
      active = false;
    };
  }, [uid, gymId, gymAttempt]);
  if (!user || !profile) return null;

  const name = profile.displayName;
  const createdAt = user.metadata.creationTime
    ? new Date(user.metadata.creationTime)
    : null;
  const creationDate =
    createdAt && !Number.isNaN(createdAt.getTime())
      ? createdAt.toLocaleDateString("fr-FR", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "Non renseignée";
  const fields = [
    ["Prénom", name],
    ...(profile.age != null ? [["Âge", `${profile.age} ans`]] : []),
    ...(profile.sex ? [["Sexe", SEX_LABELS[profile.sex]]] : []),
    ["Adresse e-mail", user.email || "Non renseignée"],
    ["Statut de l’e-mail", user.emailVerified ? "Vérifiée" : "Non vérifiée"],
    ["Membre depuis le", creationDate],
  ];
  const time = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  const sportFields = [
    ["Ville", profile.city],
    ["Niveau", profile.level ? LEVELS[profile.level] : "Non renseigné"],
    ["Objectif", profile.goal],
    ["Sports", profile.sports.join(", ")],
    [
      "Disponibilités",
      profile.availability
        .map(
          (slot) =>
            `${DAYS[slot.day - 1]} ${time(slot.start)} - ${time(slot.end)}`,
        )
        .join("\n"),
    ],
    ...(profile.bio ? [["Biographie", profile.bio]] : []),
    ["Salle", gymError ? "Salle indisponible" : gymName || "Chargement…"],
  ];

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await signOutOfGymMate();
    } catch {
      setError("La déconnexion a échoué. Réessaie dans un instant.");
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={page.content}>
      <View style={page.profileHeader}>
        <ProfileAvatar name={name} photoURL={profile.photoURL} size={72} />
        <Text
          accessibilityRole="header"
          style={[page.title, { textAlign: "center" }]}
        >
          {name}
        </Text>
        <Link href="/dashbord/relations" asChild>
          <Pressable accessibilityRole="link" style={page.chip}>
            <Text style={page.chipText}>Mes relations</Text>
          </Pressable>
        </Link>
      </View>
      {saved ? (
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          Profil enregistré.
        </Text>
      ) : null}
      <View style={page.card}>
        <Text accessibilityRole="header" style={page.heading}>
          Mon profil sportif
        </Text>
        {sportFields.map(([label, value]) => (
          <View key={label} style={page.field}>
            <Text style={styles.text}>{label}</Text>
            <Text selectable style={page.value}>
              {value}
            </Text>
          </View>
        ))}
        {gymError ? (
          <Pressable
            accessibilityRole="button"
              onPress={() => {
                setGymName("");
                setGymError(false);
                setGymAttempt((current) => current + 1);
              }}
          >
            <Text style={styles.link}>Réessayer</Text>
          </Pressable>
        ) : null}
        <Link href="/profile-edit" asChild>
          <Pressable accessibilityRole="button" style={styles.button}>
            <Text style={styles.buttonText}>Modifier mon profil sportif</Text>
          </Pressable>
        </Link>
      </View>
      <View style={page.card}>
        <Text accessibilityRole="header" style={page.heading}>
          Mes informations
        </Text>
        {fields.map(([label, value]) => (
          <View key={label} style={page.field}>
            <Text style={styles.text}>{label}</Text>
            <Text selectable style={page.value}>
              {value}
            </Text>
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={handleSignOut}
        style={[styles.button, styles.buttonOutline]}
      >
        <Text style={styles.buttonText}>
          {busy ? "Déconnexion…" : "Se déconnecter"}
        </Text>
      </Pressable>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {error}
        </Text>
      ) : null}
    </ScrollView>
  );
}
