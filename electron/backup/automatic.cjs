const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const Database = require("better-sqlite3-multiple-ciphers");
const { syncDirectory } = require("../security/restore-recovery.cjs");

const BACKUP_NAME = /^automatic-[0-9]{4}-[0-9]{2}-[0-9]{2}[.]sqlite$/;
const INDIA_OFFSET_MINUTES = 330;
const indiaCalendarDate = date => new Date(date.getTime() + INDIA_OFFSET_MINUTES * 60 * 1000).toISOString().slice(0, 10);

async function requireRegularBackupFile(filePath, fileSystem = fs) {
  const info = await fileSystem.lstat(filePath);
  if (info.isSymbolicLink() || !info.isFile()) throw new Error("Backup path is not a regular file: " + filePath);
  return info;
}

async function assertSafeBackupDirectoryAncestors(directory, fileSystem = fs) {
  const resolved = path.resolve(directory);
  const root = path.parse(resolved).root;
  let current = root;
  const components = [root, ...path.relative(root, resolved).split(path.sep).filter(Boolean)];
  for (let index = 0; index < components.length; index++) {
    if (index > 0) current = path.join(current, components[index]);
    let info;
    try { info = await fileSystem.lstat(current); }
    catch (error) {
      if (error.code === "ENOENT") return false;
      throw error;
    }
    if (info.isSymbolicLink() || !info.isDirectory()) {
      throw new Error("Backup directory path contains a symbolic link or non-directory: " + current);
    }
  }
  return true;
}

async function requireRealBackupDirectory(directory, fileSystem = fs) {
  await assertSafeBackupDirectoryAncestors(directory, fileSystem);
  const info = await fileSystem.lstat(directory);
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error("Backup directory must be a real directory, not a symbolic link or file: " + directory);
  }
  return info;
}

async function requireUnusedTemporaryPath(filePath, fileSystem = fs) {
  try {
    await fileSystem.lstat(filePath);
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  throw new Error("Automatic backup temporary path already exists; refusing to overwrite it: " + filePath);
}

function verifySQLiteBackup(filePath) {
  let snapshot;
  try {
    snapshot = new Database(filePath, { readonly: true, fileMustExist: true });
    const result = snapshot.pragma("quick_check");
    if (!Array.isArray(result) || result.length !== 1 || result[0].quick_check !== "ok") return false;
    const foreignKeyViolations = snapshot.pragma("foreign_key_check");
    return Array.isArray(foreignKeyViolations) && foreignKeyViolations.length === 0;
  } catch {
    return false;
  } finally {
    if (snapshot) snapshot.close();
  }
}

async function hasPlaintextSQLiteHeader(filePath, fileSystem = fs) {
  let handle;
  try {
    handle = await fileSystem.open(filePath, "r");
    const header = Buffer.alloc(16);
    const result = await handle.read(header, 0, 16, 0);
    return result.bytesRead === 16 && header.toString("binary") === "SQLite format 3\0";
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  } finally {
    if (handle) await handle.close();
  }
}

async function quarantineLegacyPlaintextBackups(directoryPaths, {
  fileSystem = fs,
  clock = () => new Date(),
  excludePaths = []
} = {}) {
  const directories = [...new Set((Array.isArray(directoryPaths) ? directoryPaths : [directoryPaths])
    .filter(value => typeof value === "string" && path.isAbsolute(value))
    .map(value => path.resolve(value)))];
  const excluded = new Set(excludePaths.filter(value => typeof value === "string").map(value => path.resolve(value)));
  const quarantined = [];
  for (const directory of directories) {
    let directoryChanged = false;
    let entries;
    try {
      await requireRealBackupDirectory(directory, fileSystem);
      entries = await fileSystem.readdir(directory, { withFileTypes:true });
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    for (const entry of entries) {
      if (!entry.isFile() || !/\.(?:sqlite|db)$/i.test(entry.name) || entry.name.includes(".legacy-plaintext-")) continue;
      const sourcePath = path.join(directory, entry.name);
      if (excluded.has(path.resolve(sourcePath))) continue;
      let stat;
      try { stat = await fileSystem.lstat(sourcePath); }
      catch (error) { if (error.code === "ENOENT") continue; throw error; }
      if (!stat.isFile() || stat.isSymbolicLink() || !(await hasPlaintextSQLiteHeader(sourcePath, fileSystem))) continue;
      const extension = path.extname(sourcePath) || ".sqlite";
      const basePath = sourcePath.slice(0, -extension.length);
      const quarantinePath = basePath + ".legacy-plaintext-" +
        clock().toISOString().replace(/[:.]/g, "-") + "-" + randomUUID() + extension;
      await fileSystem.rename(sourcePath, quarantinePath);
      directoryChanged = true;
      quarantined.push(quarantinePath);
    }
    if (directoryChanged) await syncDirectory(directory, fileSystem);
  }
  return quarantined;
}

async function cleanupOrphanedBackupTemporaries(directory, fileSystem = fs) {
  let entries;
  try { entries = await fileSystem.readdir(directory, { withFileTypes:true }); }
  catch (error) {
    if (error.code === "ENOENT") return 0;
    throw error;
  }
  let removed = 0;
  let directoryChanged = false;
  const temporaryName = /^.+\.sqlite(?:\.partial(?:-[0-9a-f-]{36})?){1,2}$/i;
  const sidecars = ["-journal","-wal","-shm"];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    let baseName = entry.name;
    for (const suffix of sidecars) {
      if (baseName.endsWith(suffix)) { baseName = baseName.slice(0,-suffix.length); break; }
    }
    if (!temporaryName.test(baseName)) continue;
    for (const candidate of [baseName,...sidecars.map(suffix=>baseName+suffix)]) {
      const filePath = path.join(directory,candidate);
      try {
        const stat = await fileSystem.lstat(filePath);
        if (!stat.isFile() || stat.isSymbolicLink()) continue;
        await fileSystem.unlink(filePath);
        directoryChanged = true;
        if (candidate === baseName) removed += 1;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  }
  if (directoryChanged) await syncDirectory(directory, fileSystem);
  return removed;
}

function createAutomaticBackupService({ database, backupDirectory, retentionDays = 30, clock = () => new Date(), fileSystem = fs, verifyBackup = verifySQLiteBackup }) {
  if (!database || typeof database.backup !== "function") throw new Error("A SQLite backup provider is required.");
  if (!backupDirectory || typeof backupDirectory !== "string" || !path.isAbsolute(backupDirectory)) throw new Error("An absolute backup directory is required.");
  if (typeof verifyBackup !== "function") throw new Error("A backup verification function is required.");
  if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 365) throw new Error("Backup retention must be between 1 and 365 days.");

  let activeDirectory = path.resolve(backupDirectory);
  let activeRetentionDays = retentionDays;
  let running = null;
  let lastBackupDate = null;
  let lastPruneDate = null;
  let lastPruneRetentionDays = null;
  let lastError = null;
  let lastLegacyPlaintextQuarantined = [];
  let directorySyncSupported = null;
  let durabilityWarning = null;

  async function flushBackupDirectory(directory) {
    const supported = await syncDirectory(directory, fileSystem);
    if (supported === false) {
      directorySyncSupported = false;
      durabilityWarning = "This Windows filesystem or storage driver does not support directory metadata flushing. The backup file is verified, but sudden power-loss durability of its filename cannot be guaranteed. Older backups are being retained.";
    } else if (directorySyncSupported === null) {
      directorySyncSupported = true;
    }
    return supported;
  }

  async function pruneOldSnapshots(today) {
    const entries = await fileSystem.readdir(activeDirectory, { withFileTypes: true });
    const candidates = entries
      .filter(entry => entry.isFile() && BACKUP_NAME.test(entry.name))
      .map(entry => ({ name: entry.name, date: entry.name.slice("automatic-".length, -".sqlite".length) }))
      .sort((a, b) => b.date.localeCompare(a.date));
    // Once the filesystem reports that directory flushing is unsupported,
    // leave the directory untouched: do not quarantine or prune snapshots.
    if (directorySyncSupported === false) {
      lastPruneDate = today;
      lastPruneRetentionDays = activeRetentionDays;
      lastError = null;
      return candidates.length;
    }
    const retained = [];
    let directoryChanged = false;
    for (const candidate of candidates) {
      const filePath = path.join(activeDirectory, candidate.name);
      const info = await fileSystem.lstat(filePath).catch(error => error.code === "ENOENT" ? null : Promise.reject(error));
      if (!info) continue;
      if (info.isSymbolicLink() || !info.isFile()) throw new Error("Backup retention refused a non-regular snapshot: " + filePath);
      // Detect old plaintext files cheaply by their SQLite header. Encrypted
      // backups were verified when created and are always re-verified before
      // restore; rescanning every 5-10 GB snapshot every day is unnecessary.
      if (await hasPlaintextSQLiteHeader(filePath, fileSystem)) {
        const extension = path.extname(filePath) || ".sqlite";
        const basePath = filePath.slice(0, -extension.length);
        const quarantinePath = basePath + ".legacy-plaintext-" +
          clock().toISOString().replace(/[:.]/g, "-") + "-" + randomUUID() + extension;
        await fileSystem.rename(filePath, quarantinePath);
        directoryChanged = true;
        lastLegacyPlaintextQuarantined.push(quarantinePath);
        continue;
      }
      retained.push(candidate);
    }
    // Flush any plaintext-quarantine renames before considering retention
    // deletions. If this filesystem cannot flush, keep the remaining snapshots.
    if (directoryChanged) {
      await flushBackupDirectory(activeDirectory);
      if (directorySyncSupported === false) {
        lastPruneDate = today;
        lastPruneRetentionDays = activeRetentionDays;
        lastError = null;
        return retained.length;
      }
      directoryChanged = false;
    }
    for (const old of retained.slice(activeRetentionDays)) {
      await fileSystem.unlink(path.join(activeDirectory, old.name));
      directoryChanged = true;
    }
    if (directoryChanged) await flushBackupDirectory(activeDirectory);
    lastPruneDate = today;
    lastPruneRetentionDays = activeRetentionDays;
    lastError = null;
    return Math.min(retained.length, activeRetentionDays);
  }

  async function runIfDue() {
    if (running) return running;
    const today = indiaCalendarDate(clock());
    if (lastBackupDate === today && lastPruneDate === today && lastPruneRetentionDays === activeRetentionDays) {
      return { skipped: true, reason: "already-backed-up-today", durabilityWarning };
    }

    running = (async () => {
      lastLegacyPlaintextQuarantined = [];
      try {
        await assertSafeBackupDirectoryAncestors(activeDirectory, fileSystem);
        await fileSystem.mkdir(activeDirectory, { recursive: true });
        await requireRealBackupDirectory(activeDirectory, fileSystem);
        // The configured directory is the only active backup destination. Do not
        // revisit the constructor's former path after Owner changes destinations;
        // it may have been moved or replaced by a symlink in the meantime.
        await cleanupOrphanedBackupTemporaries(activeDirectory, fileSystem);
      } catch (error) {
        lastError = error.message || "Automatic backup failed.";
        throw error;
      }
      const finalPath = path.join(activeDirectory, `automatic-${today}.sqlite`);
      const temporaryPath = finalPath + ".partial-" + randomUUID();
      try {
        if (lastBackupDate === today) {
          const retained = await pruneOldSnapshots(today);
          return { skipped: true, reason: "already-backed-up-today", filePath: finalPath, retained, legacyPlaintextQuarantined:lastLegacyPlaintextQuarantined.slice(), durabilityWarning };
        }

        try {
          const existing = await requireRegularBackupFile(finalPath, fileSystem);
          if (existing.size > 0) {
            if (await verifyBackup(finalPath) === true) {
              await flushBackupDirectory(activeDirectory);
              lastBackupDate = today;
              const retained = await pruneOldSnapshots(today);
              return { skipped: true, reason: "today-backup-already-exists", filePath: finalPath, retained, legacyPlaintextQuarantined:lastLegacyPlaintextQuarantined.slice(), durabilityWarning };
            }
            const isPlaintext = await hasPlaintextSQLiteHeader(finalPath, fileSystem);
            const suffix = isPlaintext ? ".legacy-plaintext-" : ".corrupt-";
            const extension = path.extname(finalPath) || ".sqlite";
            const basePath = finalPath.slice(0, -extension.length);
            const quarantinePath = basePath + suffix + clock().toISOString().replace(/[:.]/g, "-") + "-" + randomUUID() + extension;
            await fileSystem.rename(finalPath, quarantinePath);
            await flushBackupDirectory(activeDirectory);
            if (isPlaintext) lastLegacyPlaintextQuarantined.push(quarantinePath);
          } else {
            await fileSystem.unlink(finalPath);
            await flushBackupDirectory(activeDirectory);
          }
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }

        await requireUnusedTemporaryPath(temporaryPath, fileSystem);
        await database.backup(temporaryPath);
        const verified = await verifyBackup(temporaryPath);
        if (verified !== true) throw new Error("Automatic backup failed SQLite integrity verification.");
        await fileSystem.rename(temporaryPath, finalPath);
        await flushBackupDirectory(activeDirectory);
        lastBackupDate = today;
        const retained = await pruneOldSnapshots(today);
        return { skipped: false, filePath: finalPath, retained, legacyPlaintextQuarantined:lastLegacyPlaintextQuarantined.slice(), durabilityWarning };
      } catch (error) {
        try { await fileSystem.unlink(temporaryPath); } catch {}
        lastError = error.message || "Automatic backup failed.";
        throw error;
      }
    })();

    try { return await running; }
    finally { running = null; }
  }

  function waitForIdle() { return running || Promise.resolve(null); }

  async function configure({ directory, retentionDays: nextRetentionDays }) {
    if (typeof directory !== "string" || !path.isAbsolute(directory)) throw new Error("Choose a valid absolute backup folder.");
    if (!Number.isInteger(nextRetentionDays) || nextRetentionDays < 1 || nextRetentionDays > 365) throw new Error("Backup retention must be between 1 and 365 days.");
    await waitForIdle();
    const nextDirectory = path.resolve(directory);
    await assertSafeBackupDirectoryAncestors(nextDirectory, fileSystem);
    await fileSystem.mkdir(nextDirectory, { recursive: true });
    await requireRealBackupDirectory(nextDirectory, fileSystem);
    activeDirectory = nextDirectory;
    activeRetentionDays = nextRetentionDays;
    lastBackupDate = null;
    lastPruneDate = null;
    lastPruneRetentionDays = null;
    lastError = null;
    directorySyncSupported = null;
    durabilityWarning = null;
    return getStatus();
  }

  async function getStatus() {
    let latestBackup = null;
    let legacyPlaintextBackupCount = 0;
    try {
      const entries = await fileSystem.readdir(activeDirectory, { withFileTypes: true });
      legacyPlaintextBackupCount = entries.filter(entry => entry.isFile() && entry.name.includes(".legacy-plaintext-")).length;
      const candidates = entries.filter(entry => entry.isFile() && BACKUP_NAME.test(entry.name))
        .map(entry => ({ name: entry.name, date: entry.name.slice("automatic-".length, -".sqlite".length) }))
        .sort((a, b) => b.date.localeCompare(a.date));
      for (const candidate of candidates) {
        const filePath = path.join(activeDirectory, candidate.name);
        let info;
        try { info = await requireRegularBackupFile(filePath, fileSystem); }
        catch (error) { if (error.code === "ENOENT") continue; if (/not a regular file/.test(error.message)) continue; throw error; }
        if (await verifyBackup(filePath) !== true) continue;
        latestBackup = { filePath, date: candidate.date, modifiedAt: info.mtime.toISOString(), sizeBytes: info.size };
        break;
      }
    } catch (error) {
      lastError = error.message || "Could not read the automatic backup folder.";
    }
    return {
      backupDirectory: activeDirectory,
      retentionDays: activeRetentionDays,
      latestBackup,
      legacyPlaintextBackupCount,
      lastLegacyPlaintextQuarantined:lastLegacyPlaintextQuarantined.slice(),
      directorySyncSupported,
      durabilityWarning,
      lastError
    };
  }

  return { runIfDue, waitForIdle, configure, getStatus };
}

module.exports = { createAutomaticBackupService, verifySQLiteBackup, indiaCalendarDate, cleanupOrphanedBackupTemporaries, quarantineLegacyPlaintextBackups };
