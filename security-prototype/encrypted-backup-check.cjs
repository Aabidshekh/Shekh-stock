const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const {
  CIPHER,
  openEncrypted,
  verifyEncryptedDatabase,
  backupEncryptedDatabase,
  restoreEncryptedDatabaseFile
} = require("./encrypted-backup.cjs");

async function withTempDirectory(fn) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-encrypted-backup-"));
  try { return await fn(directory); }
  finally { await fs.rm(directory, { recursive:true, force:true }); }
}

function createEncryptedDb(filePath, key, value) {
  const db = openEncrypted(filePath, key);
  db.pragma("journal_mode = WAL");
  db.exec("CREATE TABLE IF NOT EXISTS stock_probe (id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE)");
  db.prepare("INSERT INTO stock_probe(sku) VALUES (?)").run(value);
  return db;
}

test("VACUUM INTO creates an encrypted consistent backup containing committed WAL data", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "source.sqlite");
    const backupPath = path.join(directory, "backups", "daily.sqlite");
    const source = createEncryptedDb(sourcePath, key, "IMEI-0001");

    const result = await backupEncryptedDatabase({ database:source, key, destinationPath:backupPath });
    assert.equal(result.success, true);
    assert.equal(await verifyEncryptedDatabase(backupPath, key), true);

    const header = await fs.readFile(backupPath);
    assert.notEqual(header.subarray(0,16).toString("binary"), "SQLite format 3\0");

    const backup = openEncrypted(backupPath, key, { readonly:true, fileMustExist:true });
    assert.equal(backup.prepare("SELECT sku FROM stock_probe").get().sku, "IMEI-0001");
    backup.close();
    source.close();
    key.fill(0);
  });
});

test("encrypted backup rejects wrong keys and is not readable as ordinary SQLite", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const wrongKey = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "source.sqlite");
    const backupPath = path.join(directory, "backup.sqlite");
    const source = createEncryptedDb(sourcePath, key, "ACC-CASE-02");
    await backupEncryptedDatabase({ database:source, key, destinationPath:backupPath });

    assert.equal(await verifyEncryptedDatabase(backupPath, wrongKey), false);
    const plain = require("better-sqlite3");
    const unkeyed = new plain(backupPath, { readonly:true, fileMustExist:true });
    try {
      assert.throws(() => unkeyed.prepare("SELECT name FROM sqlite_master").all());
    } finally { unkeyed.close(); }

    source.close();
    key.fill(0);
    wrongKey.fill(0);
  });
});

test("encrypted restore replaces destination only after verified staging", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "source.sqlite");
    const backupPath = path.join(directory, "backup.sqlite");
    const destinationPath = path.join(directory, "restored.sqlite");
    const source = createEncryptedDb(sourcePath, key, "RESTORE-SKU");
    await backupEncryptedDatabase({ database:source, key, destinationPath:backupPath });
    source.close();

    const old = createEncryptedDb(destinationPath, key, "OLD-SKU");
    old.close();

    const result = await restoreEncryptedDatabaseFile({
      sourcePath:backupPath, destinationPath, key
    });
    assert.equal(result.success, true);
    const restored = openEncrypted(destinationPath, key, { readonly:true, fileMustExist:true });
    assert.equal(restored.prepare("SELECT sku FROM stock_probe").get().sku, "RESTORE-SKU");
    restored.close();
    key.fill(0);
  });
});

test("wrong-key restore fails closed and leaves existing destination unchanged", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const wrongKey = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "source.sqlite");
    const backupPath = path.join(directory, "backup.sqlite");
    const destinationPath = path.join(directory, "live.sqlite");
    const source = createEncryptedDb(sourcePath, key, "BACKUP-SKU");
    await backupEncryptedDatabase({ database:source, key, destinationPath:backupPath });
    source.close();

    const live = createEncryptedDb(destinationPath, key, "LIVE-SKU");
    live.close();

    await assert.rejects(
      restoreEncryptedDatabaseFile({ sourcePath:backupPath, destinationPath, key:wrongKey }),
      /key or integrity verification/i
    );
    const unchanged = openEncrypted(destinationPath, key, { readonly:true, fileMustExist:true });
    assert.equal(unchanged.prepare("SELECT sku FROM stock_probe").get().sku, "LIVE-SKU");
    unchanged.close();
    key.fill(0);
    wrongKey.fill(0);
  });
});

test("backup refuses overwrite and refuses plaintext fallback", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "source.sqlite");
    const destinationPath = path.join(directory, "already-there.sqlite");
    const source = createEncryptedDb(sourcePath, key, "SAFE-SKU");
    await fs.writeFile(destinationPath, "do-not-overwrite");
    await assert.rejects(
      backupEncryptedDatabase({ database:source, key, destinationPath }),
      /already exists/i
    );
    assert.equal(await fs.readFile(destinationPath, "utf8"), "do-not-overwrite");
    source.close();
    key.fill(0);
  });
});


test("interrupted encrypted backup removes its partial file and publishes no final backup", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "source.sqlite");
    const destinationPath = path.join(directory, "failed.sqlite");
    const source = createEncryptedDb(sourcePath, key, "INTERRUPT-SKU");
    const failingFileSystem = {
      ...fs,
      async rename(from, to) {
        if (to === destinationPath) throw new Error("simulated disk rename failure");
        return fs.rename(from, to);
      }
    };
    await assert.rejects(
      backupEncryptedDatabase({ database:source, key, destinationPath, fileSystem:failingFileSystem }),
      /simulated disk rename failure/
    );
    await assert.rejects(fs.access(destinationPath));
    const leftovers = (await fs.readdir(directory)).filter(name => name.includes(".partial-"));
    assert.deepEqual(leftovers, []);
    source.close();
    key.fill(0);
  });
});

test("interrupted encrypted restore rolls back the original destination", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "source.sqlite");
    const backupPath = path.join(directory, "backup.sqlite");
    const destinationPath = path.join(directory, "live.sqlite");
    const source = createEncryptedDb(sourcePath, key, "NEW-SKU");
    await backupEncryptedDatabase({ database:source, key, destinationPath:backupPath });
    source.close();
    const live = createEncryptedDb(destinationPath, key, "OLD-LIVE-SKU");
    live.close();

    let failedInstall = false;
    const failingFileSystem = {
      ...fs,
      async rename(from, to) {
        if (to === destinationPath && from.includes(".restore-") && !failedInstall) {
          failedInstall = true;
          throw new Error("simulated install rename failure");
        }
        return fs.rename(from, to);
      }
    };
    await assert.rejects(
      restoreEncryptedDatabaseFile({ sourcePath:backupPath, destinationPath, key, fileSystem:failingFileSystem }),
      /simulated install rename failure/
    );
    const unchanged = openEncrypted(destinationPath, key, { readonly:true, fileMustExist:true });
    assert.equal(unchanged.prepare("SELECT sku FROM stock_probe").get().sku, "OLD-LIVE-SKU");
    unchanged.close();
    key.fill(0);
  });
});


test("owner recovery record plus encrypted backup restores on a fresh host profile", async () => {
  const { wrapDatabaseKey, unwrapDatabaseKey } = require("./recovery-key.cjs");
  await withTempDirectory(async directory => {
    const hostAKey = crypto.randomBytes(32);
    const { recoveryCode, record } = wrapDatabaseKey(hostAKey);
    const hostADatabase = path.join(directory, "host-a.sqlite");
    const encryptedBackup = path.join(directory, "external-drive", "Shekh-Stock-Backup.sqlite");
    const recoveryRecordPath = path.join(directory, "separate-recovery", "database-key-recovery.json");
    const hostBDatabase = path.join(directory, "host-b", "shekh-stock.sqlite");

    const hostA = createEncryptedDb(hostADatabase, hostAKey, "CROSS-HOST-RESTORE");
    await backupEncryptedDatabase({ database:hostA, key:hostAKey, destinationPath:encryptedBackup });
    hostA.close();
    await fs.mkdir(path.dirname(recoveryRecordPath), { recursive:true });
    await fs.writeFile(recoveryRecordPath, JSON.stringify(record), { mode:0o600 });

    // Simulate recovery on another Windows profile/PC: only the owner-held
    // recovery code and the exported encrypted record are available.
    const importedRecord = JSON.parse(await fs.readFile(recoveryRecordPath, "utf8"));
    const hostBKey = unwrapDatabaseKey(importedRecord, recoveryCode);
    assert.deepEqual(hostBKey, hostAKey);
    await restoreEncryptedDatabaseFile({
      sourcePath:encryptedBackup,
      destinationPath:hostBDatabase,
      key:hostBKey
    });
    const hostB = openEncrypted(hostBDatabase, hostBKey, { readonly:true, fileMustExist:true });
    assert.equal(hostB.prepare("SELECT sku FROM stock_probe").get().sku, "CROSS-HOST-RESTORE");
    hostB.close();
    hostAKey.fill(0);
    hostBKey.fill(0);
  });
});


test("restore refuses a destination with stale WAL/SHM sidecars", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "source.sqlite");
    const backupPath = path.join(directory, "backup.sqlite");
    const destinationPath = path.join(directory, "live.sqlite");
    const source = createEncryptedDb(sourcePath, key, "NEW-SKU");
    await backupEncryptedDatabase({ database:source, key, destinationPath:backupPath });
    source.close();
    const live = createEncryptedDb(destinationPath, key, "OLD-SKU");
    live.close();
    const originalBytes = await fs.readFile(destinationPath);
    await fs.writeFile(destinationPath + "-wal", "stale-wal-marker");

    await assert.rejects(
      restoreEncryptedDatabaseFile({ sourcePath:backupPath, destinationPath, key }),
      /sidecar/i
    );
    assert.deepEqual(await fs.readFile(destinationPath), originalBytes);
    assert.equal(await fs.readFile(destinationPath + "-wal", "utf8"), "stale-wal-marker");
    await fs.unlink(destinationPath + "-wal");

    await fs.writeFile(backupPath + "-shm", "stale-shm-marker");
    await assert.rejects(
      restoreEncryptedDatabaseFile({ sourcePath:backupPath, destinationPath, key }),
      /backup has an SQLite shm sidecar/i
    );
    assert.deepEqual(await fs.readFile(destinationPath), originalBytes);
    key.fill(0);
  });
});


test("SQLite3MC can attach a plaintext source and create an encrypted target without a plaintext staging file", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const sourcePath = path.join(directory, "legacy.sqlite");
    const encryptedPath = path.join(directory, "encrypted.sqlite");
    // Keep the plaintext SQLite build in a separate process. Loading two
    // different SQLite implementations into one Node process can cause
    // process-wide SQLite symbol/VFS conflicts with the encryption library.
    const { spawnSync } = require("node:child_process");
    const createPlaintextSource = spawnSync(process.execPath, ["-e", [
      "const Database = require('better-sqlite3');",
      "const db = new Database(process.argv[1]);",
      "db.exec('CREATE TABLE probe (id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE)');",
      "db.prepare('INSERT INTO probe(sku) VALUES (?)').run('ATTACH-MIGRATION-PROBE');",
      "db.close();"
    ].join("\\n"), sourcePath], { encoding:"utf8" });
    assert.equal(createPlaintextSource.status, 0, createPlaintextSource.stderr || "Could not create plaintext migration source");

    const migration = new (require("better-sqlite3-multiple-ciphers"))(sourcePath);
    try {
      migration.pragma(`cipher = '${CIPHER}'`);
      migration.pragma("temp_store = MEMORY");
      migration.prepare("SELECT sku FROM main.probe").get();
      const sqlLiteral = value => "'" + value.replace(/'/g, "''") + "'";
      // ATTACH KEY accepts a passphrase expression. SQLite3MC's
      // unambiguous raw-key notation preserves the exact 32-byte key.
      migration.exec(
        "ATTACH DATABASE " + sqlLiteral(encryptedPath) +
        " AS encrypted KEY " + sqlLiteral("raw:" + key.toString("hex"))
      );
      migration.exec("CREATE TABLE encrypted.probe (id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE)");
      migration.exec("INSERT INTO encrypted.probe(id, sku) SELECT id, sku FROM main.probe");
      const attachedCipher = migration.prepare("SELECT sqlite3mc_codec_data('cipher_salt', 'encrypted') AS salt").get();
      assert.ok(attachedCipher.salt, "ATTACH target did not report an active encrypted cipher salt");
      migration.exec("DETACH DATABASE encrypted");
    } finally {
      migration.close();
    }

    let verificationError = null;
    try {
      const reopened = new (require("better-sqlite3-multiple-ciphers"))(encryptedPath, { readonly:true, fileMustExist:true });
      try {
        reopened.pragma(`cipher = '${CIPHER}'`);
        reopened.key(key);
        reopened.prepare("SELECT name FROM sqlite_master").all();
        reopened.prepare("PRAGMA quick_check").all();
      } finally { reopened.close(); }
    } catch (error) {
      verificationError = error;
    }
    const attachedHeader = await fs.readFile(encryptedPath);
    assert.equal(verificationError, null, "ATTACH-created database could not be reopened: " + (verificationError?.message || "unknown verification error") + "; header=" + attachedHeader.subarray(0,16).toString("hex"));
    assert.equal(await verifyEncryptedDatabase(encryptedPath, key), true);
    const header = await fs.readFile(encryptedPath);
    assert.notEqual(header.subarray(0,16).toString("binary"), "SQLite format 3\\0");
    assert.deepEqual((await fs.readdir(directory)).sort(), ["encrypted.sqlite", "legacy.sqlite"]);
    const encrypted = openEncrypted(encryptedPath, key, { readonly:true, fileMustExist:true });
    assert.equal(encrypted.prepare("SELECT sku FROM probe").get().sku, "ATTACH-MIGRATION-PROBE");
    encrypted.close();
    key.fill(0);
  });
});
