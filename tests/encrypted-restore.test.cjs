const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { openEncryptedDatabase, openDatabase } = require("../electron/database/database.cjs");
const { verifyEncryptedDatabase, assertNoSQLiteSidecars } = require("../electron/security/encrypted-sqlite.cjs");
const { restoreDatabaseFromBackup } = require("../electron/backup/restore.cjs");

async function withTempDirectory(fn) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-encrypted-restore-"));
  try { return await fn(directory); }
  finally { await fs.rm(directory, { recursive:true, force:true, maxRetries:10, retryDelay:100 }); }
}

function openForRestore(directory, key, activeName) {
  return openEncryptedDatabase(directory, {
    key,
    databasePath:path.join(directory, activeName)
  });
}


test("restore refuses a symlinked backup source before verifying or copying it", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activeName = "shekh-stock.encrypted.sqlite";
    const active = openForRestore(directory,key,activeName);
    active.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("symlink-restore-proof","keep-live");
    const targetPath=path.join(directory,"unrelated.sqlite");
    await fs.writeFile(targetPath,"unrelated file");
    const sourcePath=path.join(directory,"linked-backup.sqlite");
    try { await fs.symlink(targetPath,sourcePath); }
    catch(error){active.close();key.fill(0);if(error.code==="EPERM"||error.code==="ENOTSUP")return;throw error;}
    let verificationCalled=false;
    await assert.rejects(restoreDatabaseFromBackup({
      sourcePath,database:active,backupDirectory:path.join(directory,"backups"),key,
      verifyBackup:async()=>{verificationCalled=true;return true;}
    }),/regular file.*symbolic link/i);
    assert.equal(verificationCalled,false);
    assert.equal(active.db.open,true);
    assert.equal(active.db.prepare("SELECT value FROM app_kv WHERE key='symlink-restore-proof'").get().value,"keep-live");
    assert.equal(await fs.readFile(targetPath,"utf8"),"unrelated file");
    active.close();key.fill(0);
  });
});

test("production restore inspects, stages and installs an encrypted backup using the active key", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activeName = "shekh-stock.encrypted.sqlite";
    const activePath = path.join(directory, activeName);
    const backupDirectory = path.join(directory, "backups");
    const source = openForRestore(directory, key, activeName);
    source.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("restore-proof", "from-backup");
    const backupPath = path.join(backupDirectory, "known-good.sqlite");
    await source.backup(backupPath);
    source.close();

    const active = openForRestore(directory, key, activeName);
    active.db.prepare("UPDATE app_kv SET value=? WHERE key=?").run("old-live", "restore-proof");
    const result = await restoreDatabaseFromBackup({
      sourcePath:backupPath,
      database:active,
      backupDirectory,
      key,
      verifyBackup:filePath => verifyEncryptedDatabase(filePath, key),
      open:stagingDirectory => openForRestore(stagingDirectory, key, activeName)
    });

    assert.equal(result.success, true);
    assert.equal(result.restartRequired, true);
    assert.equal(await verifyEncryptedDatabase(activePath, key), true);
    assert.equal(await verifyEncryptedDatabase(result.preRestoreBackup, key), true);
    const restored = openForRestore(directory, key, activeName);
    assert.equal(restored.db.prepare("SELECT value FROM app_kv WHERE key='restore-proof'").get().value, "from-backup");
    restored.close();
    key.fill(0);
  });
});


test("legacy plaintext backup is converted to encrypted before restore without changing the original", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activeName = "shekh-stock.encrypted.sqlite";
    const activePath = path.join(directory,activeName);
    const backupDirectory = path.join(directory,"backups");
    const legacyDirectory = path.join(directory,"legacy-backups");
    await fs.mkdir(legacyDirectory,{recursive:true});
    const legacyPath = path.join(legacyDirectory,"old-automatic.sqlite");
    const legacy = openDatabase(legacyDirectory,{databasePath:legacyPath});
    legacy.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("legacy-restore-proof","from-plaintext-backup");
    legacy.db.pragma("wal_checkpoint(TRUNCATE)");
    legacy.db.pragma("journal_mode = DELETE");
    legacy.close();
    const originalBytes = await fs.readFile(legacyPath);

    const active = openForRestore(directory,key,activeName);
    active.db.prepare("INSERT OR REPLACE INTO app_kv(key,value) VALUES (?,?)").run("restore-live-proof","old-live");
    const dialog = { async showMessageBox(){ return { response:0 }; } };
    const result = await restoreDatabaseFromBackup({
      sourcePath:legacyPath,
      database:active,
      backupDirectory,
      key,
      dialog,
      verifyBackup:filePath=>verifyEncryptedDatabase(filePath,key),
      open:stagingDirectory=>openForRestore(stagingDirectory,key,activeName)
    });

    assert.equal(result.success,true);
    assert.ok(result.convertedLegacyBackupPath);
    assert.equal(await verifyEncryptedDatabase(result.convertedLegacyBackupPath,key),true);
    assert.equal(await verifyEncryptedDatabase(result.preRestoreBackup,key),true);
    assert.deepEqual(await fs.readFile(legacyPath),originalBytes);
    const restored = openForRestore(directory,key,activeName);
    assert.equal(restored.db.prepare("SELECT value FROM app_kv WHERE key='legacy-restore-proof'").get().value,"from-plaintext-backup");
    restored.close();
    key.fill(0);
  });
});


test("disk-full while staging a restore leaves the active encrypted database open and unchanged", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activeName = "shekh-stock.encrypted.sqlite";
    const activePath = path.join(directory,activeName);
    const backupPath = path.join(directory,"restore-source.encrypted.sqlite");
    const active = openForRestore(directory,key,activeName);
    active.db.prepare("INSERT OR REPLACE INTO app_kv(key,value) VALUES (?,?)").run("disk-full-restore-proof","live-data");
    await active.backup(backupPath);
    const fileSystem = {
      ...fs,
      async copyFile(_source,destination){
        await fs.writeFile(destination,Buffer.from("partial staged encrypted file"));
        const error = new Error("simulated disk full");
        error.code = "ENOSPC";
        throw error;
      }
    };

    await assert.rejects(
      restoreDatabaseFromBackup({
        sourcePath:backupPath,
        database:active,
        backupDirectory:path.join(directory,"backups"),
        key,
        fileSystem,
        verifyBackup:filePath=>verifyEncryptedDatabase(filePath,key),
        open:stagingDirectory=>openForRestore(stagingDirectory,key,activeName)
      }),
      error=>error.code==="ENOSPC"
    );
    assert.equal(active.db.open,true);
    assert.equal(active.db.prepare("SELECT value FROM app_kv WHERE key='disk-full-restore-proof'").get().value,"live-data");
    assert.equal(await verifyEncryptedDatabase(activePath,key),true);
    await assert.rejects(fs.access(path.join(directory,"security","restore-journal.json")));
    const leftovers = await fs.readdir(directory);
    assert.equal(leftovers.some(name=>name.startsWith(".shekh-stock-restore-")),false);
    active.close();
    key.fill(0);
  });
});

test("wrong-key encrypted restore leaves the active database unchanged", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const wrongKey = crypto.randomBytes(32);
    const activeName = "shekh-stock.encrypted.sqlite";
    const backupDirectory = path.join(directory, "backups");
    const source = openForRestore(directory, key, activeName);
    source.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("restore-proof", "backup-value");
    const backupPath = path.join(backupDirectory, "backup.sqlite");
    await source.backup(backupPath);
    source.close();

    const active = openForRestore(directory, key, activeName);
    active.db.prepare("UPDATE app_kv SET value=? WHERE key=?").run("live-value", "restore-proof");
    const before = await fs.readFile(activeName === "shekh-stock.encrypted.sqlite" ? path.join(directory, activeName) : activeName);
    await assert.rejects(
      restoreDatabaseFromBackup({
        sourcePath:backupPath,
        database:active,
        backupDirectory,
        key:wrongKey,
        verifyBackup:filePath => verifyEncryptedDatabase(filePath, wrongKey),
        open:stagingDirectory => openForRestore(stagingDirectory, wrongKey, activeName)
      }),
      /integrity verification/i
    );
    assert.deepEqual(await fs.readFile(path.join(directory, activeName)), before);
    active.close();
    key.fill(0);
    wrongKey.fill(0);
  });
});

test("encrypted restore failure after closing the live DB rolls back and marks a safe restart", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activeName = "shekh-stock.encrypted.sqlite";
    const activePath = path.join(directory, activeName);
    const backupDirectory = path.join(directory, "backups");
    const source = openForRestore(directory, key, activeName);
    source.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("restore-proof", "backup-value");
    const backupPath = path.join(backupDirectory, "backup.sqlite");
    await source.backup(backupPath);
    source.close();

    const active = openForRestore(directory, key, activeName);
    active.db.prepare("UPDATE app_kv SET value=? WHERE key=?").run("live-value", "restore-proof");
    const realFs = fs;
    let failedInstall = false;
    const fileSystem = {
      ...fs,
      async rename(oldPath, newPath) {
        if (!failedInstall && oldPath.includes(".shekh-stock-restore-") && newPath === activePath) {
          failedInstall = true;
          throw new Error("simulated encrypted restore install failure");
        }
        return realFs.rename(oldPath, newPath);
      }
    };

    let failure;
    try {
      await restoreDatabaseFromBackup({
        sourcePath:backupPath,
        database:active,
        backupDirectory,
        fileSystem,
        key,
        verifyBackup:filePath => verifyEncryptedDatabase(filePath, key),
        open:stagingDirectory => openForRestore(stagingDirectory, key, activeName)
      });
    } catch (error) { failure = error; }

    assert.ok(failure);
    assert.equal(failure.restartRequired, true);
    assert.match(failure.message, /application will reopen/i);
    const recovered = openForRestore(directory, key, activeName);
    assert.equal(recovered.db.prepare("SELECT value FROM app_kv WHERE key='restore-proof'").get().value, "live-value");
    recovered.close();
    key.fill(0);
  });
});



test("encrypted verifier and sidecar guard refuse symbolic links without touching targets", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activeName = "shekh-stock.encrypted.sqlite";
    const activePath = path.join(directory, activeName);
    const active = openForRestore(directory, key, activeName);
    active.close();

    const verifyTarget = path.join(directory, "verify-target.sqlite");
    await fs.copyFile(activePath, verifyTarget);
    const verifyLink = path.join(directory, "verify-link.sqlite");
    try { await fs.symlink(verifyTarget, verifyLink); }
    catch (error) {
      key.fill(0);
      if (error.code === "EPERM" || error.code === "ENOTSUP") return;
      throw error;
    }
    const targetBefore = await fs.readFile(verifyTarget);
    assert.equal(verifyEncryptedDatabase(verifyLink, key), false);
    assert.deepEqual(await fs.readFile(verifyTarget), targetBefore);

    const sidecarTarget = path.join(directory, "sidecar-target");
    await fs.writeFile(sidecarTarget, "do not touch");
    const sidecarLink = activePath + "-wal";
    await fs.symlink(sidecarTarget, sidecarLink);
    await assert.rejects(assertNoSQLiteSidecars(activePath), /unsafe SQLite wal sidecar path/i);
    assert.equal(await fs.readFile(sidecarTarget, "utf8"), "do not touch");
    key.fill(0);
  });
});
