import type { FirebaseOptions } from "firebase/app";

function emulatorPort(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback;
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error("Port Firebase invalide dans .env.local (1 à 65535).");
  }
  return port;
}

// Expo replaces the explicit process.env.EXPO_PUBLIC_* accesses at bundle time.
export function readFirebaseConfig() {
  const mode = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS;
  if (mode === "true") {
    const host = (process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST ?? "127.0.0.1").trim();
    if (!/^[\w.-]+$/.test(host)) {
      throw new Error("Hôte Firebase invalide. Indique un nom ou une IPv4 sans http:// ni port.");
    }
    return {
      config: {
        apiKey: "demo-gymmate-key",
        authDomain: "demo-gymmate.firebaseapp.com",
        projectId: "demo-gymmate",
        appId: "demo-gymmate",
      },
      emulators: {
        host,
        authPort: emulatorPort(process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT, 9099),
        firestorePort: emulatorPort(process.env.EXPO_PUBLIC_FIRESTORE_EMULATOR_PORT, 8080),
      },
    };
  }
  if (mode !== "false") {
    throw new Error(
      "Définis EXPO_PUBLIC_USE_FIREBASE_EMULATORS dans .env.local (true en local, false à distance).",
    );
  }

  const config: FirebaseOptions = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim(),
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim(),
  };
  const missing = Object.entries(config)
    .filter(([, value]) => !value)
    .map(([key]) => key);
  if (missing.length) {
    throw new Error(`Configuration Firebase incomplète (${missing.join(", ")}). Consulte .env.example.`);
  }
  return { config, emulators: null };
}
