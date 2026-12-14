import AsyncStorage from "@react-native-async-storage/async-storage";
import { signOut } from "firebase/auth";
import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Platform } from "react-native";
import { auth, db } from "./firebase";

const pushTokenKey = "gymmate.messagePushToken";
let signingOut = false;

export async function registerMessageDevice(uid: string, token: string) {
  const previous = await AsyncStorage.getItem(pushTokenKey);
  if (signingOut || auth.currentUser?.uid !== uid) return;
  if (previous !== token) await AsyncStorage.setItem(pushTokenKey, token);
  if (signingOut || auth.currentUser?.uid !== uid) return;
  await setDoc(doc(db, "messagePushDevices", token), { uid, updatedAt: serverTimestamp() });
  if (previous && previous !== token && auth.currentUser?.uid === uid) {
    await deleteDoc(doc(db, "messagePushDevices", previous)).catch(() => {});
  }
}

export async function removeMessageDevice(uid: string) {
  const token = await AsyncStorage.getItem(pushTokenKey);
  if (token && auth.currentUser?.uid === uid) {
    await deleteDoc(doc(db, "messagePushDevices", token));
  }
}

export async function signOutOfGymMate() {
  if (signingOut) return;
  signingOut = true;
  try {
    const uid = auth.currentUser?.uid;
    if (uid && Platform.OS !== "web") {
      // Keep offline logout usable when Firestore cannot acknowledge the removal.
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          removeMessageDevice(uid),
          new Promise<void>((resolve) => { timeout = setTimeout(resolve, 1500); }),
        ]);
      } catch {
        // Pushes use generic text, and tapping them requires the recipient's session.
      } finally {
        clearTimeout(timeout);
      }
    }
    await signOut(auth);
  } finally {
    signingOut = false;
  }
}
