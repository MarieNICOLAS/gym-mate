import { Redirect, Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { MaterialIcon, type MaterialIconName } from "../../components/material-icon";
import { ProfileGate } from "../../components/profile-gate";
import { SessionLoading } from "../../components/session-loading";
import { palette } from "../../constants/palette";
import { useAuth } from "../../hooks/use-auth";
import { InboxProvider, useInbox } from "../../hooks/use-inbox";
import { isProfileComplete } from "../../services/profile-validation";

const tabs = [
  { name: "homepage", title: "Découvrir", icon: "home" },
  { name: "requests", title: "Demandes", icon: "notifications" },
  { name: "sessions", title: "Séances", icon: "calendar_month" },
  { name: "chats", title: "Messages", icon: "sms" },
  { name: "profile", title: "Profil", icon: "person" },
] as const satisfies readonly {
  name: string;
  title: string;
  icon: MaterialIconName;
}[];

export default function DashboardLayout() {
  const { user, loading, profile, profileLoading, profileError } = useAuth();
  if (loading) return <SessionLoading />;
  if (!user) return <Redirect href="/auth/login" />;
  if (profileLoading || profileError) return <ProfileGate />;
  if (!isProfileComplete(profile)) return <Redirect href="/profile-edit" />;
  if (!profile?.gymId) return <Redirect href="/choose-gym" />;

  return (
    <InboxProvider key={user.uid} uid={user.uid}>
      <DashboardTabs />
    </InboxProvider>
  );
}

function DashboardTabs() {
  const { hasUnread } = useInbox();
  return (
    <Tabs
      initialRouteName="homepage"
      backBehavior="fullHistory"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.secondary,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
        },
      }}
    >
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarAccessibilityLabel: name === "chats" && hasUnread
              ? "Messages non lus" : title,
            tabBarIcon: ({ color }) => (
              <View>
                <MaterialIcon name={icon} color={color} />
                {name === "chats" && hasUnread ? <View style={badge.dot} /> : null}
              </View>
            ),
          }}
        />
      ))}
      <Tabs.Screen name="search" options={{ href: null, title: "Recherche" }} />
      <Tabs.Screen name="gyms" options={{ href: null, title: "Ma salle" }} />
      <Tabs.Screen name="relations" options={{ href: null, title: "Mes relations" }} />
      <Tabs.Screen
        name="chat/[chatId]"
        options={{ href: null, title: "Conversation" }}
      />
      <Tabs.Screen
        name="member/[userId]"
        options={{ href: null, title: "Sportif" }}
      />
      <Tabs.Screen name="dashboard" options={{ href: null }} />
    </Tabs>
  );
}

const badge = StyleSheet.create({
  dot: {
    position: "absolute", top: -2, right: -5,
    width: 11, height: 11, borderRadius: 6,
    borderWidth: 1.5, borderColor: palette.surface, backgroundColor: palette.error,
  },
});
