const { app, BrowserWindow, dialog, ipcMain, safeStorage } = require("electron");
const { acquireSingleInstanceLock } = require("./security/single-instance.cjs");
const { createCommandDispatcher, createElectronCommandAdapter } = require("./host/command-dispatcher.cjs");
const { createLanCommandAdapter, LAN_CLIENT_COMMANDS } = require("./host/lan-command-policy.cjs");
const { createShopClientBootstrap } = require("./host/shop-client-bootstrap.cjs");
const { createShopClientAuthorizer } = require("./host/shop-client-authorizer.cjs");
const { createLanHttpsServer, listPrivateIpv4Addresses, DEFAULT_PORT } = require("./host/lan-https-server.cjs");
const { createLanTlsIdentityStore } = require("./security/lan-tls-identity.cjs");
const { createLicenceActivationRequestStore } = require("./security/licence-activation-store.cjs");
const { createActivationRequestExportService } = require("./security/licence-request-export.cjs");
const { createLanRequestReplayGuard } = require("./security/lan-request-replay.cjs");
const path = require("node:path");
const crypto = require("node:crypto");
const { createReadStream } = require("node:fs");
const { pathToFileURL } = require("node:url");
const { openEncryptedDatabase, SCHEMA_VERSION } = require("./database/database.cjs");
const { prepareEncryptedDatabase, ensureRecoveryCode, verifyMigrationReceipt } = require("./security/encrypted-startup.cjs");
const { verifyEncryptedDatabase } = require("./security/encrypted-sqlite.cjs");
const { createAuthService } = require("./security/auth.cjs");
const { createDevicePairingService } = require("./security/device-pairing.cjs");
const { createInventoryService } = require("./inventory/service.cjs");
const { createCommerceService } = require("./commerce/service.cjs");
const { registerInventoryTransactionHandlers } = require("./ipc/inventory-transactions.cjs");
const { createSupplierLedgerService } = require("./commerce/supplier-ledger.cjs");
const { createCustomerAccountsService } = require("./commerce/customer-accounts.cjs");
const { createOwnerNotificationService } = require("./notifications/service.cjs");
const { createAutomaticBackupService, quarantineLegacyPlaintextBackups } = require("./backup/automatic.cjs");
const { restoreDatabaseFromBackup } = require("./backup/restore.cjs");
const { validateLegacyBackup } = require("./import/validate-backup.cjs");
const { parseDelimitedText } = require("./import/external-import.cjs");
const { parseXlsxWorkbook, parseXlsxSheet } = require("./import/external-import-xlsx.cjs");
const { PROFILES } = require("./import/import-profiles.cjs");
const { createExternalImportService } = require("./import/external-import-service.cjs");
const { archiveLegacyData } = require("./import/archive-legacy.cjs");
const { previewLegacyMigration } = require("./import/preview-legacy-migration.cjs");
const { planLegacyCatalog, migrateLegacyCatalog, reconcileLegacyCatalog } = require("./import/migrate-legacy-catalog.cjs");
const { planLegacyStock } = require("./import/plan-legacy-stock.cjs");
const { planLegacyStockImport, migrateLegacyStock, reconcileLegacyStock } = require("./import/migrate-legacy-stock.cjs");
const { planLegacyTransactionImport, migrateLegacyTransactions, reconcileLegacyTransactions } = require("./import/migrate-legacy-transactions.cjs");
const { planLegacyTransactions } = require("./import/plan-legacy-transactions.cjs");
const fs = require("node:fs/promises");
const fsSync = require("node:fs");

app.setName("Shekh Stock");
app.setAppUserModelId("com.shekhstock.desktop");

let mainWindow = null;
const hasSingleInstanceLock = acquireSingleInstanceLock({ app, getMainWindow:() => mainWindow });

let database;
let databaseKey = null;
let databaseMigrationReceipt = null;
let legacyPlaintextPath = null;
let preMigrationBackupPath = null;
let auth;
let devicePairing;
let inventory;
let commerce;
let supplierLedger;
let customerAccounts;
let ownerNotifications;
let externalImport;
let pendingImport = null;
let pendingExternalImport = null;
let automaticBackupTimer = null;
let automaticBackups = null;
let lanServer = null;
let shopClientMode = false;
let lanClient = null;
let shopClientBootstrap = null;
let clientUiStorage = {};
let clientUiStoragePath = null;
let handlersRegistered = false;
let clientPairingHandlerRegistered = false;
let isFinalQuit = false;

function verifyDatabaseBackup(filePath) {
  return Buffer.isBuffer(databaseKey) && databaseKey.length === 32
    ? verifyEncryptedDatabase(filePath, databaseKey)
    : false;
}

async function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

async function assertNoDatabaseSidecars(databasePath) {
  for (const suffix of ["-journal","-wal","-shm"]) {
    try {
      await fs.lstat(databasePath + suffix);
      throw new Error("The legacy database still has a SQLite " + suffix.slice(1) + " sidecar. It was not removed.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

function persistClientUiStorage() {
  if (!clientUiStoragePath) return;
  const temporary = clientUiStoragePath + ".tmp";
  try {
    fsSync.writeFileSync(temporary,JSON.stringify(clientUiStorage),"utf8");
    fsSync.renameSync(temporary,clientUiStoragePath);
  } catch (error) {
    try { fsSync.rmSync(temporary,{force:true}); } catch {}
    throw error;
  }
}

function loadClientUiStorage(userDataPath) {
  clientUiStoragePath = path.join(userDataPath,"shop-client-ui-state.json");
  try {
    const parsed = JSON.parse(fsSync.readFileSync(clientUiStoragePath,"utf8"));
    clientUiStorage = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { clientUiStorage = {}; }
}

function registerHandlers() {
  // The legacy renderer only needs these three browser-storage keys. Never let
  // renderer code enumerate or erase unrelated application/database records.
  const legacyStorageKeys = new Set([
    "shekh-stock-v3",
    "shekh-stock-active-location",
    "shekh-stock-auto-title-case"
  ]);
  const trustedAppUrl = pathToFileURL(path.join(__dirname, "..", "index.html")).href;
  const clientSetupUrl = pathToFileURL(path.join(__dirname, "..", "client-setup.html")).href;
  const isTrustedAppFrame = event =>
    event.senderFrame === event.sender.mainFrame &&
    (event.senderFrame?.url === trustedAppUrl || event.senderFrame?.url === clientSetupUrl);
  const readStorageKey = key => {
    const safeKey = String(key);
    if (!legacyStorageKeys.has(safeKey)) throw new Error("Storage key is not permitted.");
    return safeKey;
  };

  // Every privileged IPC endpoint is restricted to the trusted local app frame.
  // This remains enforced in the main process even if renderer navigation or
  // an unexpected child frame is introduced in a future UI change.
  const hostCommands = createCommandDispatcher();
  const electronCommands = createElectronCommandAdapter({
    ipcMain,
    isTrustedAppFrame,
    dispatcher: hostCommands
  });
  const handleTrusted = (channel, handler) => {
    if (!shopClientMode) return electronCommands.handle(channel,handler);
    ipcMain.handle(channel,async(event,...args)=>{
      if(!isTrustedAppFrame(event))throw new Error("Untrusted application frame.");
      if(channel==="app:status")return {databaseReady:true,schemaVersion:SCHEMA_VERSION,ownerSetupRequired:false,shopClientMode:true};
      if(!LAN_CLIENT_COMMANDS.has(channel))throw new Error("This operation is available only on the central host PC.");
      if(!lanClient)throw new Error("This shop PC is not paired with a central host.");
      let input=args[0]??{};
      if(channel==="auth:logout"&&typeof input==="string")input={token:input};
      const request=await shopClientBootstrap.createRequest(channel,input);
      try{
        const result=await lanClient.dispatch(request);
        await shopClientBootstrap.completeRequest(request.requestId).catch(error=>console.error("Could not clear completed shop request receipt:",error));
        return result;
      }catch(error){
        if(error?.code==="LAN_COMMAND_REJECTED"){
          await shopClientBootstrap.completeRequest(request.requestId).catch(()=>{});
        }
        throw error;
      }
    });
  };

  let lanTlsIdentityStore=null;
  let lanReplayGuard=null;
  let lanAdapter=null;
  let activationRequestExportService=null;
  if(!shopClientMode){
    const activationRequestStore=createLicenceActivationRequestStore({
      safeStorage,
      identityFilePath:path.join(app.getPath("userData"),"security","licence-installation-identity.json")
    });
    activationRequestExportService=createActivationRequestExportService({
      auth,
      requestStore:activationRequestStore,
      dialog,
      documentsPath:app.getPath("documents")
    });
    lanTlsIdentityStore=createLanTlsIdentityStore({
      safeStorage,
      filePath:path.join(app.getPath("userData"),"security","lan-tls-identity.json")
    });
    lanReplayGuard=createLanRequestReplayGuard(database.db);
    lanAdapter=createLanCommandAdapter({
      dispatcher:hostCommands,
      authenticateDevice:credential=>devicePairing.authenticateDevice(credential),
      authorizeCommand:createShopClientAuthorizer({auth}),
      replayGuard:lanReplayGuard
    });
  }

  ipcMain.on("storage:get", (event, key) => {
    if (!isTrustedAppFrame(event)) { event.returnValue = null; return; }
    try {
      const safeKey = readStorageKey(key);
      event.returnValue = shopClientMode
        ? (clientUiStorage[safeKey] ?? null)
        : (database.db.prepare("SELECT value FROM app_kv WHERE key = ?").get(safeKey)?.value ?? null);
    } catch { event.returnValue = null; }
  });
  ipcMain.on("storage:set", (event, key, value) => {
    if (!isTrustedAppFrame(event)) { event.returnValue = { ok: false, error: "Untrusted application frame." }; return; }
    let safeKey;
    try { safeKey = readStorageKey(key); } catch (error) {
      event.returnValue = { ok: false, error: error.message };
      return;
    }
    const safeValue = String(value);
    if (safeValue.length > 25 * 1024 * 1024) {
      event.returnValue = { ok: false, error: "Application data exceeds the 25 MB safety limit." };
      return;
    }
    if (shopClientMode) {
      clientUiStorage[safeKey] = safeValue;
      try { persistClientUiStorage(); event.returnValue = { ok:true }; }
      catch (error) { event.returnValue = { ok:false, error:error.message }; }
    } else {
      database.db.prepare(`INSERT INTO app_kv(key,value,updated_at) VALUES (?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP`).run(safeKey,safeValue);
      event.returnValue = { ok:true };
    }
  });
  ipcMain.on("storage:remove", (event, key) => {
    if (!isTrustedAppFrame(event)) { event.returnValue = { ok: false }; return; }
    try {
      const safeKey = readStorageKey(key);
      if (shopClientMode) { delete clientUiStorage[safeKey]; persistClientUiStorage(); }
      else database.db.prepare("DELETE FROM app_kv WHERE key = ?").run(safeKey);
      event.returnValue = { ok:true };
    } catch { event.returnValue = { ok:false }; }
  });
  ipcMain.on("storage:clear", event => {
    if (!isTrustedAppFrame(event)) { event.returnValue = { ok: false }; return; }
    if (shopClientMode) {
      clientUiStorage = {};
      try { persistClientUiStorage(); event.returnValue = { ok:true }; }
      catch { event.returnValue = { ok:false }; }
    } else {
      const placeholders = [...legacyStorageKeys].map(() => "?").join(",");
      database.db.prepare(`DELETE FROM app_kv WHERE key IN (${placeholders})`).run(...legacyStorageKeys);
      event.returnValue = { ok:true };
    }
  });
  ipcMain.on("storage:keys", event => {
    if (!isTrustedAppFrame(event)) { event.returnValue = []; return; }
    event.returnValue = shopClientMode
      ? Object.keys(clientUiStorage).filter(key=>legacyStorageKeys.has(key)).sort()
      : database.db.prepare(
        `SELECT key FROM app_kv WHERE key IN (${[...legacyStorageKeys].map(() => "?").join(",")}) ORDER BY key`
      ).all(...legacyStorageKeys).map(row => row.key);
  });

  handleTrusted("app:status", () => ({
    databaseReady: Boolean(database),
    schemaVersion: database?.schemaVersion ?? null,
    ownerSetupRequired: database.db.prepare("SELECT COUNT(*) AS n FROM users").get().n === 0
  }));

  handleTrusted("licence:activation:request:export", (_event, token) => {
    if(!activationRequestExportService)throw new Error("Activation requests can be exported only from the central host PC.");
    return activationRequestExportService.exportRequest(token);
  });
  handleTrusted("auth:setup-owner", async (_event, input) => auth.setupFirstOwner(input));
  handleTrusted("auth:login", async (_event, input) => auth.login(input));
  handleTrusted("auth:logout", (_event, token) => { auth.logout(token); return { success: true }; });
  handleTrusted("auth:change-password", async (_event, input) => auth.changePassword(input.token,input.currentPassword,input.newPassword));
  handleTrusted("auth:create-staff", async (_event, input) => auth.createStaff(input.token,input.staff));
  handleTrusted("auth:list-users", (_event, token) => auth.listUsers(token));
  handleTrusted("auth:deactivate-staff", (_event, input) => auth.deactivateStaff(input.token,input.staffId));
  handleTrusted("auth:reset-staff-password", async (_event, input) => auth.resetStaffPassword(input.token,input.staffId,input.newPassword));
  handleTrusted("auth:assign-staff-shop", (_event, input) => auth.assignStaffToShop(input.token,input.staffId,input.locationId));
  handleTrusted("devices:pairing:create", (_event, input) => devicePairing.createPairingCode(input.token,input.locationId));
  handleTrusted("devices:pairing:list", (_event, token) => devicePairing.listDevices(token));
  handleTrusted("devices:pairing:revoke", (_event, input) => devicePairing.revokeDevice(input.token,input.deviceId));

  handleTrusted("network:lan:status", (_event, token) => {
    auth.requireOwner(token);
    const address = lanServer?.address || null;
    return {
      running:Boolean(lanServer?.server?.listening),
      host:address?.host || null,
      port:address?.port || null,
      fingerprint:address?.fingerprint || null,
      availableAddresses:listPrivateIpv4Addresses()
    };
  });

  handleTrusted("network:lan:start", async (_event, input) => {
    auth.requireOwner(input?.token);
    if (lanServer?.server?.listening) {
      throw new Error("The shop LAN server is already running.");
    }
    const host = input?.host;
    if (!listPrivateIpv4Addresses().includes(host)) {
      throw new Error("Choose an active private IPv4 address from this PC.");
    }
    const identity = await lanTlsIdentityStore.getOrCreate();
    const server = createLanHttpsServer({
      key:identity.privateKeyPem,
      cert:identity.certificatePem,
      adapter:lanAdapter,
      redeemPairingCode:input=>devicePairing.redeemPairingCode(input),
      host,
      port:DEFAULT_PORT
    });
    try {
      const address = await server.start();
      lanServer = { server, address };
      return { running:true, ...address, url:"https://"+address.host+":"+address.port };
    } catch (error) {
      await server.close().catch(()=>{});
      throw error;
    }
  });

  handleTrusted("network:lan:stop", async (_event, token) => {
    auth.requireOwner(token);
    if (lanServer) {
      await lanServer.server.close();
      lanServer = null;
    }
    return { running:false };
  });

  handleTrusted("security:recovery:regenerate", async (_event, token) => {
    auth.requireOwner(token);
    if (!Buffer.isBuffer(databaseKey) || databaseKey.length !== 32) {
      throw new Error("The encrypted database key is not available.");
    }
    const userDataPath = app.getPath("userData");
    await ensureRecoveryCode({
      key:databaseKey,
      recoveryRecordPath:path.join(userDataPath,"security","database-key-recovery.json"),
      confirmationPath:path.join(userDataPath,"security","recovery-code-confirmed.json"),
      dialog,
      force:true
    });
    return { success:true };
  });

  handleTrusted("security:database:status", async (_event, token) => {
    auth.requireOwner(token);
    const userDataPath = app.getPath("userData");
    const legacyPath = legacyPlaintextPath || path.join(userDataPath,"shekh-stock.sqlite");
    let legacyExists = false;
    try {
      const stat = await fs.lstat(legacyPath);
      legacyExists = stat.isFile() && !stat.isSymbolicLink();
    } catch (error) { if (error.code !== "ENOENT") throw error; }
    const receipt = databaseMigrationReceipt;
    const receiptMatches = Boolean(receipt && verifyMigrationReceipt(receipt,databaseKey) &&
      receipt.version === 1 &&
      receipt.legacyDatabasePath === legacyPath &&
      receipt.encryptedDatabasePath === database?.databasePath &&
      typeof receipt.sourceSha256 === "string" &&
      typeof receipt.preMigrationBackupPath === "string" &&
      typeof receipt.preMigrationBackupSha256 === "string" &&
      /^[a-f0-9]{64}$/i.test(receipt.preMigrationBackupSha256));
    let backupExists = false;
    if (receiptMatches) {
      try { backupExists = (await fs.stat(receipt.preMigrationBackupPath)).isFile(); }
      catch (error) { if (error.code !== "ENOENT") throw error; }
    }
    return {
      encryptedDatabaseOpen:database?.encrypted === true && database.db.open === true &&
        Buffer.isBuffer(databaseKey) && databaseKey.length === 32,
      legacyPlaintextExists:legacyExists,
      // Keep status checks cheap for multi-GB databases. The deletion handler
      // re-hashes and fully verifies the backup immediately before deletion.
      legacyPlaintextRemovalAvailable:legacyExists && receiptMatches && backupExists
    };
  });

  handleTrusted("security:legacy-database:remove", async (_event, token) => {
    auth.requireOwner(token);
    if (!Buffer.isBuffer(databaseKey) || databaseKey.length !== 32 || database?.encrypted !== true) {
      throw new Error("The encrypted database is not ready; the plaintext copy was not removed.");
    }
    const userDataPath = app.getPath("userData");
    const legacyPath = legacyPlaintextPath || path.join(userDataPath,"shekh-stock.sqlite");
    const receipt = databaseMigrationReceipt;
    if (!receipt || !verifyMigrationReceipt(receipt,databaseKey) || receipt.version !== 1 ||
        receipt.legacyDatabasePath !== legacyPath ||
        receipt.encryptedDatabasePath !== database.databasePath ||
        typeof receipt.sourceSha256 !== "string" ||
        !/^[a-f0-9]{64}$/i.test(receipt.sourceSha256) ||
        typeof receipt.preMigrationBackupPath !== "string" ||
        typeof receipt.preMigrationBackupSha256 !== "string" ||
        !/^[a-f0-9]{64}$/i.test(receipt.preMigrationBackupSha256)) {
      throw new Error("A verified migration receipt is missing. The plaintext database was not removed.");
    }
    if (verifyEncryptedDatabase(database.databasePath,databaseKey) !== true ||
        verifyEncryptedDatabase(receipt.preMigrationBackupPath,databaseKey) !== true ||
        await sha256File(receipt.preMigrationBackupPath) !== receipt.preMigrationBackupSha256) {
      throw new Error("The active encrypted database or its pre-migration backup failed verification. The plaintext copy was not removed.");
    }
    if (await sha256File(receipt.preMigrationBackupPath) !== receipt.preMigrationBackupSha256) {
      throw new Error("The encrypted pre-migration backup bytes no longer match the signed migration receipt. The plaintext copy was not removed.");
    }
    const stat = await fs.lstat(legacyPath);
    if (!stat.isFile() || stat.isSymbolicLink()) {
      throw new Error("The legacy database path is not a regular file. It was not removed.");
    }
    await assertNoDatabaseSidecars(legacyPath);
    const sourceDigest = await sha256File(legacyPath);
    if (sourceDigest !== receipt.sourceSha256) {
      throw new Error("The plaintext database changed after migration. It may contain newer data, so it was not removed.");
    }
    const confirmation = await dialog.showMessageBox({
      type:"warning",
      title:"Remove the old plaintext database?",
      message:"The encrypted database and encrypted pre-migration backup have both passed verification.",
      detail:
        "This will delete the old plaintext database file:\\n" + legacyPath +
        "\\n\\nOnly continue after checking your stock, IMEI, sales, purchase and GST records, and confirming that your recovery code is stored separately. " +
        "This is a normal file deletion, not a guaranteed forensic/SSD secure erase.",
      buttons:["Delete plaintext copy","Keep plaintext copy"],
      defaultId:1,
      cancelId:1,
      noLink:true
    });
    if (confirmation.response !== 0) return { success:false, cancelled:true };
    await fs.unlink(legacyPath);
    legacyPlaintextPath = null;
    return { success:true, removedPath:legacyPath };
  });

  registerInventoryTransactionHandlers({
    handleTrusted,
    inventory:shopClientMode ? { createStockOut:()=>{ throw new Error("Host-only operation."); } } : inventory,
    commerce:shopClientMode ? { createReturn:()=>{ throw new Error("Host-only operation."); } } : commerce
  });
  handleTrusted("stock-adjustment:create", (_event, input) => inventory.createStockAdjustment(input.token,input.adjustment));
  handleTrusted("inventory:batches", (_event, input) => inventory.getAvailableBatches(input.token,input.filters));
  handleTrusted("inventory:batch-by-barcode", (_event, input) => inventory.getBatchByBarcode(input.token,input.filters));
  handleTrusted("inventory:set-batch-barcode", (_event, input) => inventory.setBatchBarcode(input.token,input));
  handleTrusted("transfer:details", (_event, input) => inventory.getTransferDetails(input.token,input.transferId));
  handleTrusted("inventory:adjust", (_event, input) => inventory.adjustStock(input.token,input.movement));
  handleTrusted("transfer:create", (_event, input) => inventory.createTransfer(input.token,input.transfer));
  handleTrusted("transfer:approve", (_event, input) => inventory.approveTransfer(input.token,input.transferId,input.deviceAssignments));
  handleTrusted("transfer:reject", (_event, input) => inventory.rejectTransfer(input.token,input.transferId,input.reason));
  handleTrusted("transfer:dispatch", (_event, input) => inventory.dispatchTransfer(input.token,input.transferId));
  handleTrusted("transfer:receive", (_event, input) => inventory.receiveTransfer(input.token,input.transferId,input.items));

  handleTrusted("location:create", (_event, input) => commerce.createLocation(input.token,input.location));
  handleTrusted("location:deactivate", (_event, input) => commerce.deactivateLocation(input.token,input.locationId));
  handleTrusted("location:update-gstin", (_event, input) => commerce.updateLocationGstin(input.token,input.locationId,input.gstin));
  handleTrusted("locations:list", (_event, input) => commerce.getLocations(input.token));
  handleTrusted("product:create", (_event, input) => commerce.createProduct(input.token,input.product));
  handleTrusted("product:update", (_event, input) => commerce.updateProduct(input.token,input.productId,input.product));
  handleTrusted("catalog-categories:list", (_event, input) => commerce.listCatalogCategories(input.token,input.locationId));
  handleTrusted("catalog-categories:sync", (_event, input) => commerce.syncCatalogCategories(input.token,input.categories));
  handleTrusted("catalog-categories:create", (_event, input) => commerce.createCatalogCategory(input.token,input.category));
  handleTrusted("catalog-categories:rename", (_event, input) => commerce.renameCatalogCategory(input.token,input.category));
  handleTrusted("catalog-categories:delete", (_event, input) => commerce.deleteCatalogCategory(input.token,input.category));
  handleTrusted("product:deactivate", (_event, input) => commerce.deactivateProduct(input.token,input.productId));
  handleTrusted("product:create-with-opening-stock", (_event, input) => commerce.createProductWithOpeningStock(input.token,input));
  handleTrusted("products:list", (_event, input) => commerce.getProducts(input.token));
  handleTrusted("devices:available", (_event, input) => commerce.getAvailableDevices(input.token,input.filters));
  handleTrusted("purchase:create", (_event, input) => commerce.createPurchase(input.token,input.purchase));
  handleTrusted("sale:create", (_event, input) => commerce.createSale(input.token,input.sale));
  handleTrusted("damage:create", (_event, input) => commerce.createDamage(input.token,input.damage));
  handleTrusted("replacement:create", (_event, input) => commerce.createReplacement(input.token,input.replacement));
  handleTrusted("notifications:list", (_event, input) => ownerNotifications.getNotifications(input.token));
  handleTrusted("notifications:read", (_event, input) => ownerNotifications.markNotificationRead(input.token,input.notificationId));
  handleTrusted("notifications:read-all", (_event, input) => ownerNotifications.markAllNotificationsRead(input.token));
  handleTrusted("sales:history", (_event, input) => commerce.getSalesHistory(input.token,input.filters));
  handleTrusted("sales:details", (_event, input) => commerce.getSaleDetails(input.token,input.saleId));
  handleTrusted("purchase:history", (_event, input) => commerce.getPurchaseHistory(input.token,input.filters));
  handleTrusted("purchase:details", (_event, input) => commerce.getPurchaseDetails(input.token,input.purchaseId));
  handleTrusted("customers:list", (_event, input) => customerAccounts.listCustomers(input.token,input.filters));
  handleTrusted("customers:create", (_event, input) => customerAccounts.createCustomer(input.token,input.customer));
  handleTrusted("customers:update", (_event, input) => customerAccounts.updateCustomer(input.token,input.customer));
  handleTrusted("customers:archive", (_event, input) => customerAccounts.archiveCustomer(input.token,input.customerId));
  handleTrusted("customers:restore", (_event, input) => customerAccounts.restoreCustomer(input.token,input.customerId));
  handleTrusted("customer-accounts:summary", (_event, input) => customerAccounts.getSummary(input.token,input.filters));
  handleTrusted("customer-accounts:ledger", (_event, input) => customerAccounts.getCustomerLedger(input.token,input.customerId,input.filters));
  handleTrusted("customer-accounts:invoice-balances", (_event, input) => customerAccounts.getCustomerInvoiceBalances(input.token,input.customerId,input.filters));
  handleTrusted("customer-accounts:udhaar:create", (_event, input) => customerAccounts.createUdhaar(input.token,input.entry));
  handleTrusted("customer-accounts:payment:create", (_event, input) => customerAccounts.receivePayment(input.token,input.payment));
  handleTrusted("customer-accounts:opening-balance:create", (_event, input) => customerAccounts.recordOpeningBalance(input.token,input.entry));
  handleTrusted("suppliers:list", (_event, input) => supplierLedger.listSuppliers(input.token));
  handleTrusted("suppliers:create", (_event, input) => supplierLedger.createSupplier(input.token,input.supplier));
  handleTrusted("suppliers:update", (_event, input) => supplierLedger.updateSupplier(input.token,input.supplier));
  handleTrusted("suppliers:ledger", (_event, input) => supplierLedger.getSupplierLedger(input.token,input.supplierId));
  handleTrusted("suppliers:batches", (_event, input) => commerce.getSupplierBatchHistory(input.token,input.supplierId));
  handleTrusted("suppliers:account-summary", (_event, input) => commerce.getSupplierAccountSummary(input.token));
  handleTrusted("operations:history", (_event, input) => commerce.getOperationalHistory(input.token,input.filters));
  handleTrusted("purchase-return:create", (_event, input) => supplierLedger.createPurchaseReturn(input.token,input.purchaseReturn));
  handleTrusted("supplier-payment:create", (_event, input) => supplierLedger.recordSupplierPayment(input.token,input.payment));
  handleTrusted("inventory:overview", (_event, input) => commerce.getInventoryOverview(input.token));
  handleTrusted("inventory:batch-overview", (_event, input) => commerce.getBatchInventoryOverview(input.token));
  handleTrusted("product:batch-history", (_event, input) => commerce.getProductBatchHistory(input.token,input.productId,input.filters));
  handleTrusted("dashboard:summary", (_event, input) => commerce.getDashboardSummary(input.token,input.filters));

  handleTrusted("migration:commit-catalog", async (_event, token) => {
    const owner = auth.requireOwner(token);
    const raw = database.db.prepare("SELECT value FROM app_kv WHERE key='shekh-stock-v3'").get()?.value;
    if (!raw) throw new Error("No legacy shop data is available in this database. Import a validated JSON backup first.");
    let data;
    try { data = JSON.parse(raw); } catch { throw new Error("Stored legacy shop data is not valid JSON."); }

    // Re-run every relevant preflight immediately before writing. The UI preview
    // is informational and must never be trusted as authorization to mutate data.
    const catalogPlan = planLegacyCatalog(database.db, data);
    if (!catalogPlan.ready) throw new Error("Catalog migration is blocked: " + catalogPlan.blockers.join(" "));
    const stockPlan = planLegacyStock(data);
    const transactionPlan = planLegacyTransactions(data);
    if (!stockPlan.ready || !transactionPlan.ready) {
      throw new Error("Catalog staging is held until stock and transaction preflight are clean. Resolve the migration preview blockers first.");
    }

    const backupDir = path.join(app.getPath("userData"), "backups");
    await fs.mkdir(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, "before-catalog-migration-" + new Date().toISOString().replace(/[:.]/g,"-") + ".sqlite");
    await automaticBackups?.waitForIdle();
    await database.backup(backupPath);
    if (!verifyDatabaseBackup(backupPath)) throw new Error("The pre-migration SQLite safety backup failed integrity verification. No catalog records were staged.");

    const result = migrateLegacyCatalog(database.db, data);
    const reconciliation = reconcileLegacyCatalog(database.db,data);
    if (!reconciliation.ready) throw new Error("Catalog staging did not reconcile: " + reconciliation.blockers.join(" "));
    database.db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,details_json) VALUES (?,?,?,?,?)")
      .run(require("node:crypto").randomUUID(),owner.id,"legacy_catalog_staged","legacy_catalog",JSON.stringify({importId:result.importId,replayed:result.replayed,counts:result.counts,reconciliationReady:reconciliation.ready,backupPath}));
    return { ...result, reconciliation, backupPath, activeDataSourceChanged:false, note:"Catalog records are staged and reconciled in SQLite. Existing business screens remain on the legacy compatibility data until stock and transaction migration is completed and reconciled." };
  });

  handleTrusted("migration:commit-stock", async (_event, token) => {
    const owner = auth.requireOwner(token);
    const raw = database.db.prepare("SELECT value FROM app_kv WHERE key='shekh-stock-v3'").get()?.value;
    if (!raw) throw new Error("No legacy shop data is available in this database.");
    let data;
    try { data = JSON.parse(raw); } catch { throw new Error("Stored legacy shop data is not valid JSON."); }
    const stockPlan = planLegacyStockImport(database.db, data);
    if (!stockPlan.ready) throw new Error("Stock migration is blocked: " + stockPlan.blockers.join(" "));
    if (stockPlan.replayed) {
      const reconciliation = reconcileLegacyStock(database.db, data);
      if (!reconciliation.ready) throw new Error("Previously staged stock no longer reconciles: " + reconciliation.blockers.join(" "));
      return { success:true, replayed:true, importId:stockPlan.importId, counts:stockPlan.summary, reconciliation, activeDataSourceChanged:false };
    }
    const backupDir = path.join(app.getPath("userData"), "backups");
    await fs.mkdir(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, "before-stock-migration-" + new Date().toISOString().replace(/[:.]/g,"-") + ".sqlite");
    await automaticBackups?.waitForIdle();
    await database.backup(backupPath);
    if (!verifyDatabaseBackup(backupPath)) throw new Error("The pre-migration SQLite safety backup failed integrity verification. No stock records were staged.");
    const result = migrateLegacyStock(database.db, data);
    const reconciliation = reconcileLegacyStock(database.db, data);
    if (!reconciliation.ready) throw new Error("Stock staging did not reconcile: " + reconciliation.blockers.join(" "));
    database.db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,details_json) VALUES (?,?,?,?,?)")
      .run(require("node:crypto").randomUUID(),owner.id,"legacy_stock_staged","legacy_stock",JSON.stringify({importId:result.importId,replayed:result.replayed,counts:result.counts,backupPath}));
    return { ...result, reconciliation, backupPath, activeDataSourceChanged:false, note:"Stock is staged and reconciled in SQLite; the active screens have not been switched." };
  });

  handleTrusted("migration:commit-transactions", async (_event, token) => {
    const owner = auth.requireOwner(token);
    const raw = database.db.prepare("SELECT value FROM app_kv WHERE key='shekh-stock-v3'").get()?.value;
    if (!raw) throw new Error("No legacy shop data is available in this database.");
    let data;
    try { data = JSON.parse(raw); } catch { throw new Error("Stored legacy shop data is not valid JSON."); }
    const transactionPlan = planLegacyTransactionImport(database.db, data);
    if (!transactionPlan.ready) throw new Error("Transaction migration is blocked: " + transactionPlan.blockers.join(" "));
    const stockCheck = reconcileLegacyStock(database.db, data);
    if (!stockCheck.ready) throw new Error("Stock must be staged and reconciled before transaction history is imported.");
    const backupDir = path.join(app.getPath("userData"), "backups");
    await fs.mkdir(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, "before-transaction-migration-" + new Date().toISOString().replace(/[:.]/g,"-") + ".sqlite");
    await automaticBackups?.waitForIdle();
    await database.backup(backupPath);
    if (!verifyDatabaseBackup(backupPath)) throw new Error("The pre-migration SQLite safety backup failed integrity verification. No transactions were staged.");
    const result = migrateLegacyTransactions(database.db, data, owner.id);
    const reconciliation = reconcileLegacyTransactions(database.db, data);
    if (!reconciliation.ready) throw new Error("Transaction staging completed but reconciliation failed: " + reconciliation.blockers.join(" "));
    return { ...result, reconciliation, backupPath, activeDataSourceChanged:false, note:"Historical purchases, sales, supplier payments, customer returns, damage, transfers, stock-outs, adjustments and purchase returns are staged as normalized history with immutable source snapshots. No current stock quantity was changed." };
  });

  handleTrusted("migration:preview-legacy", (_event, token) => {
    auth.requireOwner(token);
    const raw = database.db.prepare("SELECT value FROM app_kv WHERE key='shekh-stock-v3'").get()?.value;
    if (!raw) throw new Error("No legacy shop data is available in this database. Import a validated JSON backup first.");
    let data;
    try { data = JSON.parse(raw); } catch { throw new Error("Stored legacy shop data is not valid JSON."); }
    const report = previewLegacyMigration(database.db, data);
    const catalog = planLegacyCatalog(database.db, data);
    const stock = planLegacyStock(data);
    const transactions = planLegacyTransactions(data);
    const transactionImport = planLegacyTransactionImport(database.db, data);
    return { ...report, transactionMigration: {
      ready: transactions.ready,
      counts: transactions.counts,
      sourceTotals: transactions.sourceTotals,
      blockers: transactions.blockers,
      warnings: transactions.warnings,
      note: transactions.note,
      importReady: transactionImport.ready,
      importBlockers: transactionImport.blockers,
      reconciliation: reconcileLegacyTransactions(database.db, data)
    }, stockMigration: {
      ready: stock.ready,
      summary: stock.summary,
      blockers: stock.blockers,
      warnings: stock.warnings,
      note: stock.note,
      importReady: planLegacyStockImport(database.db, data).ready,
      importBlockers: planLegacyStockImport(database.db, data).blockers,
      reconciliation: reconcileLegacyStock(database.db, data)
    }, catalogMigration: {
      ready: catalog.ready,
      counts: catalog.counts,
      blockers: catalog.blockers,
      note: "Catalog staging only; stock quantities, IMEIs and transaction history are not migrated in this phase.",
      reconciliation: reconcileLegacyCatalog(database.db,data)
    }};
  });

  handleTrusted("import:preview-external", async (_event, token) => {
    auth.requireOwner(token);
    const picked = await dialog.showOpenDialog({
      title: "Choose data exported from your previous software",
      properties: ["openFile"],
      filters: [{ name: "Excel and tabular exports", extensions: ["xlsx", "csv", "tsv", "txt"] }]
    });
    if (picked.canceled || !picked.filePaths[0]) return { canceled: true };
    const fileInfo = await fs.stat(picked.filePaths[0]);
    if (!fileInfo.isFile() || fileInfo.size > 20 * 1024 * 1024) throw new Error("Choose a CSV, TSV, TXT or XLSX file smaller than 20 MB.");
    const extension = path.extname(picked.filePaths[0]).toLowerCase();
    const importToken = require("node:crypto").randomUUID();
    let parsed = null, workbook = null;
    if (extension === ".xlsx") {
      workbook = parseXlsxWorkbook(await fs.readFile(picked.filePaths[0]));
    } else {
      parsed = parseDelimitedText(await fs.readFile(picked.filePaths[0], "utf8"));
    }
    pendingExternalImport = { token:importToken, sourcePath:picked.filePaths[0], parsed, workbook, createdAt:Date.now() };
    return {
      canceled:false, token:importToken, fileName:path.basename(picked.filePaths[0]),
      sheets:workbook?.sheets.map(sheet=>sheet.name)||[],
      delimiter:parsed?.delimiter==="\\t"?"tab":parsed?.delimiter||"xlsx",
      headers:parsed?.headers||[], sample:parsed?.rows.slice(0,5).map(row=>row.values)||[],
      sourceRows:parsed?.rows.length||0, issues:parsed?.issues||[],
      profiles:Object.entries(PROFILES).map(([id,profile])=>({id,label:profile.label}))
    };
  });

  handleTrusted("import:select-external-sheet", (_event, input) => {
    const owner = auth.requireOwner(input?.token);
    if (!pendingExternalImport || input?.importToken !== pendingExternalImport.token || !pendingExternalImport.workbook) {
      throw new Error("Choose an Excel workbook again before selecting a worksheet.");
    }
    if (Date.now() - pendingExternalImport.createdAt > 30 * 60 * 1000) {
      pendingExternalImport = null;
      throw new Error("The import preview expired. Choose the file again.");
    }
    const parsed = parseXlsxSheet(pendingExternalImport.workbook, String(input.sheetName || ""));
    pendingExternalImport.parsed = parsed;
    pendingExternalImport.sheetName = parsed.sheetName;
    return {
      canceled:false, token:pendingExternalImport.token, importToken:pendingExternalImport.token,
      fileName:path.basename(pendingExternalImport.sourcePath), sheetName:parsed.sheetName,
      headers:parsed.headers, sample:parsed.rows.slice(0,5).map(row=>row.values),
      sourceRows:parsed.rows.length, issues:parsed.issues,
      profiles:Object.entries(PROFILES).map(([id,profile])=>({id,label:profile.label}))
    };
  });

  handleTrusted("import:map-external", (_event, input) => {
    const owner = auth.requireOwner(input?.token);
    if (!pendingExternalImport || input?.importToken !== pendingExternalImport.token) {
      throw new Error("Choose the external data file again before mapping columns.");
    }
    if (Date.now() - pendingExternalImport.createdAt > 30 * 60 * 1000) {
      pendingExternalImport = null;
      throw new Error("The import preview expired. Choose the file again.");
    }
    if (!pendingExternalImport.parsed) throw new Error("Select a worksheet before mapping Excel columns.");
    const profile = String(input.profile || "");
    const plan = externalImport.preview(owner, {
      parsed: pendingExternalImport.parsed,
      profile,
      mapping: input.mapping || {},
      defaults: input.defaults || {}
    });
    return {
      ...plan,
      fileName: path.basename(pendingExternalImport.sourcePath),
      importToken: pendingExternalImport.token,
      note: "Validated preview only. No database records or stock quantities are created or changed."
    };
  });

  handleTrusted("import:commit-external", async (_event, input) => {
    const owner = auth.requireOwner(input?.token);
    if (!pendingExternalImport || input?.importToken !== pendingExternalImport.token) {
      throw new Error("Choose and preview the external data file again before importing.");
    }
    if (Date.now() - pendingExternalImport.createdAt > 30 * 60 * 1000) {
      pendingExternalImport = null;
      throw new Error("The import preview expired. Choose the file again.");
    }
    if (!pendingExternalImport.parsed) throw new Error("Select a worksheet before importing Excel data.");
    const preview = externalImport.preview(owner, {
      parsed: pendingExternalImport.parsed,
      profile: String(input.profile || ""),
      mapping: input.mapping || {},
      defaults: input.defaults || {}
    });
    if (!preview.ready) throw new Error("Import is blocked. Correct all preview and database-reference errors before importing.");
    if (!["error","skip"].includes(input.duplicateMode || "error")) throw new Error("Choose a valid duplicate handling option.");
    if ((input.duplicateMode || "error") === "error" && preview.existingConflicts?.length) {
      throw new Error("Existing records were found. Choose 'skip existing records' or correct the source data before importing.");
    }
    const backupDir = path.join(app.getPath("userData"), "backups");
    await fs.mkdir(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, "before-external-import-" + new Date().toISOString().replace(/[:.]/g,"-") + ".sqlite");
    await automaticBackups?.waitForIdle();
    await database.backup(backupPath);
    if (!verifyDatabaseBackup(backupPath)) throw new Error("The pre-import SQLite safety backup failed integrity verification. No records were imported.");
    const result = externalImport.import(owner, {
      parsed: pendingExternalImport.parsed,
      profile: String(input.profile || ""),
      mapping: input.mapping || {},
      defaults: input.defaults || {},
      duplicateMode: input.duplicateMode || "error",
      fileName: path.basename(pendingExternalImport.sourcePath)
    });
    database.db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)")
      .run(require("node:crypto").randomUUID(), owner.id, "external_import_backup_created", "external_import", result.importId || null, JSON.stringify({backupPath,profile:result.profile}));
    pendingExternalImport = null;
    return {...result,backupPath};
  });

  handleTrusted("import:validate-json", async () => {
    const result = await dialog.showOpenDialog({
      title: "Choose Shekh Stock JSON backup",
      properties: ["openFile"],
      filters: [{ name: "Shekh Stock JSON backup", extensions: ["json"] }]
    });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    const raw = await fs.readFile(result.filePaths[0], "utf8");
    if (raw.length > 100 * 1024 * 1024) throw new Error("Backup is larger than the 100 MB safety limit.");
    let payload;
    try { payload = JSON.parse(raw); } catch { throw new Error("Backup file is not valid JSON."); }
    const validation = validateLegacyBackup(payload);
    pendingImport = validation.valid ? { payload, sourcePath: result.filePaths[0], validation } : null;
    return { canceled: false, filePath: result.filePaths[0], validation };
  });

  handleTrusted("import:commit-json", async (_event, token) => {
    const owner = auth.requireOwner(token);
    if (!pendingImport) throw new Error("Choose and validate a backup file first.");
    const { payload, validation } = pendingImport;
    if (!validation.valid) throw new Error("Backup validation failed.");
    const backupDir = path.join(app.getPath("userData"), "backups");
    await fs.mkdir(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, "before-import-" + new Date().toISOString().replace(/[:.]/g,"-") + ".sqlite");
    await automaticBackups?.waitForIdle();
    await database.backup(backupPath);
    if (!verifyDatabaseBackup(backupPath)) throw new Error("The pre-import SQLite safety backup failed integrity verification. Import was stopped and no legacy data was changed.");
    const serialized = JSON.stringify(payload.data);
    const archive = database.db.transaction(() => {
      const archived = archiveLegacyData(database.db, payload.data);
      database.db.prepare("INSERT INTO app_kv(key,value,updated_at) VALUES ('shekh-stock-v3',?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP").run(serialized);
      database.db.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,details_json) VALUES (?,?,?,?,?)")
        .run(require("node:crypto").randomUUID(),owner.id,"legacy_json_import","app_data",JSON.stringify({counts:validation.counts,backupPath,archiveImportId:archived.importId,archivedRecords:archived.totalRecords}));
      return archived;
    });
    const archived = archive();

    pendingImport = null;
    return { success:true, backupPath, counts:validation.counts, archive:{ importId:archived.importId, archivedRecords:archived.totalRecords } };
  });

  handleTrusted("database:restore", async (_event, token) => {
    auth.requireOwner(token);
    if (!database) throw new Error("Database is not ready.");
    const picked = await dialog.showOpenDialog({
      title:"Restore Shekh Stock database",
      buttonLabel:"Verify and Restore",
      properties:["openFile"],
      filters:[{name:"SQLite database backup",extensions:["sqlite","db"]}]
    });
    if (picked.canceled || !picked.filePaths?.[0]) return { canceled:true };
    await automaticBackups?.waitForIdle();
    try {
      const result = await restoreDatabaseFromBackup({
        sourcePath:picked.filePaths[0],
        database,
        backupDirectory:path.join(app.getPath("userData"),"backups"),
        verifyBackup:verifyDatabaseBackup,
        key:databaseKey,
        dialog,
        open:stagingDirectory => openEncryptedDatabase(stagingDirectory, {
          key:databaseKey,
          databasePath:path.join(stagingDirectory,path.basename(database.databasePath))
        })
      });
      if (result.convertedLegacyBackupPath) {
        await dialog.showMessageBox({
          type:"info",
          title:"Legacy backup converted",
          message:"The selected plaintext backup was converted and verified as an encrypted backup.",
          detail:"The original selected file was left unchanged. Encrypted copy: " + result.convertedLegacyBackupPath
        });
      }
      database = null;
      app.relaunch();
      app.quit();
      return { ...result, restartScheduled:true };
    } catch (error) {
      if (error.restartRequired) {
        database = null;
        app.relaunch();
        app.quit();
      }
      throw error;
    }
  });

  handleTrusted("database:get-backup-status", async (_event, token) => {
    auth.requireOwner(token);
    if (!automaticBackups) throw new Error("Automatic backup service is not ready.");
    return automaticBackups.getStatus();
  });

  handleTrusted("database:configure-backups", async (_event, input) => {
    auth.requireOwner(input?.token);
    if (!automaticBackups) throw new Error("Automatic backup service is not ready.");
    const retentionDays = Number(input?.retentionDays);
    if (![7,14,30,60,90,180,365].includes(retentionDays)) throw new Error("Choose a supported backup retention period.");
    const picked = await dialog.showOpenDialog({
      title: "Choose automatic backup folder",
      buttonLabel: "Use this folder",
      properties: ["openDirectory", "createDirectory"]
    });
    if (picked.canceled || !picked.filePaths?.[0]) return { canceled: true };
    const backupDirectory = path.resolve(picked.filePaths[0]);
    const status = await automaticBackups.configure({ directory: backupDirectory, retentionDays });
    database.db.prepare("INSERT INTO app_kv(key,value,updated_at) VALUES ('desktop-backup-settings',?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP")
      .run(JSON.stringify({ backupDirectory, retentionDays }));
    let backupError = null;
    try { await automaticBackups.runIfDue(); }
    catch (error) { backupError = error.message || "Automatic backup failed."; }
    return { canceled: false, status: await automaticBackups.getStatus(), backupError };
  });

  handleTrusted("database:backup", async (_event, token) => {
    auth.requireOwner(token);
    if (!database) throw new Error("Database is not ready.");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const result = await dialog.showSaveDialog({
      title: "Back up Shekh Stock database",
      defaultPath: path.join(app.getPath("documents"), `Shekh-Stock-Backup-${stamp}.sqlite`),
      buttonLabel: "Save Backup",
      filters: [{ name: "SQLite database", extensions: ["sqlite"] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    await automaticBackups?.waitForIdle();
    await database.backup(result.filePath);
    if (!verifyDatabaseBackup(result.filePath)) throw new Error("The database backup failed integrity verification. Do not rely on this backup file.");
    return { canceled: false, filePath: result.filePath };
  });
}

function registerClientPairingHandler() {
  if (clientPairingHandlerRegistered) return;
  const setupUrl = pathToFileURL(path.join(__dirname,"..","client-setup.html")).href;
  ipcMain.handle("network:client:pair",async(event,input)=>{
    if(event.senderFrame!==event.sender.mainFrame||event.senderFrame?.url!==setupUrl) {
      throw new Error("Untrusted shop client setup frame.");
    }
    if(!shopClientBootstrap)throw new Error("Shop client pairing is not initialized.");
    const result=await shopClientBootstrap.pair(input);
    const loaded=await shopClientBootstrap.load();
    if(!loaded.paired||!loaded.client)throw new Error("Windows could not protect the paired-device credential. This PC was not connected.");
    shopClientMode=true;
    lanClient=loaded.client;
    loadClientUiStorage(app.getPath("userData"));
    if(!handlersRegistered){registerHandlers();handlersRegistered=true;}
    if(mainWindow)await mainWindow.loadFile(path.join(__dirname,"..","index.html"));
    return result;
  });
  clientPairingHandlerRegistered=true;
}

function createWindow(page = "index.html") {
  mainWindow = new BrowserWindow({
    title: "Shekh Stock",
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#0b1220",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });
  mainWindow.on("closed", () => { mainWindow = null; });
  const allowedAppUrls = new Set([
    pathToFileURL(path.join(__dirname,"..","index.html")).href,
    pathToFileURL(path.join(__dirname,"..","client-setup.html")).href
  ]);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => url === "about:blank"
    ? { action: "allow", overrideBrowserWindowOptions: { width: 900, height: 700, autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true } } }
    : { action: "deny" });
  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    if (!allowedAppUrls.has(targetUrl)) event.preventDefault();
  });
  mainWindow.webContents.on("will-attach-webview", event => event.preventDefault());
  mainWindow.webContents.on("devtools-opened", () => mainWindow.webContents.closeDevTools());
  mainWindow.loadFile(path.join(__dirname,"..",page));
}

app.whenReady().then(async () => {
  if (!hasSingleInstanceLock) return;
  try {
    const userDataPath = app.getPath("userData");
    shopClientBootstrap=createShopClientBootstrap({userDataPath,safeStorage});
    const savedShopClient=await shopClientBootstrap.load();
    if(savedShopClient.config){
      shopClientMode=true;
      if(savedShopClient.paired&&savedShopClient.client){
        lanClient=savedShopClient.client;
        loadClientUiStorage(userDataPath);
        registerHandlers();handlersRegistered=true;
        createWindow();
      }else{
        registerClientPairingHandler();
        createWindow("client-setup.html");
      }
      return;
    }

    const encryptedDatabasePath=path.join(userDataPath,"shekh-stock.encrypted.sqlite");
    const legacyDatabasePath=path.join(userDataPath,"shekh-stock.sqlite");
    if(!fsSync.existsSync(encryptedDatabasePath)&&!fsSync.existsSync(legacyDatabasePath)){
      const modeChoice=await dialog.showMessageBox({
        type:"question",
        title:"Set up Shekh Stock on this PC",
        message:"Choose how this computer will be used.",
        detail:"Main Host PC stores the central encrypted stock database. Shop Client PC connects to an existing host and does not create a separate stock database.",
        buttons:["Main Host PC","Shop Client PC","Exit"],
        defaultId:0,cancelId:2,noLink:true
      });
      if(modeChoice.response===2){app.quit();return;}
      if(modeChoice.response===1){
        shopClientMode=true;
        registerClientPairingHandler();
        createWindow("client-setup.html");
        return;
      }
    }

    const preparedDatabase = await prepareEncryptedDatabase({
      userDataPath,
      safeStorage,
      dialog
    });
    databaseKey = preparedDatabase.key;
    databaseMigrationReceipt = preparedDatabase.migrationReceipt || null;
    legacyPlaintextPath = preparedDatabase.legacyPlaintextPath || null;
    preMigrationBackupPath = preparedDatabase.preMigrationBackupPath ||
      preparedDatabase.migrationReceipt?.preMigrationBackupPath || null;
    database = openEncryptedDatabase(userDataPath, {
      key:databaseKey,
      databasePath:preparedDatabase.databasePath
    });
    if (preparedDatabase.restoreRecovery?.recovered) {
      const preserved = preparedDatabase.restoreRecovery.preservedOriginalPath
        ? "\\nPreserved original copy: " + preparedDatabase.restoreRecovery.preservedOriginalPath
        : "";
      await dialog.showMessageBox({
        type:"info",
        title:"Interrupted database restore recovered",
        message:"Shekh Stock verified and recovered the database safely.",
        detail:"The application checked the active database before continuing. Recovery action: " +
          preparedDatabase.restoreRecovery.action + "." + preserved
      });
    }
    if (preparedDatabase.migrationPreview) {
      await dialog.showMessageBox({
        type:"info",
        title:"Database encryption completed",
        message:"Your encrypted Shekh Stock database is now active.",
        detail:
          "Encrypted backup: " + preparedDatabase.preMigrationBackupPath + "\n" +
          "Original plaintext database preserved: " + preparedDatabase.legacyPlaintextPath + "\n\n" +
          "Please verify your stock, IMEI, sales and customer records. The original file is kept for rollback; do not remove it until you have confirmed the encrypted database and a separate backup."
      });
    }
    auth = createAuthService(database.db);
    devicePairing = createDevicePairingService(database.db, auth);
    inventory = createInventoryService(database.db, auth);
    commerce = createCommerceService(database.db, auth);
    externalImport = createExternalImportService(database.db);
  supplierLedger = createSupplierLedgerService(database.db, auth);
    customerAccounts = createCustomerAccountsService(database.db, auth);
    ownerNotifications = createOwnerNotificationService(database.db, auth);
    registerHandlers();handlersRegistered=true;
    let backupSettings = { backupDirectory: path.join(app.getPath("userData"), "backups", "automatic"), retentionDays: 30 };
    try {
      const saved = database.db.prepare("SELECT value FROM app_kv WHERE key='desktop-backup-settings'").get()?.value;
      if (saved) {
        const parsed = JSON.parse(saved);
        const allowedRetention = [7,14,30,60,90,180,365];
        if (typeof parsed.backupDirectory === "string" && path.isAbsolute(parsed.backupDirectory) && allowedRetention.includes(Number(parsed.retentionDays))) {
          backupSettings = { backupDirectory: path.resolve(parsed.backupDirectory), retentionDays: Number(parsed.retentionDays) };
        }
      }
    } catch (error) {
      console.error("Saved automatic backup settings could not be loaded; using the default folder:", error);
    }
    let startupLegacyBackupQuarantines = [];
    let startupLegacyBackupQuarantineError = null;
    try {
      startupLegacyBackupQuarantines = await quarantineLegacyPlaintextBackups([
        path.join(app.getPath("userData"),"backups"),
        backupSettings.backupDirectory
      ], {
        excludePaths:[database.databasePath,legacyPlaintextPath].filter(Boolean)
      });
    } catch (error) {
      startupLegacyBackupQuarantineError = error.message || "Could not inspect legacy backup files.";
      console.error("Legacy plaintext backup quarantine needs owner review:",error);
    }
    automaticBackups = createAutomaticBackupService({
      database,
      backupDirectory: backupSettings.backupDirectory,
      retentionDays: backupSettings.retentionDays,
      verifyBackup:verifyDatabaseBackup
    });
    // Run once at startup, then check every six hours. The service creates at most one
    // dated snapshot per calendar day and retains the newest 30 daily snapshots.
    automaticBackups.runIfDue().then(result=>{
      const quarantined=[...startupLegacyBackupQuarantines,...(result?.legacyPlaintextQuarantined||[])];
      if(quarantined.length||startupLegacyBackupQuarantineError||result?.durabilityWarning){
        void dialog.showMessageBox({
          type:"warning",
          title:result?.durabilityWarning ? "Automatic backup durability warning" : "Legacy backup files need your review",
          message:result?.durabilityWarning
            ? "A verified backup was created, but this drive cannot confirm durable directory metadata flushing."
            : quarantined.length
              ? quarantined.length+" old plaintext backup file(s) were preserved in clearly labelled .legacy-plaintext files."
              : "Shekh Stock could not inspect every configured backup folder.",
          detail:
            (result?.durabilityWarning || "No legacy backup was deleted. If you select a quarantined plaintext backup for restore, Shekh Stock will ask permission and convert it to an encrypted backup first.") +
            (startupLegacyBackupQuarantineError ? "\\n\\nInspection warning: "+startupLegacyBackupQuarantineError : "")
        });
      }
    }).catch(error=>console.error("Automatic backup failed:",error));
    automaticBackupTimer = setInterval(() => {
      automaticBackups.runIfDue().catch(error => console.error("Automatic backup failed:", error));
    }, 6 * 60 * 60 * 1000);
    automaticBackupTimer.unref?.();
    createWindow();
  } catch (error) {
    if (Buffer.isBuffer(databaseKey)) { databaseKey.fill(0); databaseKey = null; }
    dialog.showErrorBox(shopClientMode?"Shekh Stock shop client could not start":"Shekh Stock could not start",
      (shopClientMode?"The shop client could not connect or pair. No local stock database was opened.\n\n":"The local database could not be opened.\n\n") + error.message);
    app.quit();
    return;
  }
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(shopClientMode && !lanClient ? "client-setup.html" : "index.html");
    }
  });
});

app.on("before-quit", event => {
  if (automaticBackupTimer) { clearInterval(automaticBackupTimer); automaticBackupTimer = null; }
  if (database && !isFinalQuit) {
    event.preventDefault();
    isFinalQuit = true;
    // Stop accepting LAN commands before waiting for backups and closing SQLite.
    const closeLanServer = lanServer
      ? lanServer.server.close().catch(error => console.error("LAN server close failed:",error))
      : Promise.resolve();
    lanServer = null;
    Promise.all([
      closeLanServer,
      Promise.resolve(automaticBackups?.waitForIdle())
    ])
      .catch(error => console.error("Shutdown cleanup did not finish cleanly:", error))
      .finally(() => {
        if (database) {
          try { database.close(); } catch (error) { console.error("Database close failed:", error); }
          database = null;
        }
        if (Buffer.isBuffer(databaseKey)) { databaseKey.fill(0); databaseKey = null; }
        app.quit();
      });
  }
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
