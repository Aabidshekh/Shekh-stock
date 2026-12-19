const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { openEncryptedDatabase } = require("../electron/database/database.cjs");
const { writeRestoreJournal, updateRestoreJournal, recoverInterruptedRestore, syncDirectory, MAX_RESTORE_JOURNAL_BYTES } = require("../electron/security/restore-recovery.cjs");

async function withTempDirectory(fn) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-restore-recovery-"));
  try { return await fn(directory); }
  finally { await fs.rm(directory, { recursive:true, force:true, maxRetries:10, retryDelay:100 }); }
}

function journalPaths(directory, activePath, restoreId = crypto.randomUUID()) {
  const stagingDirectory = path.join(directory, ".shekh-stock-restore-" + restoreId);
  return {
    restoreId,
    activePath,
    stagingDirectory,
    stagedPath:path.join(stagingDirectory, path.basename(activePath)),
    replacedPath:activePath + ".replaced-" + restoreId,
    preRestoreBackupPath:path.join(directory,"backups","before-restore-"+restoreId+".sqlite"),
    journalPath:path.join(directory, "security", "restore-journal.json")
  };
}

function createEncryptedDatabase(directory, databasePath, key, value) {
  const opened = openEncryptedDatabase(directory, { key, databasePath });
  opened.db.prepare("INSERT OR REPLACE INTO app_kv(key,value) VALUES (?,?)").run("restore-journal-proof", value);
  opened.db.pragma("wal_checkpoint(TRUNCATE)");
  opened.db.pragma("journal_mode = DELETE");
  opened.close();
}

function readValue(directory, databasePath, key) {
  const opened = openEncryptedDatabase(directory, { key, databasePath });
  const value = opened.db.prepare("SELECT value FROM app_kv WHERE key='restore-journal-proof'").get().value;
  opened.close();
  return value;
}

async function writeJournal(paths, state) {
  await fs.mkdir(paths.stagingDirectory, { recursive:true });
  await fs.mkdir(path.dirname(paths.preRestoreBackupPath), { recursive:true });
  if (await fs.stat(paths.replacedPath).then(s=>s.isFile()).catch(()=>false)) {
    await fs.copyFile(paths.replacedPath, paths.preRestoreBackupPath);
  }
  await writeRestoreJournal({ ...paths, state });
}

test("restore startup recovery rolls back a crash between moving original and installing replacement", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    createEncryptedDatabase(directory, activePath, key, "original");
    const paths = journalPaths(directory, activePath);
    await fs.rename(activePath, paths.replacedPath);
    await fs.mkdir(paths.stagingDirectory,{recursive:true});
    await fs.copyFile(paths.replacedPath, paths.stagedPath);
    await writeJournal(paths, "original-moved");

    const preKey = await recoverInterruptedRestore({
      activeDatabasePath:activePath,
      journalPath:paths.journalPath
    });
    assert.equal(preKey.pending, true);
    assert.equal(await fs.stat(activePath).then(s=>s.isFile()), true);
    assert.equal(await fs.stat(paths.replacedPath).then(s=>s.isFile()), true);

    const recovered = await recoverInterruptedRestore({
      activeDatabasePath:activePath,
      journalPath:paths.journalPath,
      key
    });
    assert.equal(recovered.action, "completed");
    assert.equal(readValue(directory, activePath, key), "original");
    await assert.rejects(fs.access(paths.journalPath));
    key.fill(0);
  });
});

test("restore startup recovery accepts a verified new database after installation", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const paths = journalPaths(directory, activePath);
    createEncryptedDatabase(directory, paths.replacedPath, key, "original");
    createEncryptedDatabase(directory, paths.stagedPath, key, "restored");
    await fs.copyFile(paths.stagedPath, activePath);
    await writeJournal(paths, "new-installed");

    const recovered = await recoverInterruptedRestore({
      activeDatabasePath:activePath,
      journalPath:paths.journalPath,
      key
    });
    assert.equal(recovered.action, "completed");
    assert.equal(readValue(directory, activePath, key), "restored");
    await assert.rejects(fs.access(paths.replacedPath));
    await assert.rejects(fs.access(paths.journalPath));
    key.fill(0);
  });
});

test("restore startup recovery rolls back an invalid installed candidate to the verified original", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const paths = journalPaths(directory, activePath);
    await fs.writeFile(activePath, "corrupt candidate");
    createEncryptedDatabase(directory, paths.replacedPath, key, "original");
    createEncryptedDatabase(directory, paths.stagedPath, key, "restored");
    await writeJournal(paths, "new-installed");

    const recovered = await recoverInterruptedRestore({
      activeDatabasePath:activePath,
      journalPath:paths.journalPath,
      key
    });
    assert.equal(recovered.action, "rolled-back");
    assert.equal(readValue(directory, activePath, key), "original");
    await assert.rejects(fs.access(paths.journalPath));
    key.fill(0);
  });
});


test("restore startup falls back to the verified pre-restore backup when swap files are unusable", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activePath = path.join(directory,"shekh-stock.encrypted.sqlite");
    const paths = journalPaths(directory,activePath);
    await fs.writeFile(activePath,"corrupt active");
    await fs.mkdir(path.dirname(paths.preRestoreBackupPath),{recursive:true});
    createEncryptedDatabase(directory,paths.preRestoreBackupPath,key,"safety-backup");
    await fs.mkdir(paths.stagingDirectory,{recursive:true});
    await fs.writeFile(paths.stagedPath,"corrupt staged");
    await writeJournal(paths,"new-installed");

    const recovered = await recoverInterruptedRestore({
      activeDatabasePath:activePath,
      journalPath:paths.journalPath,
      key
    });
    assert.equal(recovered.action,"rolled-back");
    assert.equal(readValue(directory,activePath,key),"safety-backup");
    await assert.rejects(fs.access(paths.journalPath));
    key.fill(0);
  });
});

test("restore startup recovery installs a verified staged backup if the active and replaced files are unusable", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const paths = journalPaths(directory, activePath);
    await fs.writeFile(activePath, "corrupt active");
    await fs.writeFile(paths.replacedPath, "corrupt original");
    createEncryptedDatabase(directory, paths.stagedPath, key, "verified-staged");
    await writeJournal(paths, "new-installed");

    const recovered = await recoverInterruptedRestore({
      activeDatabasePath:activePath,
      journalPath:paths.journalPath,
      key
    });
    assert.equal(recovered.action, "completed");
    assert.equal(recovered.preservedUnverifiedOriginal, paths.replacedPath);
    assert.equal(readValue(directory, activePath, key), "verified-staged");
    assert.equal(await fs.readFile(paths.replacedPath, "utf8"), "corrupt original");
    await assert.rejects(fs.access(paths.journalPath));
    key.fill(0);
  });
});


test("restore startup refuses a symlinked recovery journal without reading its target", async () => {
  await withTempDirectory(async directory => {
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const paths = journalPaths(directory, activePath);
    const targetPath = path.join(directory, "external-journal.json");
    await fs.writeFile(targetPath, JSON.stringify({ version:1, state:"prepared" }));
    await fs.mkdir(path.dirname(paths.journalPath), { recursive:true });
    await fs.symlink(targetPath, paths.journalPath);
    await assert.rejects(
      recoverInterruptedRestore({ activeDatabasePath:activePath, journalPath:paths.journalPath }),
      /journal is unreadable.*not a regular file/i
    );
    assert.equal(await fs.readFile(targetPath, "utf8"), JSON.stringify({ version:1, state:"prepared" }));
  });
});

test("restore startup refuses a symlinked active database path", async () => {
  await withTempDirectory(async directory => {
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const targetPath = path.join(directory, "unrelated.sqlite");
    const paths = journalPaths(directory, activePath);
    await fs.writeFile(targetPath, "keep unrelated file");
    await fs.symlink(targetPath, activePath);
    await fs.mkdir(path.dirname(paths.journalPath), { recursive:true });
    await fs.writeFile(paths.journalPath, JSON.stringify({
      version:1, restoreId:paths.restoreId, state:"prepared",
      activePath, stagingDirectory:paths.stagingDirectory, stagedPath:paths.stagedPath,
      replacedPath:paths.replacedPath, preRestoreBackupPath:null
    }));
    await assert.rejects(
      recoverInterruptedRestore({ activeDatabasePath:activePath, journalPath:paths.journalPath }),
      /symbolic link/i
    );
    assert.equal(await fs.readFile(targetPath, "utf8"), "keep unrelated file");
  });
});


test("restore recovery refuses a symlinked pre-restore safety backup", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const paths = journalPaths(directory, activePath);
    const targetPath = path.join(directory, "external-safety-backup.sqlite");
    createEncryptedDatabase(directory, activePath, key, "keep-active");
    createEncryptedDatabase(directory, targetPath, key, "external-target");
    await fs.mkdir(path.dirname(paths.preRestoreBackupPath), { recursive:true });
    try { await fs.symlink(targetPath, paths.preRestoreBackupPath); }
    catch (error) { if (error.code === "EPERM" || error.code === "ENOTSUP") { key.fill(0); return; } throw error; }
    await fs.mkdir(paths.stagingDirectory, { recursive:true });
    await writeRestoreJournal({ ...paths, state:"new-installed" });
    await assert.rejects(
      recoverInterruptedRestore({ activeDatabasePath:activePath, journalPath:paths.journalPath, key }),
      /non-regular safety-backup path/i
    );
    assert.equal(readValue(directory, activePath, key), "keep-active");
    assert.equal(readValue(directory, targetPath, key), "external-target");
    key.fill(0);
  });
});


test("restore journal flushes its file and parent directory after each atomic update", async () => {
  await withTempDirectory(async directory => {
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const paths = journalPaths(directory, activePath);
    let directorySyncs = 0;
    const fileSystem = {
      ...fs,
      async open(filePath, flags, mode) {
        if (filePath === path.dirname(paths.journalPath)) {
          return { async sync() { directorySyncs++; }, async close() {} };
        }
        return fs.open(filePath, flags, mode);
      }
    };
    const record = await writeRestoreJournal({ ...paths, state:"prepared", fileSystem });
    assert.equal(directorySyncs, 1);
    await updateRestoreJournal({ journalPath:paths.journalPath, record, state:"original-moved", fileSystem });
    assert.equal(directorySyncs, 2);
  });
});


test("directory sync explicitly tolerates unsupported Windows directory handles but propagates real I/O errors", async () => {
  const unsupportedFs = {
    async open() { const error = new Error("directory handles unavailable"); error.code = "EPERM"; throw error; }
  };
  assert.equal(await syncDirectory("C:\\\\backups", unsupportedFs), false);
  const failedFs = {
    async open() { const error = new Error("disk I/O failure"); error.code = "EIO"; throw error; }
  };
  await assert.rejects(syncDirectory("/backups", failedFs), error => error.code === "EIO");
});

test("restore startup rejects an oversized recovery journal before parsing and leaves the database untouched", async () => {
  await withTempDirectory(async directory => {
    const key = crypto.randomBytes(32);
    const activePath = path.join(directory, "shekh-stock.encrypted.sqlite");
    const paths = journalPaths(directory, activePath);
    createEncryptedDatabase(directory, activePath, key, "preserve-before-oversized-journal");
    await fs.mkdir(path.dirname(paths.journalPath), { recursive:true });
    await fs.writeFile(paths.journalPath, " ".repeat(MAX_RESTORE_JOURNAL_BYTES + 1), "utf8");

    await assert.rejects(
      recoverInterruptedRestore({ activeDatabasePath:activePath, journalPath:paths.journalPath, key }),
      /restore journal exceeds the safe size limit/i
    );
    assert.equal(readValue(directory, activePath, key), "preserve-before-oversized-journal");
    key.fill(0);
  });
});
