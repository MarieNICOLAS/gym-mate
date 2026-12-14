import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { readFirebaseConfig } from "../src/services/firebaseConfig.ts";

// Node runs this file in an isolated test process.
beforeEach(() => {
  for (const name of Object.keys(process.env)) {
    if (name.startsWith("EXPO_PUBLIC_")) delete process.env[name];
  }
});

test("aucun projet distant implicite", () => {
  assert.throws(readFirebaseConfig, /USE_FIREBASE_EMULATORS/);
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS = "yes";
  assert.throws(readFirebaseConfig, /USE_FIREBASE_EMULATORS/);
});

test("émulateurs indépendants des paramètres distants", () => {
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS = "true";
  process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID = "other";
  const { config, emulators } = readFirebaseConfig();
  assert.equal(config.projectId, "demo-gymmate");
  assert.deepEqual(emulators, { host: "127.0.0.1", authPort: 9099, firestorePort: 8080 });
});

test("hôte Android et ports explicites", () => {
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS = "true";
  process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST = "10.0.2.2";
  process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT = "9199";
  process.env.EXPO_PUBLIC_FIRESTORE_EMULATOR_PORT = "8180";
  assert.deepEqual(readFirebaseConfig().emulators, {
    host: "10.0.2.2", authPort: 9199, firestorePort: 8180,
  });
  process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST = "http://localhost:9099";
  assert.throws(readFirebaseConfig, /Hôte/);
  process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST = "localhost";
  for (const invalid of ["0", "65536", "abc", "1.5"]) {
    process.env.EXPO_PUBLIC_FIRESTORE_EMULATOR_PORT = invalid;
    assert.throws(readFirebaseConfig, /Port/);
  }
});

test("mode distant exige les quatre paramètres sans afficher leurs valeurs", () => {
  process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS = "false";
  process.env.EXPO_PUBLIC_FIREBASE_API_KEY = "test-key";
  process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN = "test.invalid";
  process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID = "test-project";
  process.env.EXPO_PUBLIC_FIREBASE_APP_ID = "  ";
  assert.throws(readFirebaseConfig, (error) =>
    error.message.includes("appId") && !error.message.includes("test-key"));
  process.env.EXPO_PUBLIC_FIREBASE_APP_ID = "test-app";
  const { config, emulators } = readFirebaseConfig();
  assert.equal(emulators, null);
  assert.equal(config.projectId, "test-project");
  assert.equal(config.appId, "test-app");
});
