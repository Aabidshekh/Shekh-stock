const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const preload = fs.readFileSync(path.join(root, "electron/preload.cjs"), "utf8");
const main = fs.readFileSync(path.join(root, "electron/main.cjs"), "utf8");
const inventoryTransactions = fs.readFileSync(path.join(root, "electron/ipc/inventory-transactions.cjs"), "utf8");
const trustedRegistrationSource = main + "\n" + inventoryTransactions;

function collect(source, expression) {
  return [...source.matchAll(expression)].map(match => match[1]);
}

test("every preload IPC channel has exactly one matching main-process handler", () => {
  const invokeChannels = collect(preload, /ipcRenderer\.invoke\(["']([^"']+)["']/g);
  const syncChannels = collect(preload, /ipcRenderer\.sendSync\(["']([^"']+)["']/g);
  const exposed = [...new Set([...invokeChannels, ...syncChannels])];
  const trustedHandlers = collect(trustedRegistrationSource, /handleTrusted\(["']([^"']+)["']/g);
  const eventHandlers = collect(main, /ipcMain\.on\(["']([^"']+)["']/g);
  const directHandlers = collect(main, /ipcMain\.handle\(["']([^"']+)["']/g);
  const registered = [...trustedHandlers, ...eventHandlers, ...directHandlers];

  assert.equal(new Set(registered).size, registered.length,
    "main process must not register duplicate IPC handlers");
  assert.deepEqual(
    exposed.slice().sort(),
    registered.slice().sort(),
    "preload and main-process IPC channel sets must match exactly"
  );
  assert.equal(invokeChannels.length, 98, "unexpected change to privileged invoke surface");
  assert.ok(invokeChannels.includes("suppliers:batches"), "supplier batch history must use its explicit preload IPC channel");
  assert.ok(trustedHandlers.includes("suppliers:batches"), "supplier batch history must be registered through the trusted handler wrapper");
  assert.equal(new Set(syncChannels).size, 5, "unexpected change to unique synchronous storage channels");
});

test("all invoke channels go through the trusted-frame handler wrapper", () => {
  const invokeChannels = new Set(collect(preload, /ipcRenderer\.invoke\(["']([^"']+)["']/g));
  const trustedHandlers = new Set(collect(trustedRegistrationSource, /handleTrusted\(["']([^"']+)["']/g));
  const setupHandlers = new Set(collect(main, /ipcMain\.handle\(["']([^"']+)["']/g));
  for (const channel of invokeChannels) {
    assert.ok(trustedHandlers.has(channel) || setupHandlers.has(channel), channel + " must use a trusted main-process handler");
  }
  assert.match(main, /event\.senderFrame\s*===\s*event\.sender\.mainFrame/);
  assert.match(main, /event\.senderFrame\?\.url\s*===\s*trustedAppUrl/);
});

test("synchronous renderer storage channels are explicitly handled and bounded", () => {
  const syncChannels = new Set(collect(preload, /ipcRenderer\.sendSync\(["']([^"']+)["']/g));
  const eventHandlers = new Set(collect(main, /ipcMain\.on\(["']([^"']+)["']/g));
  for (const channel of syncChannels) {
    assert.ok(eventHandlers.has(channel), channel + " must have an explicit event handler");
  }
  assert.match(main, /const legacyStorageKeys = new Set\(/);
  assert.match(main, /safeValue\.length > 25 \* 1024 \* 1024/);
  assert.match(main, /DELETE FROM app_kv WHERE key IN/);
});

test("legacy plaintext database removal is owner-gated and requires verified encrypted backups", () => {
  assert.match(main, /handleTrusted\(["']security:database:status["']/);
  assert.match(main, /handleTrusted\(["']security:legacy-database:remove["']/);
  assert.match(main, /verifyMigrationReceipt\(receipt,databaseKey\)/);
  assert.match(main, /verifyEncryptedDatabase\(receipt\.preMigrationBackupPath,databaseKey\)/);
  assert.match(main, /sourceDigest !== receipt\.sourceSha256/);
  assert.match(main, /Delete plaintext copy/);
});
