const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("shekhDesktop", Object.freeze({
  getStatus: () => ipcRenderer.invoke("app:status"),
  setupOwner: (input) => ipcRenderer.invoke("auth:setup-owner", input),
  login: (input) => ipcRenderer.invoke("auth:login", input),
  logout: (token) => ipcRenderer.invoke("auth:logout", token),
  changePassword: (input) => ipcRenderer.invoke("auth:change-password", input),
  createStaff: (input) => ipcRenderer.invoke("auth:create-staff", input),
  adjustStock: (input) => ipcRenderer.invoke("inventory:adjust", input),
  createTransfer: (input) => ipcRenderer.invoke("transfer:create", input),
  dispatchTransfer: (input) => ipcRenderer.invoke("transfer:dispatch", input),
  receiveTransfer: (input) => ipcRenderer.invoke("transfer:receive", input),
  validateJsonBackup: () => ipcRenderer.invoke("import:validate-json"),
  createDatabaseBackup: () => ipcRenderer.invoke("database:backup")
}));
