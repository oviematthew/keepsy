const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("keepsy", {
  list: () => ipcRenderer.invoke("clips:list"),
  copy: (id) => ipcRenderer.invoke("clips:copy", id),
  pin: (id) => ipcRenderer.invoke("clips:pin", id),
  remove: (id) => ipcRenderer.invoke("clips:delete", id),
  hide: () => ipcRenderer.invoke("app:hide"),
  toggleTheme: () => ipcRenderer.invoke("app:toggle-theme"),
  showFile: () => ipcRenderer.invoke("app:show-file"),
  openLink: (url) => ipcRenderer.invoke("app:open-link", url),
  meta: () => ipcRenderer.invoke("app:meta"),
  settings: () => ipcRenderer.invoke("settings:get"),
  setSetting: (key, value) => ipcRenderer.invoke("settings:set", key, value),
  checkUpdate: () => ipcRenderer.invoke("update:check"),
  downloadUpdate: () => ipcRenderer.invoke("update:download"),
  installUpdate: () => ipcRenderer.invoke("update:install"),
  clearHistory: () => ipcRenderer.invoke("clips:clear"),
  onSettings: (fn) => ipcRenderer.on("settings:changed", (_e, s) => fn(s)),
  onOpenSettings: (fn) => ipcRenderer.on("settings:open", () => fn()),
  onUpdate: (fn) => ipcRenderer.on("clips:updated", (_e, clips) => fn(clips)),
  onShown: (fn) => ipcRenderer.on("window:shown", () => fn()),
});
