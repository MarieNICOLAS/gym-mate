import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const binary = process.platform === "win32" ? "adb.exe" : "adb";
const folders = [
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  join(homedir(), "AppData", "Local", "Android", "Sdk"),
  join(homedir(), "Downloads"),
  homedir(),
].filter(Boolean);
const adb = folders.map((dir) => join(dir, "platform-tools", binary)).find(existsSync) ?? binary;

function run(...args) {
  const result = spawnSync(adb, ["-d", ...args], { encoding: "utf8", windowsHide: true });
  if (result.error?.code === "ENOENT") {
    throw new Error("ADB introuvable. Extrais platform-tools dans ton dossier utilisateur ou ajoute-le au PATH.");
  }
  if (result.error || result.status !== 0) {
    throw new Error((result.stderr || result.error?.message || "").trim() +
      " Branche un seul téléphone et autorise le débogage USB sur cet ordinateur.");
  }
  return result.stdout.trim();
}

try {
  const active = run("reverse", "--list").split(/\r?\n/);
  for (const port of [9099, 8080, 8081]) {
    const tcp = "tcp:" + port;
    if (!active.some((line) => line.endsWith(tcp + " " + tcp))) {
      run("reverse", "--no-rebind", tcp, tcp);
    }
  }
  console.log("Firebase et Expo reliés par USB. Ouvre exp://127.0.0.1:8081 dans Expo Go SDK 57.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
