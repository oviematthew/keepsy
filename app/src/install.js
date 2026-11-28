// Downloads a newer Keepsy and puts it in place of the running copy.
// Electron's own updater needs a signed app on Mac, so Keepsy does this itself.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile, spawn } = require("child_process");
const { promisify } = require("util");

// Electron's fs treats app.asar as a folder, which breaks deleting an app bundle.
const rawFs = process.versions.electron ? require("original-fs") : fs;
const run = promisify(execFile);

const APP_ID = "com.oviematthew.keepsy";
const DOWNLOADS = "https://github.com/oviematthew/keepsy/releases/download/";
const STALL_MS = 30000; // give up when nothing arrives for this long

// The .app folder the running copy lives in.
const bundlePath = (execPath) => path.resolve(execPath, "../../..");

// Where the new and previous copies sit while they're being swapped.
const swapPaths = (bundle) => ({
  staged: path.join(path.dirname(bundle), ".Keepsy-new.app"),
  previous: path.join(path.dirname(bundle), ".Keepsy-previous.app"),
});

const remove = (target) => rawFs.promises.rm(target, { recursive: true, force: true });

// False when this copy can't replace itself: a development build, or a Mac app
// opened from the .dmg or from a folder it isn't allowed to change.
function canInstall({ platform, isPackaged, execPath }) {
  if (!isPackaged) return false;
  if (platform === "win32") return true;
  if (platform !== "darwin") return false;
  const bundle = bundlePath(execPath);
  // macOS runs some downloaded apps from a temporary read-only copy.
  if (!bundle.endsWith(".app") || bundle.includes("/AppTranslocation/")) return false;
  try {
    fs.accessSync(path.dirname(bundle), fs.constants.W_OK);
    fs.accessSync(bundle, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

// Saves the installer to `file` and checks it matches what GitHub published.
async function download({ url, size, sha256 }, file, { fetch, onProgress }) {
  if (!url.startsWith(DOWNLOADS)) throw new Error("Unexpected download address");
  if (!sha256) throw new Error("The release has no checksum");
  const stop = new AbortController();
  const hash = crypto.createHash("sha256");
  let timer;
  let handle;
  let received = 0;
  const restartTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stop.abort(), STALL_MS);
  };
  try {
    restartTimer();
    const res = await fetch(url, { signal: stop.signal });
    if (!res.ok) throw new Error(`Download failed with status ${res.status}`);
    handle = await fs.promises.open(file, "w");
    for await (const chunk of res.body) {
      restartTimer();
      hash.update(chunk);
      await handle.writeFile(chunk);
      received += chunk.length;
      if (size) onProgress(Math.min(100, Math.floor((received / size) * 100)));
    }
  } finally {
    clearTimeout(timer);
    if (handle) await handle.close();
  }
  if (hash.digest("hex") !== sha256) throw new Error("The download doesn't match the release");
}

// Copies Keepsy out of the .dmg and swaps it for the running app.
async function installMac(dmg, { version, execPath, work }) {
  const bundle = bundlePath(execPath);
  const { staged, previous } = swapPaths(bundle);
  const mount = path.join(work, "mount");
  await run("hdiutil", ["attach", dmg, "-nobrowse", "-readonly", "-noautoopen", "-mountpoint", mount]);
  try {
    const source = path.join(mount, "Keepsy.app");
    const plist = path.join(source, "Contents", "Info.plist");
    const read = async (key) => (await run("plutil", ["-extract", key, "raw", plist])).stdout.trim();
    if ((await read("CFBundleIdentifier")) !== APP_ID) throw new Error("The download isn't Keepsy");
    const found = await read("CFBundleShortVersionString");
    if (found !== version) throw new Error(`Expected version ${version}, found ${found}`);
    await remove(staged);
    await run("ditto", [source, staged]);
  } finally {
    await run("hdiutil", ["detach", mount, "-force"]).catch(() => {});
  }
  await remove(previous);
  await rawFs.promises.rename(bundle, previous);
  try {
    await rawFs.promises.rename(staged, bundle);
  } catch (err) {
    await rawFs.promises.rename(previous, bundle); // put the old app back
    throw err;
  }
}

// Runs the installer silently. It replaces the app and opens it again.
function installWindows(installer) {
  return new Promise((resolve, reject) => {
    const child = spawn(installer, ["--updated", "/S", "--force-run"], { detached: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

// Deletes what an earlier Mac update left beside the app.
async function cleanUp(execPath) {
  const { staged, previous } = swapPaths(bundlePath(execPath));
  await Promise.all([remove(staged), remove(previous)]);
}

module.exports = { canInstall, download, installMac, installWindows, cleanUp };
