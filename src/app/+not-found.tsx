import { Link, Stack } from "expo-router";
import { Text, View } from "react-native";
import { useAuth } from "../hooks/use-auth";
import { styles } from "../styles/common";
import { dashboardStyles as page } from "../styles/dashboard";

export default function NotFound() {
  const { user } = useAuth();
  return (
    <View style={[styles.screen, page.content]}>
      <Stack.Screen options={{ title: "Page introuvable" }} />
      <Text accessibilityRole="header" style={page.title}>Page introuvable</Text>
      <Link replace href={user ? "/dashbord/homepage" : "/"} style={styles.link}>
        Revenir à l’accueil
      </Link>
    </View>
  );
}
