import { signOutOfGymMate } from "../services/session";
import { Link, Redirect } from "expo-router";

import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    Text,
    TextInput,
    View,
} from "react-native";
import { ProfileGate } from "../components/profile-gate";
import { SessionLoading } from "../components/session-loading";
import { useAuth } from "../hooks/use-auth";
import { createDatabaseService } from "../services/database";
import { db } from "../services/firebase";
import { isProfileComplete } from "../services/profile-validation";
import { styles } from "../styles/common";
import type { Gym, WithId } from "../types/database";

export default function ChooseGymPage() {
  const { user, loading, profile, profileLoading, profileError } = useAuth();
  if (loading) return <SessionLoading />;
  if (!user) return <Redirect href="/auth/login" />;
  if (profileLoading || profileError) return <ProfileGate />;
  if (!isProfileComplete(profile)) return <Redirect href="/profile-edit" />;
  if (profile?.gymId) return <Redirect href="/dashbord/homepage" />;
  return <GymList key={user.uid} uid={user.uid} />;
}

function GymList({ uid }: { uid: string }) {
  const { reloadProfile } = useAuth();
  const [gyms, setGyms] = useState<WithId<Gym>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<WithId<Gym> | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const submitting = useRef(false);
  useEffect(() => {
    let active = true;
    createDatabaseService(db, uid)
      .listGyms()
      .then((result) => {
        if (active) setGyms(result);
      })
      .catch(() => {
        if (active) setError("Impossible de charger les salles. Réessaie.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid, attempt]);
  async function choose() {
    if (!selected || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await createDatabaseService(db, uid).chooseGym(selected.id);
      await reloadProfile();
    } catch {
      setError("Choix impossible. Vérifie ta connexion et réessaie.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const filter = search.trim().toLocaleLowerCase("fr");
  const visible = gyms.filter((gym) =>
    `${gym.name} ${gym.city}`.toLocaleLowerCase("fr").includes(filter),
  );
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={visible}
      keyExtractor={(gym) => gym.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: 16 }}>
          <Text accessibilityRole="header" style={styles.title}>
            Choisir ma salle
          </Text>
          <TextInput
            accessibilityLabel="Rechercher une salle ou une ville"
            style={styles.input}
            placeholder="Rechercher une salle ou une ville"
            value={search}
            onChangeText={setSearch}
          />
          {loading ? <ActivityIndicator /> : null}
          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.text}>
              {error}
            </Text>
          ) : null}
          {error && !selected ? (
            <Pressable
              accessibilityRole="button"
              style={[styles.button, styles.buttonOutline]}
            onPress={() => {
              setLoading(true);
              setError("");
              setAttempt((current) => current + 1);
            }}
            >
              <Text style={styles.buttonText}>Réessayer</Text>
            </Pressable>
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <View style={{ gap: 8, paddingVertical: 16 }}>
          <Text style={styles.label}>{item.name}</Text>
          <Text style={styles.text}>
            {item.address}
          </Text>
          <Link
            href={{ pathname: "/gym/[gymId]", params: { gymId: item.id } }}
            style={styles.link}
          >
            Voir les détails de la salle
          </Link>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={[styles.button, styles.buttonOutline]}
            onPress={() => setSelected(item)}
          >
            <Text style={styles.buttonText}>Choisir cette salle</Text>
          </Pressable>
        </View>
      )}
      ListEmptyComponent={
        !loading && !error ? (
          <Text style={styles.text}>Aucune salle trouvée.</Text>
        ) : null
      }
      ListFooterComponent={
        <View style={{ gap: 12 }}>
          {selected ? (
            <View style={{ gap: 12 }}>
              <Text style={styles.text}>
                Confirmer {selected.name} ? Ce choix est définitif dans cette
                version.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: busy, busy }}
                disabled={busy}
                style={styles.button}
                onPress={() => void choose()}
              >
                <Text style={styles.buttonText}>
                  {busy ? "Enregistrement…" : "Confirmer mon choix"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => setSelected(null)}
              >
                <Text style={styles.link}>Annuler</Text>
              </Pressable>
            </View>
          ) : null}
          <Link href="/profile-edit" style={styles.link}>
            Modifier mon profil
          </Link>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              void signOutOfGymMate().catch(() =>
                setError("Déconnexion impossible. Réessaie."),
              )
            }
          >
            <Text style={styles.link}>Se déconnecter</Text>
          </Pressable>
        </View>
      }
    />
  );
}
