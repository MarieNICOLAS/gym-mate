import { MaterialSymbols_400Regular } from "@expo-google-fonts/material-symbols/400Regular";
import { useFonts } from "expo-font";
import { Stack, useNavigationContainerRef, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Fragment, useEffect, useState } from "react";
import { DashboardHeader } from "../components/dashboard-header";
import { materialSymbolsFont } from "../components/material-icon";
import { MessagePush } from "../components/message-push";
import { SessionLoading } from "../components/session-loading";
import { palette } from "../constants/palette";
import { AuthProvider, useAuth } from "../hooks/use-auth";
import { isProfileComplete } from "../services/profile-validation";

export default function RootLayout() {
  return (
    <AuthProvider>
      <AppNavigation />
    </AuthProvider>
  );
}

function AppNavigation() {
  const { user, loading, profile } = useAuth();
  const isHome = usePathname() === "/dashbord/homepage";
  const navigation = useNavigationContainerRef();
  const [canGoBack, setCanGoBack] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    [materialSymbolsFont]: MaterialSymbols_400Regular,
  });

  useEffect(() => {
    const updateBack = () => setCanGoBack(navigation.canGoBack());
    const stopReady = navigation.addListener("ready", updateBack);
    const stopState = navigation.addListener("state", updateBack);
    updateBack();
    return () => {
      stopReady();
      stopState();
    };
  }, [navigation]);

  if (fontError) throw fontError;
  if (loading || !fontsLoaded) return <SessionLoading />;

  return (
    <>
      <StatusBar style={user ? "light" : "dark"} />
      {user ? (
        <Fragment key={user.uid}>
          <MessagePush uid={user.uid} ready={Boolean(profile?.gymId)} />
          <DashboardHeader
            uid={user.uid}
            showSearch={isHome}
            showNotifications={Boolean(profile?.gymId && isProfileComplete(profile))}
            onBack={canGoBack ? () => navigation.goBack() : undefined}
          />
        </Fragment>
      ) : null}
      <Stack
        screenOptions={{
          headerShown: !user,
          headerBackButtonDisplayMode: "minimal",
          headerStyle: { backgroundColor: palette.background },
          headerTintColor: palette.text,
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Protected guard={!user}>
          <Stack.Screen name="index" options={{ title: "GymMate" }} />
          <Stack.Screen name="auth/login" options={{ title: "Connexion" }} />
        </Stack.Protected>
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="dashbord" />
          <Stack.Screen name="profile-edit" options={{ title: "Profil sportif" }} />
          <Stack.Screen name="choose-gym" options={{ title: "Choisir une salle" }} />
          <Stack.Screen name="gym/[gymId]" options={{ title: "Salle de sport" }} />
        </Stack.Protected>
        <Stack.Screen name="auth/signup" options={{ title: "Inscription" }} />
      </Stack>
    </>
  );
}
