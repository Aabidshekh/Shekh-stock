const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const read=relative=>{
  const source=fs.readFileSync(path.join(__dirname,"..",relative),"utf8");
  if(relative!=="index.html")return source;
  return source+"\n"+[
    "renderer/storage-bridge.js",
    "renderer/auth-ui.js",
    "renderer/app-ui.js"
  ].map(file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8")).join("\n");
};

test("every preload invoke channel has exactly one trusted main-process handler",()=>{
  const preload=read("electron/preload.cjs");
  const main=read("electron/main.cjs");
  const inventoryHandlers=read("electron/ipc/inventory-transactions.cjs");
  const exposed=[...preload.matchAll(/ipcRenderer\.invoke\("([^"]+)"/g)].map(match=>match[1]);
  const handled=[...main.matchAll(/handleTrusted\("([^"]+)"/g),...inventoryHandlers.matchAll(/handleTrusted\("([^"]+)"/g)].map(match=>match[1]);
  if(main.includes('ipcMain.handle("network:client:pair"'))handled.push("network:client:pair");
  assert.match(main,/registerInventoryTransactionHandlers\(\{\s*handleTrusted,\s*inventory:/);
  assert.match(inventoryHandlers,/handleTrusted\("stock-out:create"/);
  assert.match(inventoryHandlers,/handleTrusted\("return:create"/);
  assert.ok(exposed.length>=50,"Expected the complete desktop API surface");
  assert.equal(new Set(exposed).size,exposed.length,"Preload invoke channels must be unique");
  assert.equal(new Set(handled).size,handled.length,"Main trusted IPC channels must be unique");
  assert.deepEqual(exposed.filter(channel=>!handled.includes(channel)),[],"Every exposed invoke API must have a main-process handler");
  assert.deepEqual(handled.filter(channel=>!exposed.includes(channel)),[],"No privileged handler should be unreachable from preload");
});

test("owner notification IPC methods are exposed consistently and owner-gated in the service",()=>{
  const preload=read("electron/preload.cjs");
  const main=read("electron/main.cjs");
  const service=read("electron/notifications/service.cjs");
  const renderer=read("index.html");
  for(const [method,channel] of [
    ["getNotifications","notifications:list"],
    ["markNotificationRead","notifications:read"],
    ["markAllNotificationsRead","notifications:read-all"]
  ]){
    assert.ok(preload.includes(method+': input => ipcRenderer.invoke("'+channel+'"'),method+" must map to "+channel);
    assert.ok(main.includes('handleTrusted("'+channel+'"'));
  }
  assert.match(service,/auth\.requireOwner\(token\)/);
  assert.match(renderer,/id="notificationCount"/);
  assert.match(renderer,/id="ownerNotificationRows"/);
  assert.match(renderer,/window\.shekhDesktop\.getNotifications/);
});

test("paired-device owner controls are exposed through trusted IPC and the preload bridge",()=>{
  const preload=read("electron/preload.cjs");
  const main=read("electron/main.cjs");
  const service=read("electron/security/device-pairing.cjs");
  for(const [method,channel] of [
    ["createDevicePairingCode","devices:pairing:create"],
    ["listPairedDevices","devices:pairing:list"],
    ["revokePairedDevice","devices:pairing:revoke"]
  ]){
    assert.ok(preload.includes(method+': '+(method==="listPairedDevices"?'token => ipcRenderer.invoke("'+channel+'", token)':'input => ipcRenderer.invoke("'+channel+'", input)')));
    assert.ok(main.includes('handleTrusted("'+channel+'"'));
  }
  assert.match(main,/createDevicePairingService\(database\.db, auth\)/);
  assert.match(service,/auth\.requireOwner\(token\)/);
  assert.match(service,/credential_hash/);
  assert.match(service,/revoked_at/);
});

test("desktop renderer routes staff sign-in into the shop-scoped staff workspace",()=>{
  const renderer=read("index.html");
  assert.match(renderer,/createStaffWorkspace\(result\.token,result\.user\)/);
  assert.match(renderer,/function createStaffWorkspace\(/);
  assert.match(renderer,/getInventoryOverview/);
  assert.match(renderer,/getSalesHistory/);
  assert.match(renderer,/Purchase costs and quantities at other locations are private/);
});

test("staff temporary passwords are rotated before shop workspace access",()=>{
  const renderer=read("index.html");
  const auth=read("electron/security/auth.cjs");
  const preload=read("electron/preload.cjs");
  assert.match(renderer,/result\.user\.role==="staff"&&result\.user\.mustChangePassword/);
  assert.match(renderer,/function createStaffPasswordChange\(result\)/);
  assert.match(renderer,/changePassword\(\{token:result\.token,currentPassword,newPassword\}\)/);
  assert.match(auth,/user\.role === "staff" && user\.must_change_password && !allowPasswordChange/);
  assert.match(auth,/requireSession\(token, \{ allowPasswordChange: true \}\)/);
  assert.match(preload,/changePassword: input => ipcRenderer\.invoke\("auth:change-password", input\)/);
});

test("Windows backup page uses verified SQLite backup and restore instead of browser JSON restore",()=>{
  const renderer=read("index.html");
  const preload=read("electron/preload.cjs");
  assert.match(renderer,/body\.ss-desktop-mode #backup>\.panel:not\(#sqliteBackupPanel\)/);
  assert.match(renderer,/id="sqliteBackupPanel"/);
  assert.match(renderer,/createDatabaseBackup\(ownerToken\)/);
  assert.match(renderer,/restoreDatabase\(ownerToken\)/);
  assert.match(renderer,/getAutomaticBackupStatus\(ownerToken\)/);
  assert.match(renderer,/legacyJsonRestorePanel/);
  assert.match(preload,/restoreDatabase: token => ipcRenderer\.invoke\("database:restore", token\)/);
});

test("external import exposes worksheet selection, in-app mapping, sample templates and downloadable row errors",()=>{
  const renderer=read("index.html");
  const preload=read("electron/preload.cjs");
  const xlsx=read("electron/import/external-import-xlsx.cjs");
  assert.match(renderer,/selectExternalImportSheet/);
  assert.match(renderer,/editor\.showModal\(\)/);
  assert.match(renderer,/Download sample template/);
  assert.match(renderer,/_errors\.csv/);
  assert.match(renderer,/commitExternalImport/);
  assert.match(preload,/previewExternalImport: token => ipcRenderer\.invoke\("import:preview-external", token\)/);
  assert.match(preload,/selectExternalImportSheet: input => ipcRenderer\.invoke\("import:select-external-sheet", input\)/);
  assert.match(xlsx,/Formula cells are not evaluated or imported/);
  assert.match(xlsx,/MAX_UNCOMPRESSED_BYTES/);
});

test("staff sales workspace supports multi-item invoices and automatic barcode cart adds",()=>{
  const renderer=read("index.html");
  assert.match(renderer,/id="swAddItem"/);
  assert.match(renderer,/id="swCartRows"/);
  assert.match(renderer,/cart\.push\(/);
  assert.match(renderer,/await syncSaleProduct\(\);await addCurrentItem\(\)/);
  assert.match(renderer,/items:cart\.map\(/);
  assert.match(renderer,/data-remove-cart/);
});

test("renderer only calls bridge methods that preload exposes",()=>{
  const preload=read("electron/preload.cjs");
  const renderer=read("index.html");
  const bridge=preload.slice(preload.indexOf('contextBridge.exposeInMainWorld("shekhDesktop"'));
  const exposed=[...bridge.matchAll(/^\s{2}([A-Za-z_$][\w$]*)\s*:/gm)].map(match=>match[1]);
  // The bridge intentionally exposes the frozen storage object by shorthand property.
  if(/^\s{2}storage\s*,/m.test(bridge))exposed.push("storage");
  const called=[...new Set([...renderer.matchAll(/window\.shekhDesktop\.([A-Za-z_$][\w$]*)/g)].map(match=>match[1]))];
  assert.ok(exposed.length>=50,"Expected the complete exposed desktop bridge");
  assert.deepEqual(called.filter(method=>!exposed.includes(method)),[],
    "Renderer must not call a method missing from the preload bridge");
});


test("staff mobile transfer requests defer IMEI assignment to owner approval",()=>{
  const renderer=read("index.html");
  const inventory=read("electron/inventory/service.cjs");
  const main=read("electron/main.cjs");
  assert.match(renderer,/sqliteTransferApproveImeiWrap/);
  assert.match(read("renderer/app-ui.js"),/data-transfer-assign-item/);
  assert.match(read("renderer/app-ui.js"),/Select exactly .* available IMEI/);
  assert.match(renderer,/Owner must assign the exact IMEIs before approval/);
  assert.match(renderer,/Enter the number of phones needed/);
  assert.match(inventory,/staff mobile requests must specify quantity only/i);
  assert.match(inventory,/Owner must assign exactly one unique available IMEI/);
  assert.match(main,/approveTransfer\(input\.token,input\.transferId,input\.deviceAssignments\)/);
});


test("staff GST invoices require and send the customer's state for correct IGST versus CGST/SGST",()=>{
  const renderer=read("index.html");
  assert.match(renderer,/id="swCustomerState"/);
  assert.match(renderer,/Object\.entries\(GST_STATE_CODES\)/);
  assert.match(renderer,/Select the customer state for a GST invoice/);
  assert.match(renderer,/customerStateCode,paymentMethod:byId\("swPayment"\)/);
});


test("automatic backup controls are exposed only through owner-authenticated desktop IPC",()=>{
  const renderer=read("index.html");
  const preload=read("electron/preload.cjs");
  const main=read("electron/main.cjs");
  assert.match(renderer,/Automatic Backup Status/);
  assert.match(renderer,/Configure Automatic Backups/);
  assert.match(renderer,/getAutomaticBackupStatus\(token\)/);
  assert.match(renderer,/configureAutomaticBackups\(\{token,retentionDays\}\)/);
  assert.match(renderer,/status\?\.durabilityWarning/);
  assert.match(renderer,/legacyPlaintextBackupCount/);
  assert.match(renderer,/formatAutomaticBackupStatus\(status/);
  assert.match(preload,/database:get-backup-status/);
  assert.match(preload,/database:configure-backups/);
  assert.match(main,/handleTrusted\("database:get-backup-status"/);
  assert.match(main,/handleTrusted\("database:configure-backups"/);
  assert.match(main,/auth\.requireOwner\(token\)/);
  assert.match(main,/auth\.requireOwner\(input\?\.token\)/);
  assert.match(main,/\[7,14,30,60,90,180,365\]/);
  assert.match(main,/desktop-backup-settings/);
});


test("normalized SQLite invoice details remain read-only and can print a saved invoice",()=>{
  const renderer=read("index.html");
  assert.match(renderer,/id='sqlitePrintInvoice'/);
  assert.match(renderer,/function printSqliteInvoice\(sale,items,taxSummary\)/);
  assert.match(renderer,/printSqliteInvoice\(s,result\.items,taxSummary\)/);
  assert.match(renderer,/getSaleDetails\(\{token:window\.shekhDesktopSession\.token,saleId\}\)/);
  assert.match(renderer,/win\.onload=\(\)=>win\.print\(\)/);
  assert.match(renderer,/window\.print\(\)/);
});


test("normalized multi-line Purchase supports product barcode selection and mobile IMEI scanning",()=>{
  const renderer=read("renderer/app-ui.js");
  const markup=read("index.html");
  assert.match(markup,/id="sqlitePurchaseLines"/);
  assert.match(markup,/id="sqlitePurchaseAddLine"/);
  assert.match(renderer,/row\.querySelector\("\[data-line-scan\]"\)/);
  assert.match(renderer,/Product barcode not found in the active catalogue/);
  assert.match(renderer,/Select a mobile product on this line before scanning a new IMEI/);
  assert.match(renderer,/imeiField\.value=\[\.\.\.existing,code\]\.join/);
});


test("product cards label mobile, accessory and other product types accurately",()=>{
  const renderer=read("index.html");
  assert.match(renderer,/p\.type==="accessory"\?"Accessory":"Other"/);
  assert.match(renderer,/kindIcon=mobile\?"📱":p\.type==="accessory"\?"🎧":"📦"/);
});

 
test("staff sale completion and read-only history provide scoped invoice printing",()=>{
  const renderer=read("index.html");
  assert.match(renderer,/function showStaffInvoice\(detail,target\)/);
  assert.match(renderer,/getSaleDetails\(\{token:staffToken,saleId:result\.saleId\}\)/);
  assert.match(renderer,/printSqliteInvoice\(sale,items,taxSummary\)/);
  assert.match(renderer,/View \/ Print/);
});


test("normalized customer returns require and send good-versus-damaged condition",()=>{
  const renderer=read("index.html");
  const commerce=read("electron/commerce/service.cjs");
  const migration=read("electron/database/migrations/022_damaged_customer_returns.sql");
  assert.match(renderer,/id="sqliteReturnCondition"/);
  assert.match(renderer,/condition:\$\("sqliteReturnCondition"\)\.value/);
  assert.match(commerce,/item_condition='damaged'/);
  assert.match(commerce,/Customer return damaged:/);
  assert.match(commerce,/status='damaged',location_id=NULL/);
  assert.match(migration,/item_condition TEXT NOT NULL DEFAULT 'good'/);
  assert.match(migration,/sale_return_item_id/);
});


test("normalized invoice details show returned good and damaged quantities",()=>{
  const renderer=read("index.html");
  const commerce=read("electron/commerce/service.cjs");
  assert.match(renderer,/Returned Good \/ Damaged/);
  assert.match(renderer,/returned_good_quantity/);
  assert.match(renderer,/returned_damaged_quantity/);
  assert.match(commerce,/AS returned_damaged_quantity/);
});


test("approved dashboard uses normalized SQLite summaries and daily profit without changing its layout",()=>{
  const renderer=read("index.html");
  const commerce=read("electron/commerce/service.cjs");
  assert.match(renderer,/function refreshNormalizedDashboardSummary\(\)/);
  assert.match(renderer,/getDashboardSummary\(\{token,filters:\{from,to:day,locationId\}\}\)/);
  assert.match(renderer,/Damage loss \(separate\)/);
  assert.match(renderer,/summary\.dailyProfit/);
  assert.match(commerce,/dailyProfit=db\.prepare/);
  assert.match(commerce,/const summary=\{from,to,locationId,totals,dailySales,topProducts,recentSales,inventory\}/);
  assert.match(commerce,/summary\.dailyProfit=dailyProfit/);
});


test("Windows sales history shows only normalized SQLite invoices and filters their totals",()=>{
  const renderer=read("index.html");
  assert.ok(renderer.includes("body.ss-desktop-mode #salesHistory > .panel:first-of-type,body.ss-desktop-mode #salesHistory > #invoicePreview{display:none!important}"));
  assert.match(renderer,/body\.ss-desktop-mode #salesHistory > #invoicePreview\{display:none!important\}/);
  assert.match(renderer,/id="sqliteSalesSearch"[^>]*data-ui-event="input"[^>]*data-ui-action="renderSqliteSalesHistory"/);
  assert.match(renderer,/getSalesHistory\(\{token,filters\}\)/);
  assert.match(renderer,/filtered\.reduce\(\(sum,row\)=>sum\+Number\(row\.total_minor\|\|0\)\/100,0\)/);
  assert.match(renderer,/Records are read-only to protect completed sales/);
});


test("Windows invoice history respects the selected shop and godown-wide view",()=>{
  const renderer=read("index.html");
  assert.match(renderer,/if\(!isGodownView\(\)\)\{[\s\S]*filters\.locationId=selectedLocation\.id;/);
  assert.match(renderer,/getSalesHistory\(\{token,filters\}\)/);
  assert.match(renderer,/Select a valid active shop to view its invoices/);
});


test("staff workspace exposes only assigned-shop sales and owner-approved transfer requests",()=>{
  const renderer=read("index.html");
  const start=renderer.indexOf("function createStaffWorkspace(");
  const end=renderer.indexOf("function bindSqliteBackupControls(",start);
  assert.ok(start>=0&&end>start,"Staff workspace boundaries must remain identifiable.");
  const workspace=renderer.slice(start,end);
  for(const method of ["createPurchase","createReplacement","createStockOut","createStockAdjustment","recordSupplierPayment","createPurchaseReturn","createCatalogCategory","createLocation","createProductWithOpeningStock"]){
    assert.equal(workspace.includes("window.shekhDesktop."+method+"("),false,method+" must not be exposed in the staff workspace.");
  }
  assert.equal(workspace.includes("window.shekhDesktop.createSale("),true);
  assert.equal(workspace.includes("window.shekhDesktop.createTransfer("),true);
  assert.equal(workspace.includes("window.shekhDesktop.getInventoryOverview("),true);
});

test("Electron window and privileged IPC retain trusted-frame and navigation boundaries",()=>{
  const main=read("electron/main.cjs");
  const renderer=read("index.html");
  const preload=read("electron/preload.cjs");
  assert.match(main,/event\.senderFrame\s*===\s*event\.sender\.mainFrame\s*&&\s*\(event\.senderFrame\?\.url\s*===\s*trustedAppUrl\s*\|\|\s*event\.senderFrame\?\.url\s*===\s*clientSetupUrl\)/);
  const adapter=read("electron/host/command-dispatcher.cjs");
  assert.match(main,/createElectronCommandAdapter\(\{/);
  assert.match(adapter,/if \(!isTrustedAppFrame\(event\)\) throw new Error\("Untrusted application frame\."/);
  assert.match(main,/setWindowOpenHandler\(\(\{ url \}\) => url === "about:blank"/);
  assert.match(main,/const allowedAppUrls\s*=\s*new Set\(\[/);
  assert.match(main,/will-navigate",\s*\(event, targetUrl\) => \{\s*if \(!allowedAppUrls\.has\(targetUrl\)\) event\.preventDefault\(\);/);
  assert.match(main,/will-attach-webview", event => event\.preventDefault\(\)/);
  assert.match(main,/nodeIntegration: false,\s*contextIsolation: true,\s*sandbox: true/);
  assert.match(preload,/contextBridge\.exposeInMainWorld\("shekhDesktop"/);
  assert.match(renderer,/default-src 'self'/);
  assert.match(renderer,/object-src 'none'/);
  assert.match(renderer,/base-uri 'self'/);
  assert.match(renderer,/frame-src 'none'/);
  assert.match(renderer,/connect-src 'self'/);
});


test("damage form blocks concurrent submissions and sends a stable idempotency key",()=>{
  const renderer=read("index.html");
  const start=renderer.indexOf("async function bindNormalizedDamage()");
  const end=renderer.indexOf("async function syncSqliteReplacementFields()",start);
  assert.ok(start>=0&&end>start,"Damage form handler boundaries must remain identifiable.");
  const handler=renderer.slice(start,end);
  assert.ok(handler.includes("let submitting=false"));
  assert.ok(handler.includes("if(submitting)return;submitting=true"));
  assert.ok(handler.indexOf("submitting=true")<handler.indexOf("getProducts({token})"),"submission lock must be set before awaiting product data");
  assert.ok(handler.includes("idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID()))"));
  assert.ok(handler.includes("finally{submitting=false;if(button)button.disabled=false;}"));
});
