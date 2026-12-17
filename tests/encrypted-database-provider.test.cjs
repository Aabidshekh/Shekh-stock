const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const PlainDatabase = require("better-sqlite3-multiple-ciphers");
const { openEncryptedDatabase, SCHEMA_VERSION } = require("../electron/database/database.cjs");
const { verifyEncryptedDatabase, backupEncryptedDatabase } = require("../electron/security/encrypted-sqlite.cjs");

async function withTempDirectory(fn) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-production-encrypted-"));
  try { return await fn(directory); }
  finally { await fs.rm(directory, { recursive:true, force:true, maxRetries:10, retryDelay:100 }); }
}

test("production database provider creates and reopens a fully encrypted schema v32 database", async () => {
  await withTempDirectory(async directory => {
    const databasePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const key = crypto.randomBytes(32);
    const opened = openEncryptedDatabase(directory, { key, databasePath });
    assert.equal(opened.encrypted, true);
    assert.equal(opened.schemaVersion, SCHEMA_VERSION);
    assert.equal(opened.schemaVersion, 32);
    assert.equal(opened.db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get().version, 32);
    opened.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("encryption-probe", "protected");
    opened.close();

    const bytes = await fs.readFile(databasePath);
    assert.notEqual(bytes.subarray(0,16).toString("binary"), "SQLite format 3\\0");
    assert.equal(await verifyEncryptedDatabase(databasePath, key), true);

    const reopened = openEncryptedDatabase(directory, { key, databasePath });
    assert.equal(reopened.db.prepare("SELECT value FROM app_kv WHERE key='encryption-probe'").get().value, "protected");
    reopened.close();
    key.fill(0);
  });
});

test("production encrypted database provider rejects wrong keys and never falls back to plaintext", async () => {
  await withTempDirectory(async directory => {
    const databasePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const key = crypto.randomBytes(32);
    const wrongKey = crypto.randomBytes(32);
    const opened = openEncryptedDatabase(directory, { key, databasePath });
    opened.close();

    assert.throws(() => openEncryptedDatabase(directory, { key:wrongKey, databasePath }));
    const plain = new PlainDatabase(databasePath, { readonly:true, fileMustExist:true });
    try { assert.throws(() => plain.prepare("SELECT name FROM sqlite_master").all()); }
    finally { plain.close(); }
    key.fill(0);
    wrongKey.fill(0);
  });
});

test("production database backup wrapper creates an encrypted backup", async () => {
  await withTempDirectory(async directory => {
    const databasePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const backupPath = path.join(directory, "backups", "manual.sqlite");
    const key = crypto.randomBytes(32);
    const opened = openEncryptedDatabase(directory, { key, databasePath });
    opened.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("backup-probe", "safe");
    const result = await opened.backup(backupPath);
    assert.equal(result.success, true);
    assert.equal(await verifyEncryptedDatabase(backupPath, key), true);
    const backupBytes = await fs.readFile(backupPath);
    assert.notEqual(backupBytes.subarray(0,16).toString("binary"), "SQLite format 3\\0");
    opened.close();
    key.fill(0);
  });
});

test("encrypted backup failure removes its partial database and all SQLite sidecars", async () => {
  await withTempDirectory(async directory => {
    const databasePath = path.join(directory,"shekh-stock.encrypted.sqlite");
    const backupPath = path.join(directory,"backups","manual.sqlite");
    const key = crypto.randomBytes(32);
    const opened = openEncryptedDatabase(directory,{key,databasePath});
    opened.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("backup-failure-proof","preserved");
    const fileSystem = {
      ...fs,
      async rename(){
        const error = new Error("simulated disk full during backup publish");
        error.code = "ENOSPC";
        throw error;
      }
    };
    await assert.rejects(
      backupEncryptedDatabase({database:opened.db,key,destinationPath:backupPath,fileSystem}),
      error=>error.code==="ENOSPC"
    );
    const backupDirectory = path.dirname(backupPath);
    const leftovers = await fs.readdir(backupDirectory).catch(error=>error.code==="ENOENT"?[]:Promise.reject(error));
    assert.deepEqual(leftovers,[]);
    assert.equal(opened.db.prepare("SELECT value FROM app_kv WHERE key='backup-failure-proof'").get().value,"preserved");
    opened.close();
    key.fill(0);
  });
});

test("encrypted provider refuses an existing plaintext database instead of opening or replacing it", async () => {
  await withTempDirectory(async directory => {
    const databasePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const key = crypto.randomBytes(32);
    const legacy = new PlainDatabase(databasePath);
    legacy.exec("CREATE TABLE legacy_probe(value TEXT); INSERT INTO legacy_probe VALUES ('keep-me');");
    legacy.close();
    const before = await fs.readFile(databasePath);

    assert.throws(() => openEncryptedDatabase(directory, { key, databasePath }));
    assert.deepEqual(await fs.readFile(databasePath), before);
    key.fill(0);
  });
});

function content(value) {
    const iterate =
      typeof value === "string" ? undefined : value?.[iteratorKey];
    if (typeof iterate !== "function") {
      return emitBlock(value);
    }

    // Reuse the method from a potentially stateful getter, with its original
    // receiver. The for-of loop closes the iterator if the host rejects a block.
    const blocks = { [iteratorKey]: () => apply(iterate, value, []) };
    for (const block of blocks) {
      emitBlock(block);
    }
  }