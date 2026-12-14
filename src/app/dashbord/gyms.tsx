import { MemberCard } from "../../components/member-card";
import { useRefreshOnFocus } from "../../hooks/use-refresh-on-focus";
import { Link } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, FlatList, Text, View } from "react-native";
import { useAuth } from "../../hooks/use-auth";
import { createDatabaseService } from "../../services/database";
import { db } from "../../services/firebase";
import { styles } from "../../styles/common";
import { dashboardStyles as page } from "../../styles/dashboard";
import type { Gym, MemberProfile, WithId } from "../../types/database";

type State = {
  uid: string;
  gymId: string;
  loading: boolean;
  error: boolean;
  gym: WithId<Gym> | null;
  members: WithId<MemberProfile>[];
};

export default function GymsPage() {
  const { user, profile } = useAuth();
  const uid = user?.uid;
  const gymId = profile?.gymId;
  const [state, setState] = useState<State | null>(null);
  const [attempt, setAttempt] = useState(0);

  useRefreshOnFocus(
    attempt,
    useCallback(() => {
      let active = true;
      if (!uid || !gymId)
        return () => {
          active = false;
        };
      setState({ uid, gymId, loading: true, error: false, gym: null, members: [] });
      const service = createDatabaseService(db, uid);
      void Promise.all([service.getGym(gymId), service.listGymMembers(gymId)])
        .then(([gym, members]) => {
          if (!gym) throw new Error("Salle introuvable");
          if (active)
            setState({ uid, gymId, loading: false, error: false, gym, members });
        })
        .catch(() => {
          if (active)
            setState({
              uid,
              gymId,
              loading: false,
              error: true,
              gym: null,
              members: [],
            });
        });
      return () => {
        active = false;
      };
    }, [uid, gymId]),
  );

  const current = state && state.uid === uid && state.gymId === gymId ? state : null;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={page.content}
      data={current?.members ?? []}
      keyExtractor={(member) => member.id}
      renderItem={({ item }) => <MemberCard member={item} />}
      ListHeaderComponent={
        <View style={page.section}>
          <Text accessibilityRole="header" style={page.title}>
            Ma salle
          </Text>

          {!current || current.loading ? <ActivityIndicator /> : null}
          {current?.error ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.text}>
                Impossible de charger ta salle. Vérifie ta connexion et réessaie.
              </Text>
              <Pressable
                accessibilityRole="button"
                style={[styles.button, styles.buttonOutline]}
                onPress={() => setAttempt((value) => value + 1)}
              >
                <Text style={styles.buttonText}>Réessayer</Text>
              </Pressable>
            </View>
          ) : null}

          {current && !current.loading && !current.error && current.gym ? (
            <View style={page.gymCard}>
              <View style={page.badge}>
                <Text style={page.badgeText}>Ta salle</Text>
              </View>
              <Text style={page.heading}>{current.gym.name}</Text>
              <Text style={styles.text}>{current.gym.address}</Text>
              <Link
                href={{ pathname: "/gym/[gymId]", params: { gymId: current.gym.id } }}
                style={styles.link}
              >
                Voir les détails de la salle
              </Link>
            </View>
          ) : null}

          {current && !current.loading && !current.error ? (
            <>
              <Text accessibilityRole="header" style={page.heading}>
                Sportifs inscrits ({current.members.length})
              </Text>
              {current.members.length === 0 ? (
                <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)}>
                  <Text style={styles.link}>Aucun autre sportif dans ta salle. Actualiser</Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
        </View>
      }
    />
  );
}
