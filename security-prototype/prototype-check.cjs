const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const Database = require("better-sqlite3-multiple-ciphers");

const CIPHER = "chacha20";
const openEncrypted = (filePath, key, options = {}) => {
  const db = new Database(filePath, options);
  try {
    db.pragma(`cipher = '${CIPHER}'`);
    db.key(key);
    return db;
  } catch (error) {
    try { db.close(); } catch {}
    throw error;
  }
};

function withTempDirectory(fn) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-crypto-"));
  try { return fn(directory); }
  finally { fs.rmSync(directory, { recursive:true, force:true }); }
}

async function withTempDirectoryAsync(fn) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-crypto-"));
  try { return await fn(directory); }
  finally { fs.rmSync(directory, { recursive:true, force:true }); }
}

test("encrypted SQLite database reopens with its 256-bit key and rejects a wrong key", () => {
  withTempDirectory(directory => {
    const filePath = path.join(directory, "encrypted.sqlite");
    const key = crypto.randomBytes(32);
    const wrongKey = crypto.randomBytes(32);

    const db = openEncrypted(filePath, key);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    db.exec("CREATE TABLE probe (id INTEGER PRIMARY KEY, value TEXT NOT NULL)");
    db.prepare("INSERT INTO probe(value) VALUES (?)").run("Shekh Stock encryption prototype");
    db.pragma("wal_checkpoint(TRUNCATE)");
    db.close();

    const header = fs.readFileSync(filePath).subarray(0, 16).toString("binary");
    assert.notEqual(header, "SQLite format 3\0", "database file must not expose the plaintext SQLite header");

    const reopened = openEncrypted(filePath, key, { fileMustExist:true });
    assert.equal(reopened.prepare("SELECT value FROM probe WHERE id=1").get().value,
      "Shekh Stock encryption prototype");
    reopened.close();

    const wrong = openEncrypted(filePath, wrongKey, { fileMustExist:true });
    try {
      assert.throws(() => wrong.prepare("SELECT value FROM probe").all());
    } finally {
      wrong.close();
    }
  });
});

test("encrypted WAL database recovers committed rows after a process-style reopen", () => {
  withTempDirectory(directory => {
    const filePath = path.join(directory, "wal.sqlite");
    const key = crypto.randomBytes(32);
    const db = openEncrypted(filePath, key);
    db.pragma("journal_mode = WAL");
    db.exec("CREATE TABLE events (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)");
    db.prepare("INSERT INTO events(payload) VALUES (?)").run("committed-before-checkpoint");
    // Close without an explicit checkpoint to exercise normal WAL recovery.
    db.close();

    const reopened = openEncrypted(filePath, key, { fileMustExist:true });
    assert.equal(reopened.prepare("SELECT payload FROM events").get().payload,
      "committed-before-checkpoint");
    reopened.close();
  });
});

test("SQLite backup API either preserves encryption or refuses safely without plaintext fallback", async () => {
  await withTempDirectoryAsync(async directory => {
    const sourcePath = path.join(directory, "source.sqlite");
    const backupPath = path.join(directory, "backup.sqlite");
    const key = crypto.randomBytes(32);
    const db = openEncrypted(sourcePath, key);
    db.pragma("journal_mode = WAL");
    db.exec("CREATE TABLE backup_probe (id INTEGER PRIMARY KEY, value TEXT NOT NULL)");
    db.prepare("INSERT INTO backup_probe(value) VALUES (?)").run("encrypted backup probe");

    let backupError = null;
    try {
      await db.backup(backupPath);
    } catch (error) {
      backupError = error;
    } finally {
      db.close();
    }

    if (backupError) {
      assert.match(backupError.message, /encrypted|not a database|notadb|cipher|backup/i,
        "backup API may refuse an encrypted-source/plaintext-destination operation, but should explain why");
      if (fs.existsSync(backupPath)) {
        const header = fs.readFileSync(backupPath).subarray(0, 16).toString("binary");
        assert.notEqual(header, "SQLite format 3\\0",
          "a refused encrypted backup must not leave a plaintext SQLite snapshot behind");
      }
      return;
    }

    assert.ok(fs.existsSync(backupPath), "successful backup must create a file");
    const header = fs.readFileSync(backupPath).subarray(0, 16).toString("binary");
    assert.notEqual(header, "SQLite format 3\\0",
      "backup API must not silently produce a plaintext SQLite database");

    const restored = openEncrypted(backupPath, key, { fileMustExist:true });
    assert.equal(restored.prepare("SELECT value FROM backup_probe").get().value,
      "encrypted backup probe");
    restored.close();

    const plaintext = new Database(backupPath, { readonly:true, fileMustExist:true });
    try {
      assert.throws(() => plaintext.prepare("SELECT name FROM sqlite_master").all(),
        "backup must not be readable as an ordinary plaintext SQLite database");
    } finally {
      plaintext.close();
    }
  });
});
