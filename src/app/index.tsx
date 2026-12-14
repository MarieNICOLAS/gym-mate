import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, Redirect } from "expo-router";
import { useAuth } from "../hooks/use-auth";
import { SessionLoading } from "../components/session-loading";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { palette } from "../constants/palette";
import { styles } from "../styles/common";

export default function HomePage() {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoading />;
  if (user) return <Redirect href="/dashbord/homepage" />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={landing.header}>
        <View style={landing.line} />
        <Text accessibilityRole="header" style={landing.welcome}>Bienvenue</Text>
        <View style={landing.line} />
      </View>
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, landing.center]}>
        <View style={landing.intro}>
          <Image
            source={require("../../assets/brand/gymmate-vertical-light.png")}
            accessible accessibilityLabel="GymMate" contentFit="contain"
            style={landing.logo}
          />
          <Text style={[styles.text, landing.subtitle]}>
            Trouve un partenaire de sport dans ta salle et organise tes séances avec lui.
          </Text>
        </View>
        <View style={landing.actions}>
          <Link href="/auth/signup" asChild>
            <Pressable accessibilityRole="button" style={styles.button}>
              <Text style={styles.buttonText}>S’inscrire</Text>
            </Pressable>
          </Link>
          <Link href="/auth/login" asChild>
            <Pressable
              accessibilityRole="button"
              style={StyleSheet.flatten([styles.button, styles.buttonOutline])}
            >
              <Text style={styles.buttonText}>Se connecter</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
      <View style={landing.footer}>
        <Text style={landing.copyright}>© {new Date().getFullYear()} GymMate</Text>
      </View>
    </SafeAreaView>
  );
}

const landing = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, paddingVertical: 16 },
  line: { height: 1, width: 36, backgroundColor: palette.border },
  welcome: { fontSize: 14, fontWeight: "600", letterSpacing: 1.5, color: palette.secondary },
  center: { flexGrow: 1, justifyContent: "center", gap: 48 },
  intro: { alignItems: "center", gap: 16 },
  logo: { width: "80%", maxWidth: 240, aspectRatio: 1.25 },
  subtitle: { fontStyle: "italic", textAlign: "center", maxWidth: 320 },
  actions: { gap: 14 },
  footer: { paddingVertical: 16, alignItems: "center" },
  copyright: { color: palette.muted, fontSize: 13 },
});
