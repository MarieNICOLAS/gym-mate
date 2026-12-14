import AsyncStorage from "@react-native-async-storage/async-storage";
import { FirebaseError, getApp, getApps, initializeApp } from "firebase/app";
import {
    browserLocalPersistence,
    browserSessionPersistence,
    connectAuthEmulator,
    getAuth,
    getReactNativePersistence,
    inMemoryPersistence,
    initializeAuth,
    setPersistence,
} from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { Platform } from "react-native";
import { readFirebaseConfig } from "./firebaseConfig";

const { config, emulators } = readFirebaseConfig();
const app = getApps().length ? getApp() : initializeApp(config);
if (app.options.projectId !== config.projectId) {
  throw new Error("Projet Firebase modifié. Redémarre Expo et recharge complètement GymMate.");
}
const nativePersistence = Platform.OS === "web"
  ? null
  : getReactNativePersistence(AsyncStorage);

const mobileAuth = () => {
  try {
    return initializeAuth(app, {
      persistence: nativePersistence ?? inMemoryPersistence,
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

export function setSessionPersistence(rememberMe: boolean) {
  if (Platform.OS === "web") {
    return setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence,
    );
  }
  return setPersistence(
    auth,
    rememberMe && nativePersistence ? nativePersistence : inMemoryPersistence,
  );
}

// Retained through Fast Refresh; changing the target requires a full app restart.
const runtime = globalThis as typeof globalThis & {
  gymMateEmulatorsConnected?: boolean;
};
if (emulators && !runtime.gymMateEmulatorsConnected) {
  const { host, authPort, firestorePort } = emulators;
  connectAuthEmulator(auth, `http://${host}:${authPort}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(db, host, firestorePort);
  runtime.gymMateEmulatorsConnected = true;
}
