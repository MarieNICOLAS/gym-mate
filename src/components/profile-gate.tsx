import { signOutOfGymMate } from "../services/session";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useAuth } from "../hooks/use-auth";

import { styles } from "../styles/common";
import { SessionLoading } from "./session-loading";

export function ProfileGate() {
  const { profileLoading, reloadProfile } = useAuth();
  const [error, setError] = useState("");
  if (profileLoading) return <SessionLoading />;
  return (
    <View style={[styles.screen, styles.content]}>
      <Text accessibilityRole="header" style={styles.title}>
        Profil indisponible
      </Text>
      <Text style={styles.text}>
        Impossible de charger ton profil. Vérifie ta connexion et réessaie.
      </Text>
      <Pressable
        accessibilityRole="button"
        style={styles.button}
        onPress={() => void reloadProfile()}
      >
        <Text style={styles.buttonText}>Réessayer</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        style={[styles.button, styles.buttonOutline]}
        onPress={() =>
          void signOutOfGymMate().catch(() =>
            setError("Déconnexion impossible. Réessaie."),
          )
        }
      >
        <Text style={styles.buttonText}>Se déconnecter</Text>
      </Pressable>
      {error ? <Text style={styles.text}>{error}</Text> : null}
    </View>
  );
}
