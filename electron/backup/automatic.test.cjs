const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createAutomaticBackupService } = require("./automatic.cjs");

test("automatic backup creates one daily snapshot and prunes old snapshots", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-backup-"));
  let day = "2026-12-01";
  const calls = [];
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
