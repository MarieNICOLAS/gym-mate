import { MaterialSymbols_400Regular } from "@expo-google-fonts/material-symbols/400Regular";
import { useFonts } from "expo-font";
import { router, Stack, useNavigationContainerRef, usePathname } from "expo-router";
import { BackHandler, Platform } from "react-native";
import { fallbackForPath } from "../services/navigation";
import { StatusBar } from "expo-status-bar";
import { Fragment, useEffect, useState } from "react";
import { AppHeader } from "../components/app-header";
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
  const path = usePathname();
  const showSearch = path.startsWith("/dashbord/") && path !== "/dashbord/search";
  const ready = Boolean(profile?.gymId && isProfileComplete(profile));
  const isAuthForm = path === "/auth/login" || path === "/auth/signup";
  const fallback = user ? fallbackForPath(path, ready) : isAuthForm ? "/" : undefined;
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

  useEffect(() => {
    if (!fallback || Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (navigation.canGoBack()) return false;
      router.replace(fallback);
      return true;
    });
    return () => subscription.remove();
  }, [navigation, fallback]);

  const onBack = canGoBack ? () => navigation.goBack()
    : fallback ? () => router.replace(fallback) : undefined;

  if (fontError) throw fontError;
  if (loading || !fontsLoaded) return <SessionLoading />;

  return (
    <>
      <StatusBar style="dark" />
      {user ? (
        <Fragment key={user.uid}>
          <MessagePush uid={user.uid} ready={Boolean(profile?.gymId)} />
          <DashboardHeader
            uid={user.uid}
            showSearch={showSearch}
            showNotifications={ready}
            onBack={onBack}
          />
        </Fragment>
      ) : isAuthForm ? <AppHeader onBack={onBack} /> : null}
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
          <Stack.Screen name="index" options={{ title: "GymMate", headerShown: false }} />
          <Stack.Screen name="auth/login" options={{ title: "Connexion", headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="dashbord" />
          <Stack.Screen name="profile-edit" options={{ title: "Profil sportif" }} />
          <Stack.Screen name="choose-gym" options={{ title: "Choisir une salle" }} />
          <Stack.Screen name="gym/[gymId]" options={{ title: "Salle de sport" }} />
        </Stack.Protected>
        <Stack.Screen name="auth/signup" options={{ title: "Inscription", headerShown: false }} />
      </Stack>
    </>
  );
}
