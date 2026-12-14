import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { ProfileAvatar } from "../../components/profile-avatar";
import { palette } from "../../constants/palette";
import { useAuth } from "../../hooks/use-auth";
import { useInbox } from "../../hooks/use-inbox";
import { createDatabaseService } from "../../services/database";
import { db } from "../../services/firebase";
import { styles } from "../../styles/common";
import { dashboardStyles as page } from "../../styles/dashboard";

export default function ChatsPage() {
  const { user } = useAuth();
  const { rows, loading, error, retry } = useInbox();
  const uid = user?.uid;
  const [invitations, setInvitations] = useState(0);
  useEffect(() => {
    if (!uid) return;
    return createDatabaseService(db, uid).subscribeToPendingRequestCount(setInvitations);
  }, [uid]);

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={inbox.list}
      data={rows}
      keyExtractor={({ chat }) => chat.id}
      ListHeaderComponent={
        <>
          <View style={inbox.header}>
            <Text accessibilityRole="header" style={page.title}>Messages</Text>
            <Link href={{ pathname: "/dashbord/requests", params: { direction: "received" } }} asChild>
              <Pressable accessibilityRole="link" hitSlop={8} style={inbox.invitations}>
                <Text style={inbox.link}>Invitations{invitations > 0 ? ` (${invitations})` : ""}</Text>
              </Pressable>
            </Link>
          </View>
          <Link href="/dashbord/relations" asChild>
            <Pressable accessibilityRole="link" style={page.filterButton}>
              <Text style={inbox.link}>Mes relations</Text>
            </Pressable>
          </Link>
          {loading ? <ActivityIndicator color={palette.primary} /> : null}
          {error ? (
            <Pressable accessibilityRole="button" onPress={retry}>
              <Text style={inbox.link}>Chargement incomplet. Réessayer</Text>
            </Pressable>
          ) : null}
        </>
      }
      ListEmptyComponent={!loading && !error ? (
        <View style={page.section}>
          <Text style={styles.text}>La conversation s’ouvre après la première demande acceptée.</Text>
          <Link style={styles.link} href="/dashbord/gyms">Trouver un partenaire</Link>
        </View>
      ) : null}
      renderItem={({ item: { chat, partner, latest, unread } }) => {
        const name = partner?.displayName || "Sportif";
        const date = latest?.createdAt?.toDate();
        const time = date && (date.toDateString() === new Date().toDateString()
          ? date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
          : date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }));
        return (
          <Link href={{ pathname: "/dashbord/chat/[chatId]", params: { chatId: chat.id } }} asChild>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={unread ? `${name}, nouveau message` : name}
              style={({ pressed }) => [inbox.row, pressed && inbox.pressed]}
            >
              <ProfileAvatar name={name} photoURL={partner?.photoURL} />
              <View style={inbox.preview}>
                <Text numberOfLines={1} style={inbox.name}>{name}</Text>
                <Text numberOfLines={1} style={[inbox.summary, unread && inbox.unread]}>
                  {latest ? `${latest.senderId === uid ? "Toi · " : ""}${latest.text}` : "Démarrer la conversation"}
                </Text>
              </View>
              <View style={inbox.status}>
                {time ? <Text style={inbox.time}>{time}</Text> : null}
                {unread ? <View style={inbox.dot} /> : null}
              </View>
            </Pressable>
          </Link>
        );
      }}
    />
  );
}

const inbox = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingVertical: 18, gap: 6 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", marginBottom: 14, gap: 8 },
  invitations: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 18, backgroundColor: palette.surface },
  link: { color: palette.link, fontWeight: "700" },
  row: { minHeight: 74, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 12 },
  pressed: { backgroundColor: palette.surface },
  preview: { flex: 1, gap: 4 },
  name: { color: palette.text, fontSize: 16, fontWeight: "700" },
  summary: { color: palette.muted, fontSize: 14 },
  unread: { color: palette.text, fontWeight: "700" },
  status: { alignItems: "flex-end", gap: 6 },
  time: { color: palette.muted, fontSize: 12 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: palette.error },
});
