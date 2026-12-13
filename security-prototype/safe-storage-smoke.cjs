const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { app, safeStorage } = require("electron");
const { createDatabaseKeyStore, KEY_BYTES } = require("./key-store.cjs");
const { createDeviceCredentialStore } = require("../electron/security/device-credential-store.cjs");

async function run() {
  if (process.platform !== "win32") throw new Error("This smoke test must run on Windows.");
  if (await safeStorage.isAsyncEncryptionAvailable() !== true) {
    throw new Error("Electron async safeStorage is unavailable on this Windows runner.");
  }

  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-dpapi-"));
  const keyFilePath = path.join(directory, "database-key.json");
  try {
    const firstStore = createDatabaseKeyStore({
      safeStorage,
      keyFilePath,
      databaseExists:() => false
    });
    const firstKey = await firstStore.loadOrCreate();
    assert.equal(firstKey.length, KEY_BYTES);

    const recordBytes = fs.readFileSync(keyFilePath);
    assert.ok(!recordBytes.includes(Buffer.from(firstKey.toString("base64"))),
      "protected key file must not contain the raw key in base64");
    assert.ok(!recordBytes.includes(Buffer.from(firstKey.toString("hex"))),
      "protected key file must not contain the raw key in hex");

    const expected = Buffer.from(firstKey);
    firstKey.fill(0);
    const secondStore = createDatabaseKeyStore({
      safeStorage,
      keyFilePath,
      databaseExists:() => true
    });
    const reopenedKey = await secondStore.loadOrCreate();
    assert.deepEqual(reopenedKey, expected, "DPAPI must reopen the same key after a simulated restart");
    reopenedKey.fill(0);
    expected.fill(0);

    process.stdout.write("Electron async safeStorage / Windows DPAPI key-store round-trip passed.\n");
  } finally {
    fs.rmSync(directory, { recursive:true, force:true });
  }
}

app.whenReady().then(run).then(
  () => app.quit(),
  error => {
    process.stderr.write((error.stack || error.message || String(error)) + "\n");
    app.exit(1);
  }
);
