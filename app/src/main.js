const {
  app, BrowserWindow, Tray, Menu, clipboard, globalShortcut,
  ipcMain, shell, nativeImage, nativeTheme, net,
} = require("electron");
const fs = require("fs");
const path = require("path");
const { Store } = require("./store");
const { findUpdate } = require("./update");
const installer = require("./install");

const isMac = process.platform === "darwin";
const HOTKEYS = ["CommandOrControl+Shift+V", "Alt+Shift+V"];
const POLL_MS = 500;
const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;
const THEMES = [["system", "Match system"], ["light", "Light"], ["dark", "Dark"]];
const TITLEBAR_HEIGHT = 36;
// Match --bg and --text in the window's CSS.
const windowColor = () => (nativeTheme.shouldUseDarkColors ? "#1B2A2F" : "#F4F8F6");
const titleBarOverlay = () => ({
  color: windowColor(),
  symbolColor: nativeTheme.shouldUseDarkColors ? "#D6E8E0" : "#1B2A2F",
  height: TITLEBAR_HEIGHT,
});

let win = null;
let tray = null;
let store = null;
let lastText = "";
let paused = false;
let confirmDelete = true;
let activeHotkey = null;
let update = null;
let lastCheck = null; // { at, failed }
let checking = null;
let install = { phase: "idle", progress: 0 }; // idle, downloading, installing or failed
let quitting = false;

if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => showWindow());
// macOS doesn't start a second instance when you open a running app from
// Applications, Spotlight or the Dock. It sends "activate" instead.
app.on("activate", () => showWindow());

const settingsFile = () => path.join(app.getPath("userData"), "settings.json");

function loadSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsFile(), "utf8")) || {};
  } catch {
    return {};
  }
}

// Merges the changes into what's already saved.
function saveSettings(changes) {
  try {
    const next = { ...loadSettings(), ...changes };
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(next));
  } catch (err) {
    console.error("Could not save settings:", err);
  }
}

function loadTheme() {
  const { theme } = loadSettings();
  return THEMES.some(([value]) => value === theme) ? theme : "system";
}

// Setting themeSource updates prefers-color-scheme in the window's CSS.
function setTheme(theme) {
  nativeTheme.themeSource = theme;
  saveSettings({ theme });
  refreshTray();
}

function createWindow() {
  win = new BrowserWindow({
    width: 440,
    height: 580,
    minWidth: 360,
    minHeight: 400,
    show: false,
    // Keeps the system's close, minimize and expand buttons, drawn over our header.
    titleBarStyle: "hidden",
    ...(isMac
      ? { trafficLightPosition: { x: 14, y: 12 } }
      : { titleBarOverlay: titleBarOverlay() }),
    backgroundColor: windowColor(),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, "renderer", "index.html"));
  // The close button hides the window so Keepsy keeps saving clips.
  win.on("close", (e) => {
    if (quitting) return;
    e.preventDefault();
    hideWindow();
  });
}

function showWindow() {
  if (!win) return;
  if (isMac) app.show();
  if (win.isMinimized()) win.restore();
  win.show();
  if (isMac) app.focus({ steal: true });
  win.focus();
  win.webContents.send("window:shown");
}

function hideWindow() {
  // Hiding a full-screen window on macOS leaves a blank screen, so leave first.
  if (win.isFullScreen()) {
    win.once("leave-full-screen", hideWindow);
    win.setFullScreen(false);
    return;
  }
  // Hiding the whole app on macOS returns you to the app you were using.
  if (isMac) app.hide();
  else win.hide();
}

// The shortcut brings the window forward, or hides it if you're already in it.
function toggleWindow() {
  if (win.isVisible() && win.isFocused()) hideWindow();
  else showWindow();
}

function broadcast() {
  if (win) win.webContents.send("clips:updated", store.list());
}

// Electron 45+ returns promises from clipboard calls; `await` also works on
// older versions that return plain strings.
let polling = false;
function pollClipboard() {
  setInterval(async () => {
    if (paused || polling) return;
    polling = true;
    try {
      const text = await clipboard.readText();
      if (typeof text === "string" && text && text !== lastText) {
        lastText = text;
        if (store.add(text)) broadcast();
      }
    } catch (err) {
      console.error("Clipboard read failed:", err);
    } finally {
      polling = false;
    }
  }, POLL_MS);
}

function registerHotkey() {
  for (const key of HOTKEYS) {
    if (globalShortcut.register(key, toggleWindow)) {
      activeHotkey = key;
      return;
    }
  }
}

function hotkeyLabel() {
  if (!activeHotkey) return "No shortcut available";
  return activeHotkey
    .replace("CommandOrControl", isMac ? "⌘" : "Ctrl")
    .replace("Shift", isMac ? "⇧" : "Shift")
    .replace("Alt", isMac ? "⌥" : "Alt")
    .split("+")
    .join(isMac ? "" : "+");
}

// A failed check (offline, rate limit) keeps the last result and tries again later.
// Calls made while a check is running share its result.
function checkForUpdate() {
  checking ||= (async () => {
    try {
      update = await findUpdate({
        current: app.getVersion(),
        platform: process.platform,
        fetch: (url, options) => net.fetch(url, options),
      });
      lastCheck = { at: Date.now(), failed: false };
      refreshTray();
    } catch (err) {
      console.error("Update check failed:", err);
      lastCheck = { at: Date.now(), failed: true };
    } finally {
      checking = null;
    }
    return getSettings();
  })();
  return checking;
}

// Opens the installer in your browser, for when Keepsy can't install it.
function downloadUpdate() {
  if (update) shell.openExternal(update.url);
}

const canSelfUpdate = () => installer.canInstall({
  platform: process.platform,
  isPackaged: app.isPackaged,
  execPath: process.execPath,
});

const updating = () => install.phase === "downloading" || install.phase === "installing";

function setInstall(phase, progress = 0) {
  const changedPhase = phase !== install.phase;
  install = { phase, progress };
  // The menu only changes with the phase. Progress only goes to the window.
  if (changedPhase) refreshTray();
  else if (win) win.webContents.send("settings:changed", getSettings());
}

// Downloads the new version, puts it in place and restarts into it.
async function installUpdate() {
  if (!update || updating()) return;
  if (!canSelfUpdate()) return downloadUpdate();
  const release = update;
  let work = null;
  try {
    setInstall("downloading");
    work = await fs.promises.mkdtemp(path.join(app.getPath("temp"), "keepsy-update-"));
    const file = path.join(work, isMac ? "Keepsy-mac.dmg" : "Keepsy-Setup.exe");
    await installer.download(release, file, {
      fetch: (url, options) => net.fetch(url, options),
      onProgress: (percent) => {
        if (percent !== install.progress) setInstall("downloading", percent);
      },
    });
    setInstall("installing", 100);
    if (isMac) {
      await installer.installMac(file, { version: release.version, execPath: process.execPath, work });
      await fs.promises.rm(work, { recursive: true, force: true });
      app.relaunch();
    } else {
      // The installer keeps running from the temporary folder, so it stays.
      await installer.installWindows(file);
    }
    app.quit();
  } catch (err) {
    console.error("Update failed:", err);
    if (work) await fs.promises.rm(work, { recursive: true, force: true }).catch(() => {});
    setInstall("failed");
  }
}

// Everything the settings view shows.
function getSettings() {
  return {
    version: app.getVersion(),
    latest: update ? update.version : null,
    lastCheck,
    canInstall: canSelfUpdate(),
    install,
    theme: nativeTheme.themeSource,
    openAtLogin: app.getLoginItemSettings().openAtLogin,
    paused,
    confirmDelete,
    hotkey: hotkeyLabel(),
  };
}

function setSetting(key, value) {
  if (key === "theme" && THEMES.some(([theme]) => theme === value)) return setTheme(value);
  if (key === "openAtLogin") app.setLoginItemSettings({ openAtLogin: value === true });
  if (key === "paused") paused = value === true;
  if (key === "confirmDelete") {
    confirmDelete = value === true;
    saveSettings({ confirmDelete });
  }
  refreshTray();
}

function showClipsFile() {
  store.flush(); // writes the file first, so it exists and is current
  shell.showItemInFolder(store.file);
}

function openSettings() {
  showWindow();
  win.webContents.send("settings:open");
}

function updateMenuItem() {
  if (updating()) return { label: "Updating Keepsy…", enabled: false };
  if (!canSelfUpdate()) return { label: `Download update (${update.version})`, click: downloadUpdate };
  // Opens Settings too, so you can watch the progress.
  return {
    label: `Update to ${update.version} and restart`,
    click: () => { openSettings(); installUpdate(); },
  };
}

function buildTrayMenu() {
  const login = app.getLoginItemSettings().openAtLogin;
  const updateItems = update ? [updateMenuItem(), { type: "separator" }] : [];
  return Menu.buildFromTemplate([
    ...updateItems,
    { label: `Open Keepsy    ${hotkeyLabel()}`, click: showWindow },
    { label: "Settings…", click: openSettings },
    { type: "separator" },
    {
      label: "Pause saving",
      type: "checkbox",
      checked: paused,
      click: (item) => setSetting("paused", item.checked),
    },
    {
      label: "Open at login",
      type: "checkbox",
      checked: login,
      click: (item) => setSetting("openAtLogin", item.checked),
    },
    {
      label: "Appearance",
      submenu: THEMES.map(([value, label]) => ({
        label,
        type: "radio",
        checked: nativeTheme.themeSource === value,
        click: () => setTheme(value),
      })),
    },
    { label: "Show clips.json", click: showClipsFile },
    { type: "separator" },
    { label: "Clear history (keeps pinned)", click: () => { store.clearUnpinned(); broadcast(); } },
    { type: "separator" },
    { label: "Quit Keepsy", role: "quit" },
  ]);
}

function refreshTray() {
  tray.setContextMenu(buildTrayMenu());
  tray.setToolTip(paused ? "Keepsy (paused)" : "Keepsy");
  // Keeps an open settings view in step with changes made from the menu.
  if (win) win.webContents.send("settings:changed", getSettings());
}

function createTray() {
  const iconPath = isMac
    ? path.join(__dirname, "..", "assets", "trayTemplate.png")
    : path.join(__dirname, "..", "assets", "tray-win.png");
  const icon = nativeImage.createFromPath(iconPath);
  if (isMac) icon.setTemplateImage(true);
  tray = new Tray(icon);
  refreshTray();
  if (!isMac) tray.on("click", toggleWindow);
}

ipcMain.handle("clips:list", () => store.list());
// The window says "Copied" before asking to close, so this leaves it open.
ipcMain.handle("clips:copy", async (_e, id) => {
  const c = store.touch(id);
  if (!c) return false;
  lastText = c.text; // don't re-add our own write
  await clipboard.writeText(c.text);
  broadcast();
  return true;
});
ipcMain.handle("clips:pin", (_e, id) => { store.togglePin(id); broadcast(); });
ipcMain.handle("clips:delete", (_e, id) => { store.remove(id); broadcast(); });
ipcMain.handle("app:hide", () => hideWindow());
ipcMain.handle("app:toggle-theme", () => setTheme(nativeTheme.shouldUseDarkColors ? "light" : "dark"));
ipcMain.handle("app:show-file", () => showClipsFile());
ipcMain.handle("settings:get", () => getSettings());
ipcMain.handle("settings:set", (_e, key, value) => { setSetting(key, value); return getSettings(); });
ipcMain.handle("update:check", () => checkForUpdate());
ipcMain.handle("update:download", () => downloadUpdate());
ipcMain.handle("update:install", () => { installUpdate(); });
ipcMain.handle("clips:clear", () => { store.clearUnpinned(); broadcast(); });
ipcMain.handle("app:open-link", (_e, url) => {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url);
});
ipcMain.handle("app:meta", () => ({
  platform: process.platform,
  hotkey: hotkeyLabel(),
  paused,
  file: store.file,
}));

app.whenReady().then(async () => {
  // Replaces Electron's default menu, which includes developer items.
  if (isMac) {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" },
    ]));
  }
  store = new Store(app.getPath("userData"));
  lastText = (await clipboard.readText()) || "";
  nativeTheme.themeSource = loadTheme();
  confirmDelete = loadSettings().confirmDelete !== false; // on unless turned off
  createWindow();
  nativeTheme.on("updated", () => {
    win.setBackgroundColor(windowColor());
    if (!isMac) win.setTitleBarOverlay(titleBarOverlay());
  });
  createTray();
  registerHotkey();
  refreshTray();
  pollClipboard();
  if (isMac && app.isPackaged) {
    installer.cleanUp(process.execPath).catch((err) => console.error("Cleanup failed:", err));
  }
  checkForUpdate();
  setInterval(checkForUpdate, UPDATE_CHECK_MS);

  // Show the window on launch, but stay out of the way when starting at login.
  if (!app.getLoginItemSettings().wasOpenedAtLogin) {
    win.webContents.once("did-finish-load", () => showWindow());
  }
});

app.on("window-all-closed", (e) => e.preventDefault());
app.on("before-quit", () => { quitting = true; });
app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  if (store) store.flush();
});
