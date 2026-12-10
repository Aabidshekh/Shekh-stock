const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { app } = require("electron");
const {
  openEncrypted,
  verifyEncryptedDatabase,
  backupEncryptedDatabase,
  restoreEncryptedDatabaseFile
} = require("./encrypted-backup.cjs");
const { wrapDatabaseKey, unwrapDatabaseKey } = require("./recovery-key.cjs");

async function run() {
  if (process.platform !== "win32") throw new Error("This native-module smoke test must run on Windows.");
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-electron-cipher-"));
  const key = crypto.randomBytes(32);
  const wrongKey = crypto.randomBytes(32);
  try {
    const sourcePath = path.join(directory, "source.sqlite");
    const backupPath = path.join(directory, "backup.sqlite");
    const restoredPath = path.join(directory, "restored.sqlite");

    const db = openEncrypted(sourcePath, key);
    db.pragma("journal_mode = WAL");
    db.exec("CREATE TABLE smoke (id INTEGER PRIMARY KEY, value TEXT NOT NULL)");
    db.prepare("INSERT INTO smoke(value) VALUES (?)").run("Electron native addon encryption test");
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM smoke").get().n, 1);

    await backupEncryptedDatabase({ database:db, key, destinationPath:backupPath });
    db.close();

    assert.equal(await verifyEncryptedDatabase(backupPath, key), true);
    assert.equal(await verifyEncryptedDatabase(backupPath, wrongKey), false);
    await restoreEncryptedDatabaseFile({
      sourcePath:backupPath,
      destinationPath:restoredPath,
      key
    });

    const restored = openEncrypted(restoredPath, key, { readonly:true, fileMustExist:true });
    assert.equal(restored.prepare("SELECT value FROM smoke").get().value,
      "Electron native addon encryption test");
    restored.close();

    const { recoveryCode, record } = wrapDatabaseKey(key);
    const recoveredKey = unwrapDatabaseKey(record, recoveryCode);
    assert.deepEqual(recoveredKey, key);
    recoveredKey.fill(0);
    process.stdout.write("Electron 45 encrypted SQLite native module, backup/restore and recovery smoke test passed.\n");
  } finally {
    key.fill(0);
    wrongKey.fill(0);
    await fs.rm(directory, { recursive:true, force:true });
  }
}

app.whenReady().then(run).then(
  () => app.quit(),
  error => {
    process.stderr.write((error.stack || error.message || String(error)) + "\n");
    app.exit(1);
  }
);
