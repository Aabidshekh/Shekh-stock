const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { fork } = require("node:child_process");
const PlainDatabase = require("better-sqlite3");
const { openEncrypted, verifyEncryptedDatabase } = require("./encrypted-backup.cjs");
const { encryptPlaintextDatabaseCopy, cleanupOrphanedMigrationStaging } = require("./plaintext-migration.cjs");
const { openDatabase, SCHEMA_VERSION } = require("../electron/database/database.cjs");

async function withTempDirectory(fn) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-migration-"));
  try { return await fn(directory); }
  finally {
    for (let attempt=0; ; attempt++) {
      try { await fs.rm(directory, { recursive:true, force:true, maxRetries:10, retryDelay:100 }); break; }
      catch (error) {
        if (!["EBUSY","EPERM","ENOTEMPTY"].includes(error.code) || attempt >= 5) throw error;
        await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
      }
    }
  }
}

function createPlainDatabase(filePath) {
  const db = new PlainDatabase(filePath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY);
    INSERT INTO schema_migrations(version) VALUES (29);
    CREATE TABLE products(id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE);
    CREATE TABLE batches(id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL);
    CREATE TABLE migration_sequence(id INTEGER PRIMARY KEY AUTOINCREMENT, value TEXT NOT NULL);
    CREATE INDEX idx_batches_product ON batches(product_id);
    CREATE TRIGGER batches_quantity_guard BEFORE UPDATE OF quantity ON batches
      WHEN NEW.quantity < 0 BEGIN SELECT RAISE(ABORT, 'negative quantity'); END;
  `);
  db.prepare("INSERT INTO products(sku) VALUES (?)").run("MIGRATE-IMEI-001");
  db.prepare("INSERT INTO batches(product_id,quantity) VALUES (1,12)").run();
  db.prepare("INSERT INTO migration_sequence(value) VALUES (?), (?), (?)").run("one", "two", "three");
  db.prepare("DELETE FROM migration_sequence WHERE id = 3").run();
  return db;
}

test("plaintext v29 database is copied, encrypted and retains schema/data without changing source", async () => {
  await withTempDirectory(async directory => {
    const sourcePath = path.join(directory, "existing-plaintext.sqlite");
    const destinationPath = path.join(directory, "encrypted", "shekh-stock.sqlite");
    const key = crypto.randomBytes(32);
    const source = createPlainDatabase(sourcePath);
    source.close();
    const sourceBefore = await fs.readFile(sourcePath);

    const result = await encryptPlaintextDatabaseCopy({ sourcePath, destinationPath, key });
    assert.equal(result.success, true);
    assert.equal(await verifyEncryptedDatabase(destinationPath, key), true);

    const sourceBytes = await fs.readFile(sourcePath);
    assert.deepEqual(sourceBytes, sourceBefore, "original plaintext database bytes must remain unchanged");
    assert.equal(sourceBytes.subarray(0,16).toString("binary"), "SQLite format 3\0");
    const encryptedBytes = await fs.readFile(destinationPath);
    assert.notEqual(encryptedBytes.subarray(0,16).toString("binary"), "SQLite format 3\0");

    const encrypted = openEncrypted(destinationPath, key, { fileMustExist:true });
    assert.equal(encrypted.prepare("SELECT MAX(version) AS version FROM schema_migrations").get().version, 29);
    assert.equal(encrypted.prepare("SELECT sku FROM products").get().sku, "MIGRATE-IMEI-001");
    assert.equal(encrypted.prepare("SELECT quantity FROM batches").get().quantity, 12);
    assert.equal(encrypted.prepare("SELECT seq FROM sqlite_sequence WHERE name='migration_sequence'").get().seq, 3);
    assert.equal(encrypted.prepare("INSERT INTO migration_sequence(value) VALUES ('four')").run().lastInsertRowid, 4);
    assert.equal(encrypted.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_batches_product'").get().name, "idx_batches_product");
    assert.equal(encrypted.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name='batches_quantity_guard'").get().name, "batches_quantity_guard");
    assert.throws(() => encrypted.prepare("UPDATE batches SET quantity=-1 WHERE id=1").run(), /negative quantity/i);
    encrypted.close();
    key.fill(0);
  });
});


test("full production schema v33 survives encrypted migration with every table row count", async () => {
  await withTempDirectory(async directory => {
    const userData = path.join(directory, "profile");
    const opened = openDatabase(userData);
    const sourcePath = opened.databasePath;
    const source = opened.db;
    assert.equal(opened.schemaVersion, SCHEMA_VERSION);
    assert.equal(SCHEMA_VERSION, 33);

    const schemaSnapshot = source.prepare(
      "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name"
    ).all();
    const tableNames = source.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all().map(row => row.name);
    const rowCounts = tableNames.map(name => {
      const safeName = '"' + name.replace(/"/g, '""') + '"';
      return [name, source.prepare("SELECT COUNT(*) AS count FROM " + safeName).get().count];
    });
    opened.close();

    const destinationPath = path.join(directory, "encrypted", "shekh-stock.sqlite");
    const key = crypto.randomBytes(32);
    await encryptPlaintextDatabaseCopy({ sourcePath, destinationPath, key });

    const encrypted = openEncrypted(destinationPath, key, { readonly:true, fileMustExist:true });
    const migratedSchema = encrypted.prepare(
      "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name"
    ).all();
    assert.deepEqual(migratedSchema, schemaSnapshot);
    const migratedCounts = tableNames.map(name => {
      const safeName = '"' + name.replace(/"/g, '""') + '"';
      return [name, encrypted.prepare("SELECT COUNT(*) AS count FROM " + safeName).get().count];
    });
    assert.deepEqual(migratedCounts, rowCounts);
    assert.equal(encrypted.prepare("SELECT MAX(version) AS version FROM schema_migrations").get().version, 33);
    encrypted.close();
    key.fill(0);
  });
});

test("migration refuses to overwrite destination and preserves original plaintext database", async () => {
  await withTempDirectory(async directory => {
    const sourcePath = path.join(directory, "source.sqlite");
    const destinationPath = path.join(directory, "already-exists.sqlite");
    const key = crypto.randomBytes(32);
    const source = createPlainDatabase(sourcePath);
    source.close();
    await fs.writeFile(destinationPath, "keep-existing");

    await assert.rejects(
      encryptPlaintextDatabaseCopy({ sourcePath, destinationPath, key }),
      /already exists/i
    );
    assert.equal(await fs.readFile(destinationPath, "utf8"), "keep-existing");
    assert.equal((await fs.readFile(sourcePath)).subarray(0,16).toString("binary"), "SQLite format 3\0");
    key.fill(0);
  });
});

test("interrupted migration removes staging file and leaves source untouched", async () => {
  await withTempDirectory(async directory => {
    const sourcePath = path.join(directory, "source.sqlite");
    const destinationPath = path.join(directory, "encrypted.sqlite");
    const key = crypto.randomBytes(32);
    const source = createPlainDatabase(sourcePath);
    source.close();
    const failingFileSystem = {
      ...fs,
      async rename(from, to) {
        if (to === destinationPath) throw new Error("simulated atomic rename failure");
        return fs.rename(from, to);
      }
    };
    await assert.rejects(
      encryptPlaintextDatabaseCopy({ sourcePath, destinationPath, key, fileSystem:failingFileSystem }),
      /simulated atomic rename failure/
    );
    assert.equal((await fs.readFile(sourcePath)).subarray(0,16).toString("binary"), "SQLite format 3\0");
    await assert.rejects(fs.access(destinationPath));
    const leftovers = (await fs.readdir(directory)).filter(name =>
      name.includes(".migration-staging-") || name.includes(".migration-candidate-")
    );
    assert.deepEqual(leftovers, []);
    key.fill(0);
  });
});



test("hard process interruption leaves only an encrypted candidate that startup cleanup removes", async () => {
  await withTempDirectory(async directory => {
    const sourcePath = path.join(directory, "existing-plaintext.sqlite");
    const destinationPath = path.join(directory, "encrypted", "shekh-stock.sqlite");
    const key = crypto.randomBytes(32);
    const source = createPlainDatabase(sourcePath);
    source.close();
    const sourceBefore = await fs.readFile(sourcePath);
    await fs.mkdir(path.dirname(destinationPath), { recursive:true });

    const workerPath = path.join(directory, "migration-crash-worker.cjs");
    const migrationModule = require.resolve("./plaintext-migration.cjs");
    const workerSource = `
      const { encryptPlaintextDatabaseCopy } = require(${JSON.stringify(migrationModule)});
      encryptPlaintextDatabaseCopy({
        sourcePath: process.argv[2],
        destinationPath: process.argv[3],
        key: Buffer.from(process.argv[4], "hex"),
        onEncryptedCandidateReady: async ({ candidatePath }) => {
          process.send({ candidatePath });
          await new Promise(() => {});
        }
      }).catch(error => {
        if (process.send) process.send({ error: error.message });
        process.exitCode = 1;
      });
    `;
    await fs.writeFile(workerPath, workerSource, "utf8");

    const child = fork(workerPath, [sourcePath, destinationPath, key.toString("hex")], {
      stdio:["ignore","ignore","ignore","ipc"]
    });
    const candidatePath = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("Migration crash worker did not reach the encrypted-candidate checkpoint."));
      }, 15000);
      child.once("error", error => { clearTimeout(timeout); reject(error); });
      child.on("message", message => {
        if (message?.candidatePath) {
          clearTimeout(timeout);
          resolve(message.candidatePath);
        } else if (message?.error) {
          clearTimeout(timeout);
          reject(new Error(message.error));
        }
      });
      child.once("exit", code => {
        if (code !== null) {
          clearTimeout(timeout);
          reject(new Error("Migration worker exited before reaching the encrypted-candidate checkpoint."));
        }
      });
    });

    const candidateBytes = await fs.readFile(candidatePath);
    assert.notEqual(candidateBytes.subarray(0,16).toString("binary"), "SQLite format 3\\0");
    child.kill("SIGKILL");
    await new Promise(resolve => child.once("exit", resolve));

    const removed = await cleanupOrphanedMigrationStaging({ destinationPath });
    assert.equal(removed, 1);
    await assert.rejects(fs.access(candidatePath));
    assert.deepEqual(await fs.readFile(sourcePath), sourceBefore);
    assert.equal((await fs.readdir(directory)).includes("existing-plaintext.sqlite"), true);
    key.fill(0);
  });
});

test("startup cleanup removes recognized legacy plaintext staging files and encrypted migration candidates", async () => {
  await withTempDirectory(async directory => {
    const destinationPath = path.join(directory, "shekh-stock.sqlite");
    const orphan = destinationPath + ".migration-staging-550e8400-e29b-41d4-a716-446655440000";
    const unrelated = destinationPath + ".migration-staging-not-a-uuid";
    const orphanJournal = orphan + "-journal";
    const orphanWal = orphan + "-wal";
    const encryptedCandidate = destinationPath + ".migration-candidate-550e8400-e29b-41d4-a716-446655440001";
    const encryptedCandidateWal = encryptedCandidate + "-wal";
    const sidecarOnly = destinationPath + ".migration-candidate-550e8400-e29b-41d4-a716-446655440002-shm";
    const unrelatedBackup = path.join(directory, "before-migration.sqlite");
    await fs.writeFile(orphan, "possibly-plaintext-staging");
    await fs.writeFile(orphanJournal, "orphan rollback journal");
    await fs.writeFile(orphanWal, "orphan WAL");
    await fs.writeFile(encryptedCandidate, "encrypted candidate bytes");
    await fs.writeFile(encryptedCandidateWal, "candidate WAL");
    await fs.writeFile(sidecarOnly, "orphan sidecar without main candidate");
    await fs.writeFile(unrelated, "leave-malformed-name-alone");
    await fs.writeFile(unrelatedBackup, "leave-backup-alone");

    const removed = await cleanupOrphanedMigrationStaging({ destinationPath });
    assert.equal(removed, 2);
    await assert.rejects(fs.access(orphan));
    await assert.rejects(fs.access(orphanJournal));
    await assert.rejects(fs.access(orphanWal));
    await assert.rejects(fs.access(encryptedCandidate));
    await assert.rejects(fs.access(encryptedCandidateWal));
    await assert.rejects(fs.access(sidecarOnly));
    assert.equal(await fs.readFile(unrelated, "utf8"), "leave-malformed-name-alone");
    assert.equal(await fs.readFile(unrelatedBackup, "utf8"), "leave-backup-alone");
  });
});
