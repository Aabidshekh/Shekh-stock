const { contextBridge, ipcRenderer } = require("electron");

const storage = Object.freeze({
  getItem: key => ipcRenderer.sendSync("storage:get", String(key)),
  setItem: (key, value) => {
    const result = ipcRenderer.sendSync("storage:set", String(key), String(value));
    if (!result?.ok) throw new Error(result?.error || "Could not save application data.");
  },
  removeItem: key => ipcRenderer.sendSync("storage:remove", String(key)),
  clear: () => ipcRenderer.sendSync("storage:clear"),
  key: index => {
    const keys = ipcRenderer.sendSync("storage:keys");
    return Number.isInteger(index) && index >= 0 ? (keys[index] ?? null) : null;
  },
  getLength: () => ipcRenderer.sendSync("storage:keys").length
});

contextBridge.exposeInMainWorld("shekhDesktop", Object.freeze({
  storage,
  getStatus: () => ipcRenderer.invoke("app:status"),
  setupOwner: input => ipcRenderer.invoke("auth:setup-owner", input),
  login: input => ipcRenderer.invoke("auth:login", input),
  logout: token => ipcRenderer.invoke("auth:logout", token),
  changePassword: input => ipcRenderer.invoke("auth:change-password", input),
  createStaff: input => ipcRenderer.invoke("auth:create-staff", input),
  listUsers: token => ipcRenderer.invoke("auth:list-users", token),
  deactivateStaff: input => ipcRenderer.invoke("auth:deactivate-staff", input),
  resetStaffPassword: input => ipcRenderer.invoke("auth:reset-staff-password", input),
  assignStaffToShop: input => ipcRenderer.invoke("auth:assign-staff-shop", input),
  createStockOut: input => ipcRenderer.invoke("stock-out:create", input),
  createStockAdjustment: input => ipcRenderer.invoke("stock-adjustment:create", input),
  getAvailableBatches: input => ipcRenderer.invoke("inventory:batches", input),
  getTransferDetails: input => ipcRenderer.invoke("transfer:details", input),
  adjustStock: input => ipcRenderer.invoke("inventory:adjust", input),
  createTransfer: input => ipcRenderer.invoke("transfer:create", input),
  approveTransfer: input => ipcRenderer.invoke("transfer:approve", input),
  rejectTransfer: input => ipcRenderer.invoke("transfer:reject", input),
  dispatchTransfer: input => ipcRenderer.invoke("transfer:dispatch", input),
  receiveTransfer: input => ipcRenderer.invoke("transfer:receive", input),
  createLocation: input => ipcRenderer.invoke("location:create", input),
  updateLocationGstin: input => ipcRenderer.invoke("location:update-gstin", input),
  getLocations: input => ipcRenderer.invoke("locations:list", input),
  createProduct: input => ipcRenderer.invoke("product:create", input),
  createProductWithOpeningStock: input => ipcRenderer.invoke("product:create-with-opening-stock", input),
  getProducts: input => ipcRenderer.invoke("products:list", input),
  getAvailableDevices: input => ipcRenderer.invoke("devices:available", input),
  createPurchase: input => ipcRenderer.invoke("purchase:create", input),
  createSale: input => ipcRenderer.invoke("sale:create", input),
  createReturn: input => ipcRenderer.invoke("return:create", input),
  createDamage: input => ipcRenderer.invoke("damage:create", input),
  createReplacement: input => ipcRenderer.invoke("replacement:create", input),
  getNotifications: input => ipcRenderer.invoke("notifications:list", input),
  markNotificationRead: input => ipcRenderer.invoke("notifications:read", input),
  markAllNotificationsRead: input => ipcRenderer.invoke("notifications:read-all", input),
  getSalesHistory: input => ipcRenderer.invoke("sales:history", input),
  getSaleDetails: input => ipcRenderer.invoke("sales:details", input),
  getPurchaseHistory: input => ipcRenderer.invoke("purchase:history", input),
  getPurchaseDetails: input => ipcRenderer.invoke("purchase:details", input),
  getSupplierAccountSummary: input => ipcRenderer.invoke("suppliers:account-summary", input),
  getOperationalHistory: input => ipcRenderer.invoke("operations:history", input),
  createPurchaseReturn: input => ipcRenderer.invoke("purchase-return:create", input),
  recordSupplierPayment: input => ipcRenderer.invoke("supplier-payment:create", input),
  getInventoryOverview: input => ipcRenderer.invoke("inventory:overview", input),
  getDashboardSummary: input => ipcRenderer.invoke("dashboard:summary", input),
  previewLegacyMigration: token => ipcRenderer.invoke("migration:preview-legacy", token),
  commitLegacyCatalog: token => ipcRenderer.invoke("migration:commit-catalog", token),
  commitLegacyStock: token => ipcRenderer.invoke("migration:commit-stock", token),
  commitLegacyTransactions: token => ipcRenderer.invoke("migration:commit-transactions", token),
  previewExternalImport: token => ipcRenderer.invoke("import:preview-external", token),
  mapExternalImport: input => ipcRenderer.invoke("import:map-external", input),
  commitExternalImport: input => ipcRenderer.invoke("import:commit-external", input),
  validateJsonBackup: () => ipcRenderer.invoke("import:validate-json"),
  commitJsonImport: token => ipcRenderer.invoke("import:commit-json", token),
  createDatabaseBackup: token => ipcRenderer.invoke("database:backup", token),
  getAutomaticBackupStatus: token => ipcRenderer.invoke("database:get-backup-status", token),
  configureAutomaticBackups: input => ipcRenderer.invoke("database:configure-backups", input),
  restoreDatabase: token => ipcRenderer.invoke("database:restore", token)
}));
