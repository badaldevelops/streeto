import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const googleServices = path.join(root, "android", "app", "google-services.json");
const keystore = process.env.QTOO_ANDROID_KEYSTORE;
const signingValues = [
  ["QTOO_ANDROID_KEYSTORE", keystore],
  ["QTOO_ANDROID_STORE_PASSWORD", process.env.QTOO_ANDROID_STORE_PASSWORD],
  ["QTOO_ANDROID_KEY_ALIAS", process.env.QTOO_ANDROID_KEY_ALIAS],
  ["QTOO_ANDROID_KEY_PASSWORD", process.env.QTOO_ANDROID_KEY_PASSWORD],
];

try {
  await stat(googleServices);
} catch {
  throw new Error("Firebase config is missing. Add android/app/google-services.json for com.qtoo.business first.");
}
const missing = signingValues.filter(([, value]) => !value).map(([name]) => name);
if (missing.length) throw new Error(`Set Android release signing values before publishing: ${missing.join(", ")}`);
try {
  await stat(keystore);
} catch {
  throw new Error("QTOO_ANDROID_KEYSTORE must point to the existing private release keystore.");
}

const gradle = process.platform === "win32" ? "gradlew.bat" : "./gradlew";
const build = spawn(gradle, ["assembleRelease"], {
  cwd: path.join(root, "android"),
  stdio: "inherit",
  shell: process.platform === "win32",
  env: process.env,
});
const exitCode = await new Promise((resolve, reject) => {
  build.once("error", reject);
  build.once("exit", resolve);
});
if (exitCode !== 0) process.exit(exitCode ?? 1);

const source = path.join(root, "android", "app", "build", "outputs", "apk", "release", "app-release.apk");
const destination = path.join(root, "public", "downloads", "qtoo-business.apk");
await mkdir(path.dirname(destination), { recursive: true });
await copyFile(source, destination);
console.log(`Signed Qtoo Business APK is ready at ${path.relative(root, destination)}.`);
