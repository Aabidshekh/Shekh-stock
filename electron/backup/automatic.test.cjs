const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const Database = require("better-sqlite3-multiple-ciphers");
const { createAutomaticBackupService, verifySQLiteBackup, quarantineLegacyPlaintextBackups, cleanupOrphanedBackupTemporaries } = require("./automatic.cjs");

test("startup cleanup removes orphaned encrypted backup temporary files and SQLite sidecars", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(),"shekh-stock-backup-temp-cleanup-"));
  const id = require("node:crypto").randomUUID();
  const candidate = path.join(directory,"automatic-2026-12-14.sqlite.partial.partial-"+id);
  const randomizedCandidate = path.join(directory,"automatic-2026-12-15.sqlite.partial-"+id);
  const unrelated = path.join(directory,"manual-backup.sqlite");
  try {
    await fs.writeFile(candidate,"partial encrypted bytes");
    await fs.writeFile(candidate+"-journal","encrypted journal");
    await fs.writeFile(candidate+"-wal","encrypted wal");
    await fs.writeFile(randomizedCandidate,"randomized partial encrypted bytes");
    await fs.writeFile(unrelated,"keep user backup");
    assert.equal(await cleanupOrphanedBackupTemporaries(directory),2);
    await assert.rejects(fs.access(candidate));
    await assert.rejects(fs.access(candidate+"-journal"));
    await assert.rejects(fs.access(candidate+"-wal"));
    await assert.rejects(fs.access(randomizedCandidate));
    assert.equal(await fs.readFile(unrelated,"utf8"),"keep user backup");
  } finally {
    await fs.rm(directory,{recursive:true,force:true});
  }
});

test("automatic backup creates one daily snapshot and prunes old snapshots", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-"));
  let day = "2026-12-01";
  const calls = [];
  const fileSystem = { ...fs, async open(filePath, flags, ...args) { if (filePath === directory && flags === "r") return { async sync() {}, async close() {} }; return fs.open(filePath, flags, ...args); } };
  const database = { backup: async target => { calls.push(target); await fs.writeFile(target, "sqlite-backup"); } };
  try {
    for (const date of ["2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28"]) {
      await fs.writeFile(path.join(directory, `automatic-${date}.sqlite`), "old");
    }
    await fs.writeFile(path.join(directory, "manual-backup.sqlite"), "manual");
    const service = createAutomaticBackupService({
      database,
      backupDirectory: directory,
      retentionDays: 3,
      fileSystem,
      verifyBackup: async () => true,
      clock: () => new Date(day + "T12:00:00.000Z")
    });
    const [first, concurrent] = await Promise.all([service.runIfDue(), service.runIfDue()]);
    assert.equal(first.skipped, false);
    assert.equal(concurrent.skipped, false);
    assert.equal(calls.length, 1);
    assert.equal((await service.runIfDue()).skipped, true);
    const afterRestart = createAutomaticBackupService({
      database,
      backupDirectory: directory,
      retentionDays: 3,
      verifyBackup: async () => true,
      clock: () => new Date(day + "T18:00:00.000Z")
    });
    const restartResult = await afterRestart.runIfDue();
    assert.equal(restartResult.skipped, true);
    assert.equal(restartResult.reason, "today-backup-already-exists");
    assert.equal(calls.length, 1);
    day = "2026-12-02";
    await service.runIfDue();
    const names = (await fs.readdir(directory)).sort();
    assert.deepEqual(names.filter(name => name.startsWith("automatic-")), [
      "automatic-2026-11-28.sqlite",
      "automatic-2026-12-01.sqlite",
      "automatic-2026-12-02.sqlite"
    ]);
    assert.ok(names.includes("manual-backup.sqlite"));
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("failed automatic backup leaves no partial snapshot and can retry", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-fail-"));
  let fail = true;
  const service = createAutomaticBackupService({
    database: { backup: async target => {
      if (fail) throw new Error("disk unavailable");
      await fs.writeFile(target, "ok");
    } },
    backupDirectory: directory,
    verifyBackup: async () => true,
    clock: () => new Date("2026-12-03T12:00:00.000Z")
  });
  try {
    await assert.rejects(service.runIfDue(), /disk unavailable/);
    assert.deepEqual(await fs.readdir(directory), []);
    fail = false;
    assert.equal((await service.runIfDue()).skipped, false);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("automatic backup rejects unsafe retention settings", () => {
  assert.throws(() => createAutomaticBackupService({
    database: { backup: async () => {} },
    backupDirectory: "/tmp/backups",
    retentionDays: 0
  }), /retention/i);
});


test("waitForIdle resolves only after an in-progress backup finishes", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-wait-"));
  let releaseBackup;
  const gate = new Promise(resolve => { releaseBackup = resolve; });
  const service = createAutomaticBackupService({
    database: { backup: async target => { await gate; await fs.writeFile(target, "sqlite"); } },
    backupDirectory: directory,
    verifyBackup: async () => true,
    clock: () => new Date("2026-12-04T10:00:00.000Z")
  });
  try {
    const running = service.runIfDue();
    let idleResolved = false;
    const idle = service.waitForIdle().then(() => { idleResolved = true; });
    await Promise.resolve();
    assert.equal(idleResolved, false);
    releaseBackup();
    await Promise.all([running, idle]);
    assert.equal(idleResolved, true);
  } finally {
    releaseBackup();
    await fs.rm(directory, { recursive: true, force: true });
  }
});


test("failed integrity verification never promotes a backup or prunes existing snapshots", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-integrity-"));
  await fs.writeFile(path.join(directory, "automatic-2026-12-04.sqlite"), "known-good");
  const service = createAutomaticBackupService({
    database: { backup: async target => fs.writeFile(target, "corrupt") },
    backupDirectory: directory,
    verifyBackup: async () => false,
    clock: () => new Date("2026-12-05T10:00:00.000Z")
  });
  try {
    await assert.rejects(service.runIfDue(), /integrity verification/);
    assert.deepEqual((await fs.readdir(directory)).sort(), ["automatic-2026-12-04.sqlite"]);
    assert.equal(await fs.readFile(path.join(directory, "automatic-2026-12-04.sqlite"), "utf8"), "known-good");
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});


test("corrupt same-day snapshot is quarantined and replaced only after a verified backup", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-quarantine-"));
  const original = path.join(directory, "automatic-2026-12-06.sqlite");
  await fs.writeFile(original, "corrupt-old-copy");
  let verificationCount = 0;
  const service = createAutomaticBackupService({
    database: { backup: async target => fs.writeFile(target, "fresh-snapshot") },
    backupDirectory: directory,
    verifyBackup: async target => {
      verificationCount++;
      return (await fs.readFile(target, "utf8")) === "fresh-snapshot";
    },
    clock: () => new Date("2026-12-06T10:00:00.000Z")
  });
  try {
    const result = await service.runIfDue();
    assert.equal(result.skipped, false);
    assert.equal(verificationCount, 2);
    assert.equal(await fs.readFile(original, "utf8"), "fresh-snapshot");
    const names = await fs.readdir(directory);
    assert.equal(names.filter(name => name.includes(".corrupt-")).length, 1);
    assert.equal(await fs.readFile(path.join(directory, names.find(name => name.includes(".corrupt-"))), "utf8"), "corrupt-old-copy");
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});


test("SQLite backup verifier accepts healthy databases and rejects corrupt files", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-verify-"));
  const healthy = path.join(directory, "healthy.sqlite");
  const corrupt = path.join(directory, "corrupt.sqlite");
  try {
    const db = new Database(healthy);
    db.exec("CREATE TABLE check_data(value TEXT); INSERT INTO check_data VALUES ('safe');");
    db.close();
    await fs.writeFile(corrupt, "not a sqlite database");
    assert.equal(verifySQLiteBackup(healthy), true);
    assert.equal(verifySQLiteBackup(corrupt), false);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});


test("automatic backup destination and retention can be changed safely", async () => {
  const first = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-config-a-"));
  const second = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-config-b-"));
  const calls = [];
  const service = createAutomaticBackupService({
    database: { backup: async target => { calls.push(target); await fs.writeFile(target, "valid"); } },
    backupDirectory: first,
    retentionDays: 30,
    verifyBackup: async target => (await fs.readFile(target, "utf8")) === "valid",
    clock: () => new Date("2026-12-07T10:00:00.000Z")
  });
  try {
    await service.runIfDue();
    const before = await service.getStatus();
    assert.equal(before.backupDirectory, first);
    assert.equal(before.retentionDays, 30);
    assert.equal(before.latestBackup.date, "2026-12-07");
    assert.ok(before.latestBackup.sizeBytes > 0);

    const after = await service.configure({ directory: second, retentionDays: 90 });
    assert.equal(after.backupDirectory, second);
    assert.equal(after.retentionDays, 90);
    assert.equal(after.latestBackup, null);
    await service.runIfDue();
    assert.equal(calls.length, 2);
    assert.equal(path.dirname(calls[1]), second);
    assert.equal((await service.getStatus()).latestBackup.date, "2026-12-07");
  } finally {
    await fs.rm(first, { recursive: true, force: true });
    await fs.rm(second, { recursive: true, force: true });
  }
});

test("changing retention prunes old snapshots even when today's backup already exists", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-retention-"));
  const calls = [];
  const fileSystem = { ...fs, async open(filePath, flags, ...args) { if (filePath === directory && flags === "r") return { async sync() {}, async close() {} }; return fs.open(filePath, flags, ...args); } };
  for (const date of ["2026-11-24","2026-11-25","2026-11-26","2026-11-27"]) {
    await fs.writeFile(path.join(directory, `automatic-${date}.sqlite`), "valid");
  }
  await fs.writeFile(path.join(directory, "manual-backup.sqlite"), "manual");
  const service = createAutomaticBackupService({
    database: { backup: async target => { calls.push(target); await fs.writeFile(target, "valid"); } },
    backupDirectory: directory,
    retentionDays: 30,
    fileSystem,
    verifyBackup: async target => (await fs.readFile(target, "utf8")) === "valid",
    clock: () => new Date("2026-12-08T10:00:00.000Z")
  });
  try {
    const first = await service.runIfDue();
    assert.equal(first.skipped, false);
    await service.configure({ directory, retentionDays: 3 });
    const result = await service.runIfDue();
    assert.equal(result.skipped, true);
    assert.equal(result.reason, "today-backup-already-exists");
    assert.equal(calls.length, 1, "Retention changes must not create a duplicate daily snapshot");
    const names = (await fs.readdir(directory)).sort();
    assert.deepEqual(names.filter(name => name.startsWith("automatic-")), [
      "automatic-2026-11-26.sqlite",
      "automatic-2026-11-27.sqlite",
      "automatic-2026-12-08.sqlite"
    ]);
    assert.ok(names.includes("manual-backup.sqlite"));
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});


test("automatic backup configuration rejects relative paths and unsafe retention", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-config-invalid-"));
  const service = createAutomaticBackupService({
    database: { backup: async () => {} },
    backupDirectory: directory,
    verifyBackup: async () => true
  });
  try {
    await assert.rejects(service.configure({ directory: "relative/backups", retentionDays: 30 }), /absolute backup folder/i);
    await assert.rejects(service.configure({ directory, retentionDays: 0 }), /retention/i);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});


test("retention keeps recent snapshots without rescanning them and quarantines plaintext daily files", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-prune-corrupt-"));
  const files = {
    "automatic-2026-12-08.sqlite": "good-8",
    "automatic-2026-12-07.sqlite": Buffer.from("SQLite format 3\0","binary"),
    "automatic-2026-12-06.sqlite": "good-6",
    "automatic-2026-12-05.sqlite": "good-5"
  };
  for (const [name, value] of Object.entries(files)) await fs.writeFile(path.join(directory, name), value);
  // Make directory metadata flushing deterministic across Windows and POSIX.
  // This test verifies quarantine + retention behavior when flushing is supported;
  // the unsupported-flush safety fallback has its own test below.
  const fileSystem = {
    ...fs,
    async open(filePath, flags, ...args) {
      if (filePath === directory && flags === "r") {
        return { async sync() {}, async close() {} };
      }
      return fs.open(filePath, flags, ...args);
    }
  };
  const service = createAutomaticBackupService({
    database: { backup: async () => { throw new Error("Existing verified daily backup should be reused"); } },
    backupDirectory: directory,
    retentionDays: 2,
    fileSystem,
    verifyBackup: async filePath => (await fs.readFile(filePath, "utf8")).startsWith("good-"),
    clock: () => new Date("2026-12-08T12:00:00.000Z")
  });
  try {
    const result = await service.runIfDue();
    assert.equal(result.skipped, true);
    assert.equal(result.reason, "today-backup-already-exists");
    const names = await fs.readdir(directory);
    assert.ok(names.includes("automatic-2026-12-08.sqlite"));
    assert.ok(names.includes("automatic-2026-12-06.sqlite"));
    assert.ok(!names.includes("automatic-2026-12-05.sqlite"));
    assert.ok(!names.includes("automatic-2026-12-07.sqlite"));
    const quarantined = names.find(name => name.startsWith("automatic-2026-12-07.legacy-plaintext-") && name.endsWith(".sqlite"));
    assert.ok(quarantined, "plaintext snapshot should be quarantined, not treated as encrypted");
    assert.deepEqual(await fs.readFile(path.join(directory, quarantined)), Buffer.from("SQLite format 3\0","binary"));
    assert.equal(result.legacyPlaintextQuarantined.length,1);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("automatic backup quarantines legacy plaintext snapshots instead of silently deleting them", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-legacy-backup-"));
  const legacyPath = path.join(directory,"automatic-2026-11-20.sqlite");
  const database = { backup: async target => fs.writeFile(target,"new-encrypted-backup") };
  try {
    await fs.writeFile(legacyPath,Buffer.from("SQLite format 3\0","binary"));
    const service = createAutomaticBackupService({
      database,
      backupDirectory:directory,
      retentionDays:3,
      fileSystem: { ...fs, async open(filePath, flags, ...args) { if (filePath === directory && flags === "r") return { async sync() {}, async close() {} }; return fs.open(filePath, flags, ...args); } },
      verifyBackup:async filePath=>filePath!==legacyPath,
      clock:()=>new Date("2026-12-01T12:00:00.000Z")
    });
    const result = await service.runIfDue();
    assert.equal(result.skipped,false);
    assert.equal(result.legacyPlaintextQuarantined.length,1);
    assert.match(result.legacyPlaintextQuarantined[0],/\.legacy-plaintext-/);
    assert.equal(await fs.stat(result.legacyPlaintextQuarantined[0]).then(s=>s.isFile()),true);
    await assert.rejects(fs.access(legacyPath));
    assert.equal((await service.getStatus()).legacyPlaintextBackupCount,1);
  } finally {
    await fs.rm(directory,{recursive:true,force:true,maxRetries:10,retryDelay:100});
  }
});


test("startup quarantines legacy plaintext backups in configured folders but excludes the active database", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(),"shekh-stock-backup-quarantine-"));
  const automaticDirectory = path.join(directory,"automatic");
  await fs.mkdir(automaticDirectory,{recursive:true});
  const legacyBackup = path.join(directory,"before-import.sqlite");
  const legacyAutomatic = path.join(automaticDirectory,"automatic-2026-11-01.sqlite");
  const activeDatabase = path.join(directory,"shekh-stock.sqlite");
  const encryptedBackup = path.join(directory,"manual-encrypted.sqlite");
  const header = Buffer.from("SQLite format 3\0","binary");
  try {
    await fs.writeFile(legacyBackup,header);
    await fs.writeFile(legacyAutomatic,header);
    await fs.writeFile(activeDatabase,header);
    await fs.writeFile(encryptedBackup,"encrypted bytes");
    const quarantined = await quarantineLegacyPlaintextBackups(
      [directory,automaticDirectory,directory],
      { excludePaths:[activeDatabase], clock:()=>new Date("2026-12-14T00:00:00.000Z") }
    );
    assert.equal(quarantined.length,2);
    assert.ok(quarantined.every(filePath=>filePath.endsWith(".sqlite")));
    assert.ok(quarantined.every(filePath=>filePath.includes(".legacy-plaintext-")));
    for(const filePath of quarantined)assert.deepEqual(await fs.readFile(filePath),header);
    await assert.rejects(fs.access(legacyBackup));
    await assert.rejects(fs.access(legacyAutomatic));
    assert.deepEqual(await fs.readFile(activeDatabase),header);
    assert.equal(await fs.readFile(encryptedBackup,"utf8"),"encrypted bytes");
  } finally {
    await fs.rm(directory,{recursive:true,force:true,maxRetries:10,retryDelay:100});
  }
});



test("automatic backup refuses a symlink at today's snapshot path without touching its target", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-symlink-"));
  const target = path.join(directory, "outside.sqlite");
  const link = path.join(directory, "automatic-2026-12-15.sqlite");
  const service = createAutomaticBackupService({
    database: { backup: async () => { throw new Error("must not overwrite a symlink"); } },
    backupDirectory: directory,
    verifyBackup: async () => true,
    clock: () => new Date("2026-12-15T12:00:00.000Z")
  });
  try {
    await fs.writeFile(target, "untouched-target");
    try { await fs.symlink(target, link); } catch (error) { if (error.code === "EPERM" || error.code === "ENOTSUP") return; throw error; }
    await assert.rejects(service.runIfDue(), /not a regular file/i);
    assert.equal(await fs.readFile(target, "utf8"), "untouched-target");
    assert.equal((await fs.lstat(link)).isSymbolicLink(), true);
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});


test("automatic backup rejects a symbolic-link destination directory before writing", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-directory-link-"));
  const directory = path.join(root, "linked-backups");
  const target = path.join(root, "outside");
  await fs.mkdir(directory);
  await fs.writeFile(target, "outside-data");
  const fileSystem = {
    ...fs,
    async lstat(filePath) {
      if (filePath === directory) return { isSymbolicLink: () => true, isDirectory: () => false };
      return fs.lstat(filePath);
    }
  };
  const service = createAutomaticBackupService({
    database: { backup: async () => { throw new Error("backup must not run"); } },
    backupDirectory: directory,
    fileSystem,
    verifyBackup: async () => true
  });
  try {
    await assert.rejects(service.runIfDue(), /real directory|symbolic link/i);
    await assert.rejects(service.configure({ directory, retentionDays: 30 }), /real directory|symbolic link/i);
    assert.equal(await fs.readFile(target, "utf8"), "outside-data");
  } finally { await fs.rm(root, { recursive:true, force:true }); }
});

test("automatic backup refuses a pre-existing randomized temporary path before SQLite writes", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-temp-link-"));
  const target = path.join(directory, "outside.sqlite");
  let backupCalled = false;
  const fileSystem = {
    ...fs,
    async lstat(filePath) {
      if (String(filePath).includes(".sqlite.partial-")) {
        return { isSymbolicLink: () => true, isFile: () => false };
      }
      return fs.lstat(filePath);
    }
  };
  const service = createAutomaticBackupService({
    database: { backup: async () => { backupCalled = true; } },
    backupDirectory: directory,
    fileSystem,
    verifyBackup: async () => true,
    clock: () => new Date("2026-12-18T12:00:00.000Z")
  });
  try {
    await fs.writeFile(target, "outside-data");
    await assert.rejects(service.runIfDue(), /temporary path already exists/i);
    assert.equal(backupCalled, false);
    assert.equal(await fs.readFile(target, "utf8"), "outside-data");
  } finally { await fs.rm(directory, { recursive:true, force:true }); }
});


test("automatic backup rejects a symlinked ancestor of the selected backup folder", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-parent-link-"));
  const parent = path.join(root, "linked-parent");
  const directory = path.join(parent, "backups");
  await fs.mkdir(directory, { recursive:true });
  let backupCalled = false;
  const fileSystem = {
    ...fs,
    async lstat(filePath) {
      if (filePath === parent) return { isSymbolicLink: () => true, isDirectory: () => false };
      return fs.lstat(filePath);
    }
  };
  const service = createAutomaticBackupService({
    database: { backup: async () => { backupCalled = true; } },
    backupDirectory: directory,
    fileSystem,
    verifyBackup: async () => true
  });
  try {
    await assert.rejects(service.runIfDue(), /symbolic link|non-directory/i);
    assert.equal(backupCalled, false);
  } finally { await fs.rm(root, { recursive:true, force:true }); }
});


test("automatic backup flushes directory after promotion and retention mutations", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-directory-sync-"));
  const events = [];
  const fileSystem = {
    ...fs,
    async rename(fromPath, toPath) {
      await fs.rename(fromPath, toPath);
      events.push("rename:" + path.basename(toPath));
    },
    async unlink(filePath) {
      await fs.unlink(filePath);
      events.push("unlink:" + path.basename(filePath));
    },
    async open(filePath, flags, ...args) {
      if (filePath === directory && flags === "r") {
        return {
          async sync() { events.push("sync"); },
          async close() {}
        };
      }
      return fs.open(filePath, flags, ...args);
    }
  };
  const service = createAutomaticBackupService({
    database: { backup: async target => fs.writeFile(target, "new-encrypted-snapshot") },
    backupDirectory: directory,
    retentionDays: 1,
    fileSystem,
    verifyBackup: async target => (await fs.readFile(target, "utf8")) === "new-encrypted-snapshot" || (await fs.readFile(target, "utf8")) === "old-encrypted-snapshot",
    clock: () => new Date("2026-12-18T12:00:00.000Z")
  });
  try {
    for (const date of ["2026-12-16", "2026-12-17"]) {
      await fs.writeFile(path.join(directory, `automatic-${date}.sqlite`), "old-encrypted-snapshot");
    }
    const result = await service.runIfDue();
    assert.equal(result.skipped, false);
    assert.ok(events.includes("rename:automatic-2026-12-18.sqlite"));
    assert.equal(events.filter(event => event === "sync").length, 2, "promotion and retention each flush the directory");
    const promotionSync = events.indexOf("sync");
    const promotionRename = events.indexOf("rename:automatic-2026-12-18.sqlite");
    assert.ok(promotionSync > promotionRename, "promotion directory flush follows the atomic rename");
    const retentionUnlink = events.findIndex(event => event.startsWith("unlink:"));
    const retentionSync = events.lastIndexOf("sync");
    assert.ok(retentionUnlink >= 0 && retentionSync > retentionUnlink, "retention directory flush follows snapshot deletion");
    assert.deepEqual((await fs.readdir(directory)).filter(name => name.startsWith("automatic-")), ["automatic-2026-12-18.sqlite"]);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("automatic backup surfaces unexpected directory-sync failures without deleting the promoted snapshot", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-directory-sync-error-"));
  const fileSystem = {
    ...fs,
    async open(filePath, flags, ...args) {
      if (filePath === directory && flags === "r") {
        return {
          async sync() { const error = new Error("directory flush failed"); error.code = "EIO"; throw error; },
          async close() {}
        };
      }
      return fs.open(filePath, flags, ...args);
    }
  };
  const service = createAutomaticBackupService({
    database: { backup: async target => fs.writeFile(target, "verified-snapshot") },
    backupDirectory: directory,
    fileSystem,
    verifyBackup: async target => (await fs.readFile(target, "utf8")) === "verified-snapshot",
    clock: () => new Date("2026-12-18T12:00:00.000Z")
  });
  const finalPath = path.join(directory, "automatic-2026-12-18.sqlite");
  try {
    await assert.rejects(service.runIfDue(), error => error.code === "EIO");
    assert.equal(await fs.readFile(finalPath, "utf8"), "verified-snapshot", "a post-rename flush failure must not remove the valid promoted snapshot");
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});


test("quarantine flush becoming unsupported preserves older encrypted snapshots", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-quarantine-sync-fallback-"));
  let directorySyncCalls = 0;
  const fileSystem = {
    ...fs,
    async open(filePath, flags, ...args) {
      if (filePath === directory && flags === "r") {
        directorySyncCalls += 1;
        if (directorySyncCalls === 2) {
          const error = new Error("directory handles became unsupported");
          error.code = "EINVAL";
          throw error;
        }
        return { async sync() {}, async close() {} };
      }
      return fs.open(filePath, flags, ...args);
    }
  };
  const service = createAutomaticBackupService({
    database: { backup: async target => fs.writeFile(target, "verified-new-snapshot") },
    backupDirectory: directory,
    retentionDays: 1,
    fileSystem,
    verifyBackup: async target => (await fs.readFile(target, "utf8")) === "verified-new-snapshot" ||
      (await fs.readFile(target, "utf8")) === "verified-old-snapshot",
    clock: () => new Date("2026-12-18T12:00:00.000Z")
  });
  try {
    await fs.writeFile(path.join(directory, "automatic-2026-12-16.sqlite"), "verified-old-snapshot");
    await fs.writeFile(path.join(directory, "automatic-2026-12-15.sqlite"), Buffer.from("SQLite format 3\0", "binary"));
    const result = await service.runIfDue();
    assert.equal(result.skipped, false);
    const names = await fs.readdir(directory);
    assert.ok(names.includes("automatic-2026-12-16.sqlite"), "older encrypted snapshot must be retained when quarantine metadata cannot be flushed");
    assert.ok(names.includes("automatic-2026-12-18.sqlite"), "new verified snapshot must remain available");
    assert.ok(names.some(name => name.startsWith("automatic-2026-12-15.legacy-plaintext-")), "plaintext snapshot must be quarantined before retention stops");
    assert.equal(directorySyncCalls, 2);
    assert.equal((await service.getStatus()).directorySyncSupported, false);
    assert.match((await service.getStatus()).durabilityWarning, /power-loss durability/i);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("unsupported directory flush reports a durability warning and preserves older snapshots", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-directory-sync-unsupported-"));
  const fileSystem = {
    ...fs,
    async open(filePath, flags, ...args) {
      if (filePath === directory && flags === "r") {
        const error = new Error("directory handles are not supported");
        error.code = "EINVAL";
        throw error;
      }
      return fs.open(filePath, flags, ...args);
    }
  };
  const service = createAutomaticBackupService({
    database: { backup: async target => fs.writeFile(target, "verified-new-snapshot") },
    backupDirectory: directory,
    retentionDays: 1,
    fileSystem,
    verifyBackup: async target => {
      const value = await fs.readFile(target, "utf8");
      return value === "verified-new-snapshot" || value === "verified-old-snapshot";
    },
    clock: () => new Date("2026-12-18T12:00:00.000Z")
  });
  try {
    for (const date of ["2026-12-15", "2026-12-16"]) {
      await fs.writeFile(path.join(directory, `automatic-${date}.sqlite`), "verified-old-snapshot");
    }
    const result = await service.runIfDue();
    assert.equal(result.skipped, false);
    const names = (await fs.readdir(directory)).filter(name => name.startsWith("automatic-")).sort();
    assert.deepEqual(names, [
      "automatic-2026-12-15.sqlite",
      "automatic-2026-12-16.sqlite",
      "automatic-2026-12-18.sqlite"
    ]);
    const status = await service.getStatus();
    assert.equal(status.directorySyncSupported, false);
    assert.match(status.durabilityWarning, /power-loss durability/i);
    assert.equal(status.lastError, null);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
