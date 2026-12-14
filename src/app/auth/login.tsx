import { Link } from "expo-router";
import { FirebaseError } from "firebase/app";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MaterialIcon } from "../../components/material-icon";
import { PasswordInput } from "../../components/password-input";
import { palette } from "../../constants/palette";
import { auth, setSessionPersistence } from "../../services/firebase";
import { styles } from "../../styles/common";

export default function LoginPage() {
  // useState garde les valeurs saisies pendant que la page est affichée.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (loading) return;

    if (!email.trim() || !password) {
      setMessage("Remplis les deux champs.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      await setSessionPersistence(rememberMe);
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword("");
    } catch (error) {
      // Si Firebase refuse la connexion, on affiche une explication.
      const code = error instanceof FirebaseError ? error.code : "";

      if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password", "auth/invalid-email"].includes(code)) {
        setMessage("Adresse e-mail ou mot de passe incorrect.");
      } else if (code === "auth/network-request-failed") {
        setMessage("Connexion impossible. Vérifie ta connexion Internet.");
      } else if (code === "auth/too-many-requests") {
        setMessage("Trop de tentatives. Patiente avant de réessayer.");
      } else if (code === "auth/user-disabled") {
        setMessage("Ce compte a été désactivé.");
      } else {
        setMessage("Connexion impossible. Code : " + (code || "erreur inconnue"));
      }
    } finally {
      // Le bouton redevient disponible, que la connexion ait réussi ou non.
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text accessibilityRole="header" style={styles.title}>Connexion</Text>
        <Text style={styles.text}>Connecte-toi à ton compte GymMate.</Text>

        <Text style={styles.label}>Adresse e-mail</Text>
        <TextInput
          accessibilityLabel="Adresse e-mail"
          style={styles.input}
          placeholder="exemple@email.fr"
          placeholderTextColor={palette.muted}
          value={email}
          editable={!loading}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Mot de passe</Text>
        <PasswordInput
          accessibilityLabel="Mot de passe"
          fieldName="le mot de passe"
          value={password}
          editable={!loading}
          onChangeText={setPassword}
          autoComplete="current-password"
        />

        <Pressable
          accessibilityRole="checkbox"
          aria-checked={rememberMe}
          disabled={loading}
          onPress={() => setRememberMe((current) => !current)}
          style={loginStyles.rememberRow}
        >
          <View style={[loginStyles.checkbox, rememberMe && loginStyles.checked]}>
            {rememberMe ? <MaterialIcon name="check" color={palette.textInverse} size={16} /> : null}
          </View>
          <Text style={styles.label}>Se souvenir de moi</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          style={styles.button}
          onPress={handleLogin}
          disabled={loading}
          accessibilityState={{ disabled: loading, busy: loading }}
        >
          <Text style={styles.buttonText}>{loading ? "Connexion en cours…" : "Se connecter"}</Text>
        </Pressable>

        {message !== "" && (
          <Text accessibilityLiveRegion="polite" style={styles.text}>
            {message}
          </Text>
        )}
        <Link href="/auth/signup" push style={styles.link}>
          Créer un compte
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const loginStyles = StyleSheet.create({
  rememberRow: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10 },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderRadius: 4,
    borderColor: palette.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: { backgroundColor: palette.primary, borderColor: palette.primary },
});
