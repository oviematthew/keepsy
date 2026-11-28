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
  onUpdate: (fn) => ipcRenderer.on("clips:updated", (_e, clips) => fn(clips)),
  onShown: (fn) => ipcRenderer.on("window:shown", () => fn()),
});
