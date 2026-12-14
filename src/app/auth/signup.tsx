import { Link, Redirect, router } from "expo-router";
import { FirebaseError } from "firebase/app";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { useRef, useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
} from "react-native";
import { PasswordInput } from "../../components/password-input";
import { palette } from "../../constants/palette";
import { useAuth } from "../../hooks/use-auth";
import { createDatabaseService } from "../../services/database";
import { auth, db, setSessionPersistence } from "../../services/firebase";
import { styles } from "../../styles/common";

export default function SignupPage() {
  const { user, reloadProfile } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const submitting = useRef(false);

  async function handleSignup() {
    if (submitting.current || accountCreated) return;

    if (!name.trim() || !email.trim() || !password.trim()) {
      setMessage("Remplis tous les champs.");
      return;
    }

    if (name.trim().length < 2 || name.trim().length > 40) {
      setMessage("Le nom doit contenir 2 à 40 caractères.");
      return;
    }
    if (password !== confirmation) {
      setMessage("Les mots de passe ne correspondent pas.");
      return;
    }

    if (!email.includes("@")) {
      setMessage("L’adresse e-mail doit contenir un @.");
      return;
    }

    if (password.length < 8) {
      setMessage("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    submitting.current = true;
    setLoading(true);
    setMessage("");

    try {
      await setSessionPersistence(true);
      // Firebase crée le compte et connecte automatiquement cet utilisateur.
      const result = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      setAccountCreated(true);
      setPassword("");
      setConfirmation("");

      try {
        await updateProfile(result.user, { displayName: name.trim() });
        await createDatabaseService(db, result.user.uid).ensureProfile(name);
        await reloadProfile();
        router.replace("/profile-edit");
      } catch {
        setMessage(
          "Ton compte est créé. Tu peux reprendre la création de ton profil sans recréer de compte.",
        );
      }
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : "";

      if (code === "auth/email-already-in-use") {
        setMessage(
          "Cette adresse e-mail est déjà utilisée. Utilise la page Connexion.",
        );
      } else if (code === "auth/invalid-email") {
        setMessage("Saisis une adresse e-mail valide.");
      } else if (
        code === "auth/weak-password" ||
        code === "auth/password-does-not-meet-requirements"
      ) {
        setMessage(
          "Ce mot de passe est trop faible. Choisis-en un plus long avec des majuscules, minuscules, chiffres et caractères spéciaux.",
        );
      } else if (code === "auth/network-request-failed") {
        setMessage("Inscription impossible. Vérifie ta connexion Internet.");
      } else if (code === "auth/too-many-requests") {
        setMessage("Trop de tentatives. Patiente avant de réessayer.");
      } else {
        setMessage(
          "Inscription impossible. Code : " + (code || "erreur inconnue"),
        );
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  if (user && !loading && !accountCreated) {
    return <Redirect href="/dashbord/homepage" />;
  }
  if (!user && !loading && accountCreated) {
    return <Redirect href="/" />;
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
        <Text style={styles.title}>Inscription</Text>

        <Text style={styles.label}>Prénom</Text>
        <TextInput
          accessibilityLabel="Prénom"
          style={styles.input}
          value={name}
          editable={!loading && !accountCreated}
          onChangeText={setName}
          autoCapitalize="words"
          maxLength={40}
        />

        <Text style={styles.label}>Adresse e-mail</Text>
        <TextInput
          accessibilityLabel="Adresse e-mail"
          style={styles.input}
          placeholder="exemple@email.fr"
          placeholderTextColor={palette.muted}
          value={email}
          editable={!loading && !accountCreated}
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
          placeholder="8 caractères minimum"
          value={password}
          editable={!loading && !accountCreated}
          onChangeText={setPassword}
          autoComplete="new-password"
        />

        <Text style={styles.label}>Confirmer le mot de passe</Text>
        <PasswordInput
          accessibilityLabel="Confirmer le mot de passe"
          fieldName="la confirmation du mot de passe"
          value={confirmation}
          editable={!loading && !accountCreated}
          onChangeText={setConfirmation}
          autoComplete="new-password"
        />

        <Pressable
          accessibilityRole="button"
          style={styles.button}
          onPress={handleSignup}
          disabled={loading || accountCreated}
          accessibilityState={{
            disabled: loading || accountCreated,
            busy: loading,
          }}
        >
          <Text style={styles.buttonText}>
            {loading
              ? "Inscription en cours…"
              : accountCreated
                ? "Compte créé"
                : "S’inscrire"}
          </Text>
        </Pressable>

        {message !== "" && (
          <Text accessibilityLiveRegion="polite" style={styles.text}>
            {message}
          </Text>
        )}
        {accountCreated ? (
          <Link href="/profile-edit" replace style={styles.link}>
            Continuer vers mon profil
          </Link>
        ) : !loading ? (
          <Link href="/auth/login" push style={styles.link}>
            J’ai déjà un compte
          </Link>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
