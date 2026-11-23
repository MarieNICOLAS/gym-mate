import AsyncStorage from "@react-native-async-storage/async-storage";
import { FirebaseError, getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { Platform } from "react-native";
import { firebaseConfig } from "../firebase/config";

const useEmulators = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true';
const config = useEmulators
  ? { apiKey: 'demo-gymmate-key', authDomain: 'demo-gymmate.firebaseapp.com', projectId: 'demo-gymmate', appId: 'demo-gymmate' }
  : firebaseConfig;
const app = getApps().length ? getApp() : initializeApp(config);

const mobileAuth = () => {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch (error) {
    if (
      !(error instanceof FirebaseError) ||
      error.code !== "auth/already-initialized"
    )
      throw error;
    return getAuth(app);
  }
};
export const auth = Platform.OS === "web" ? getAuth(app) : mobileAuth();
export const db = getFirestore(app);

// Retained through Fast Refresh; changing the target requires a full app restart.
const runtime = globalThis as typeof globalThis & { gymMateEmulatorsConnected?: boolean };
if (useEmulators && !runtime.gymMateEmulatorsConnected) {
  const host = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST || '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  runtime.gymMateEmulatorsConnected = true;
}
