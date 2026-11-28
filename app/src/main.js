const {
  app, BrowserWindow, Tray, Menu, clipboard, globalShortcut,
  ipcMain, screen, shell, nativeImage, nativeTheme, net,
} = require("electron");
const fs = require("fs");
const path = require("path");
const { Store } = require("./store");
const { findUpdate } = require("./update");

const isMac = process.platform === "darwin";
const HOTKEYS = ["CommandOrControl+Shift+V", "Alt+Shift+V"];
const POLL_MS = 500;
const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;
const THEMES = [["system", "Match system"], ["light", "Light"], ["dark", "Dark"]];
// Windows has no transparency here, so the window needs a matching solid colour.
const windowColor = () => (nativeTheme.shouldUseDarkColors ? "#1B2A2F" : "#F4F8F6");

let win = null;
let tray = null;
let store = null;
let lastText = "";
let paused = false;
let activeHotkey = null;
let update = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => showWindow());
// macOS doesn't start a second instance when you open a running app from
// Applications or Spotlight. It sends "activate" instead.
app.on("activate", () => showWindow());

const settingsFile = () => path.join(app.getPath("userData"), "settings.json");

function loadTheme() {
  try {
    const { theme } = JSON.parse(fs.readFileSync(settingsFile(), "utf8"));
    if (THEMES.some(([value]) => value === theme)) return theme;
  } catch {}
  return "system";
}

// Setting themeSource updates prefers-color-scheme in the window's CSS.
function setTheme(theme) {
  nativeTheme.themeSource = theme;
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify({ theme }));
  } catch (err) {
    console.error("Could not save theme:", err);
  }
  refreshTray();
}

function createWindow() {
  win = new BrowserWindow({
    width: 440,
    height: 580,
    show: false,
    frame: false,
    resizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    transparent: isMac,
    backgroundColor: isMac ? "#00000000" : windowColor(),
    vibrancy: isMac ? "under-window" : undefined,
    visualEffectState: "active",
    roundedCorners: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, "renderer", "index.html"));
  win.on("blur", () => {
    if (!win.webContents.isDevToolsOpened()) win.hide();
  });
}

function showWindow() {
  if (!win) return;
  // Open on the display the cursor is on, a little above centre.
  const point = screen.getCursorScreenPoint();
  const { workArea } = screen.getDisplayNearestPoint(point);
  const [w, h] = win.getSize();
  win.setPosition(
    Math.round(workArea.x + (workArea.width - w) / 2),
    Math.round(workArea.y + workArea.height * 0.22)
  );
  win.show();
  win.focus();
  win.webContents.send("window:shown");
}

function toggleWindow() {
  if (win.isVisible()) win.hide();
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
async function checkForUpdate() {
  try {
    update = await findUpdate({
      current: app.getVersion(),
      platform: process.platform,
      fetch: (url, options) => net.fetch(url, options),
    });
    refreshTray();
  } catch (err) {
    console.error("Update check failed:", err);
  }
}

function buildTrayMenu() {
  const login = app.getLoginItemSettings().openAtLogin;
  const updateItems = update
    ? [
        { label: `Download update (${update.version})`, click: () => shell.openExternal(update.url) },
        { type: "separator" },
      ]
    : [];
  return Menu.buildFromTemplate([
    ...updateItems,
    { label: `Open Keepsy    ${hotkeyLabel()}`, click: showWindow },
    { type: "separator" },
    {
      label: "Pause saving",
      type: "checkbox",
      checked: paused,
      click: (item) => { paused = item.checked; refreshTray(); },
    },
    {
      label: "Open at login",
      type: "checkbox",
      checked: login,
      click: (item) => { app.setLoginItemSettings({ openAtLogin: item.checked }); },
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
    { label: "Show clips.json", click: () => { store.flush(); shell.showItemInFolder(store.file); } },
    { type: "separator" },
    { label: "Clear history (keeps pinned)", click: () => { store.clearUnpinned(); broadcast(); } },
    { type: "separator" },
    { label: "Quit Keepsy", role: "quit" },
  ]);
}

function refreshTray() {
  tray.setContextMenu(buildTrayMenu());
  tray.setToolTip(paused ? "Keepsy (paused)" : "Keepsy");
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
ipcMain.handle("clips:copy", async (_e, id) => {
  const c = store.touch(id);
  if (c) {
    lastText = c.text; // don't re-add our own write
    await clipboard.writeText(c.text);
    broadcast();
  }
  win.hide();
  return true;
});
ipcMain.handle("clips:pin", (_e, id) => { store.togglePin(id); broadcast(); });
ipcMain.handle("clips:delete", (_e, id) => { store.remove(id); broadcast(); });
ipcMain.handle("app:hide", () => win.hide());
ipcMain.handle("app:toggle-theme", () => setTheme(nativeTheme.shouldUseDarkColors ? "light" : "dark"));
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
  if (isMac) app.dock.hide();
  store = new Store(app.getPath("userData"));
  lastText = (await clipboard.readText()) || "";
  nativeTheme.themeSource = loadTheme();
  createWindow();
  if (!isMac) nativeTheme.on("updated", () => win.setBackgroundColor(windowColor()));
  createTray();
  registerHotkey();
  refreshTray();
  pollClipboard();
  checkForUpdate();
  setInterval(checkForUpdate, UPDATE_CHECK_MS);

  // First launch: show the window so people know it's running.
  if (store.clips.length === 0) {
    win.webContents.once("did-finish-load", () => showWindow());
  }
});

app.on("window-all-closed", (e) => e.preventDefault());
app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  if (store) store.flush();
});
