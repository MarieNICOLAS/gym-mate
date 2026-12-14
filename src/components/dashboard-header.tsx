import { signOutOfGymMate } from "../services/session";
import { Link } from "expo-router";

import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { palette } from "../constants/palette";
import { createDatabaseService } from "../services/database";
import { db } from "../services/firebase";
import { dashboardStyles as page } from "../styles/dashboard";
import { MaterialIcon } from "./material-icon";

export function DashboardHeader({
  uid,
  showSearch,
  onBack,
  showNotifications,
}: {
  uid: string;
  showSearch: boolean;
  onBack?: () => void;
  showNotifications: boolean;
}) {
  const [pendingCount, setPendingCount] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  useEffect(() => {
    if (!showNotifications) return;
    return createDatabaseService(db, uid).subscribeToPendingRequestCount(
      setPendingCount,
    );
  }, [showNotifications, uid]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(false);
    try {
      await signOutOfGymMate();
    } catch {
      setSigningOut(false);
      setSignOutError(true);
    }
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={page.headerSurface}>
      <View style={page.header}>
        <View style={page.headerActions}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Revenir à la page précédente"
              onPress={onBack}
              style={page.iconButton}
            >
              <MaterialIcon name="chevron_left" color={palette.textInverse} />
            </Pressable>
          ) : null}
          <Text style={page.brand}>GymMate</Text>
        </View>
        <View style={page.headerActions}>
          {showSearch && showNotifications ? (
            <Link href={{ pathname: "/dashbord/homepage", params: { search: "1" } }} asChild>
              <Pressable accessibilityLabel="Rechercher un partenaire" style={page.iconButton}>
                <MaterialIcon name="search" color={palette.textInverse} />
              </Pressable>
            </Link>
          ) : null}
          {showNotifications ? (
            <Link href="/dashbord/requests" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  pendingCount ? `Notifications : ${pendingCount} en attente` : "Notifications"
                }
                style={page.iconButton}
              >
                <MaterialIcon name="notifications" color={palette.textInverse} />
                {pendingCount > 0 ? (
                  <View style={page.notifBadge}>
                    <Text style={page.notifBadgeText}>{pendingCount}</Text>
                  </View>
                ) : null}
              </Pressable>
            </Link>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Se déconnecter"
            accessibilityState={{ disabled: signingOut, busy: signingOut }}
            disabled={signingOut}
            onPress={handleSignOut}
            style={page.iconButton}
          >
            <MaterialIcon name="logout" color={palette.textInverse} />
          </Pressable>
        </View>
      </View>
      {signOutError ? (
        <Text accessibilityRole="alert" style={page.headerError}>
          La déconnexion a échoué. Réessaie.
        </Text>
      ) : null}
    </SafeAreaView>
  );
}
