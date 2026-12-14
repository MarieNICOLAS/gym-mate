import { Link } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { ProfileAvatar } from "../../components/profile-avatar";
import { useAuth } from "../../hooks/use-auth";
import { useRefreshOnFocus } from "../../hooks/use-refresh-on-focus";
import { createDatabaseService } from "../../services/database";
import { db } from "../../services/firebase";
import { styles } from "../../styles/common";
import { dashboardStyles as page } from "../../styles/dashboard";
import type { MemberProfile } from "../../types/database";

type Partner = { chatId: string; userId: string; profile: MemberProfile | null };

export default function RelationsPage() {
  const { user } = useAuth();
  return user ? <Relations key={user.uid} uid={user.uid} /> : null;
}

function Relations({ uid }: { uid: string }) {
  const [attempt, setAttempt] = useState(0);
  const [rows, setRows] = useState<Partner[] | "error" | null>(null);

  useRefreshOnFocus(attempt, useCallback(() => {
    let active = true;
    setRows(null);
    const service = createDatabaseService(db, uid);
    async function load() {
      const relations = await service.listRelations();
      if (!active) return;
      relations.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
      const partners = await Promise.all(relations.map(async (relation) => {
        const userId = relation.members.find((id) => id !== uid);
        if (!userId) throw new Error("Relation invalide");
        const profile = await service.getMemberProfile(userId).catch(() => null);
        return { chatId: relation.id, userId, profile };
      }));
      if (active) setRows(partners);
    }
    void load().catch(() => { if (active) setRows("error"); });
    return () => { active = false; };
  }, [uid]));

  const partners = Array.isArray(rows) ? rows : [];
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={page.content}
      data={partners}
      keyExtractor={(item) => item.chatId}
      ListHeaderComponent={
        <View style={page.section}>
          <Text accessibilityRole="header" style={page.title}>Mes relations</Text>
          {rows === null ? <ActivityIndicator accessibilityLabel="Chargement des relations" /> : null}
          {rows === "error" || partners.some((row) => !row.profile) ? (
            <View style={page.section}>
              <Text accessibilityLiveRegion="polite" style={styles.text}>
                {rows === "error" ? "Impossible de charger tes relations." : "Certains profils sont indisponibles."}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)}>
                <Text style={styles.link}>Réessayer</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={Array.isArray(rows) ? (
        <View style={page.card}>
          <Text style={styles.text}>Tes partenaires apparaîtront ici dès la première demande acceptée.</Text>
          <Link href="/dashbord/gyms" style={styles.link}>Découvrir les sportifs de ma salle</Link>
        </View>
      ) : null}
      renderItem={({ item: { chatId, userId, profile } }) => {
        const name = profile?.displayName ?? "Sportif";
        return (
          <View style={page.card}>
            <View style={local.row}>
              <ProfileAvatar name={name} photoURL={profile?.photoURL} />
              <View style={local.info}>
                <Text style={page.heading}>{name}</Text>
                {profile ? <Text style={styles.text}>{profile.sports.join(" · ")}</Text> : null}
              </View>
            </View>
            {profile ? (
              <Link href={{ pathname: "/dashbord/member/[userId]", params: { userId } }} style={styles.link}>
                Voir le profil et proposer une séance
              </Link>
            ) : null}
            <Link href={{ pathname: "/dashbord/chat/[chatId]", params: { chatId } }} asChild>
              <Pressable accessibilityRole="link" accessibilityLabel={`Ouvrir le chat avec ${name}`} style={styles.button}>
                <Text style={styles.buttonText}>Ouvrir le chat</Text>
              </Pressable>
            </Link>
          </View>
        );
      }}
    />
  );
}

const local = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  info: { flex: 1, gap: 4 },
});
