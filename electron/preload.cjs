const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("shekhDesktop", Object.freeze({
  getDatabaseStatus: () => ipcRenderer.invoke("database:status"),
  createDatabaseBackup: () => ipcRenderer.invoke("database:backup")
}));
