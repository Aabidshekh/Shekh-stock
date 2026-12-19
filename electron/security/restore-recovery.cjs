const fs = require("node:fs/promises");
const path = require("node:path");
const { verifyEncryptedDatabase } = require("./encrypted-sqlite.cjs");

const MAX_RESTORE_JOURNAL_BYTES = 16 * 1024;

async function exists(filePath, fileSystem = fs) {
  try {
    const info = await fileSystem.lstat(filePath);
    if (info.isSymbolicLink()) throw new Error("Restore recovery refused a symbolic link at " + filePath);
    return info.isFile();
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function syncDirectory(directory, fileSystem = fs) {
  let handle;
  try {
    handle = await fileSystem.open(directory, "r");
    await handle.sync();
    return true;
  } catch (error) {
    // Windows does not expose directory handles for fsync through Node on all
    // supported filesystems. File contents are still flushed before rename;
    // callers must not interpret this fallback as a power-loss guarantee.
    if (["EACCES", "EBADF", "EISDIR", "EINVAL", "ENOTSUP", "EPERM"].includes(error.code)) return false;
    throw error;
  } finally {
    if (handle) await handle.close();
  }
}

async function renameAndSyncDirectory(fromPath, toPath, fileSystem = fs) {
  await fileSystem.rename(fromPath, toPath);
  await syncDirectory(path.dirname(toPath), fileSystem);
}

async function writeJsonAtomically(filePath, value, fileSystem = fs) {
  await fileSystem.mkdir(path.dirname(filePath), { recursive:true });
  const temporaryPath = filePath + "." + require("node:crypto").randomUUID() + ".tmp";
  let handle;
  try {
    handle = await fileSystem.open(temporaryPath, "wx", 0o600);
    await handle.writeFile(JSON.stringify(value) + "\n", "utf8");
    await handle.sync();
    await handle.close();
    handle = null;
    await renameAndSyncDirectory(temporaryPath, filePath, fileSystem);
  } catch (error) {
    if (handle) { try { await handle.close(); } catch {} }
    try { await fileSystem.unlink(temporaryPath); } catch {}
    throw error;
  }
}

async function verifyPreRestoreBackup(filePath, key, fileSystem) {
  let info;
  try { info = await fileSystem.lstat(filePath); }
  catch (error) { if (error.code === "ENOENT") return false; throw error; }
  if (info.isSymbolicLink() || !info.isFile()) throw new Error("Restore recovery refused a non-regular safety-backup path: " + filePath);
  return verifyEncryptedDatabase(filePath, key) === true;
}

function validateRestoreJournal(record, activeDatabasePath, journalPath) {
  if (!record || record.version !== 1 || !["prepared","original-moved","new-installed"].includes(record.state) ||
      typeof record.restoreId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(record.restoreId)) {
    throw new Error("Interrupted restore journal is invalid. Database files were not changed.");
  }
  const activePath = path.resolve(activeDatabasePath);
  const directory = path.dirname(activePath);
  const expectedStagingDirectory = path.join(directory, ".shekh-stock-restore-" + record.restoreId);
  const expectedStagedPath = path.join(expectedStagingDirectory, path.basename(activePath));
  const expectedReplacedPath = activePath + ".replaced-" + record.restoreId;
  if (record.preRestoreBackupPath !== null && record.preRestoreBackupPath !== undefined) {
    const backupPath = path.resolve(record.preRestoreBackupPath);
    if (!path.isAbsolute(record.preRestoreBackupPath) ||
        !path.basename(backupPath).startsWith("before-restore-")) {
      throw new Error("Interrupted restore journal safety-backup path is invalid. No files were changed.");
    }
  }
  if (path.resolve(record.activePath || "") !== activePath ||
      path.resolve(record.stagingDirectory || "") !== expectedStagingDirectory ||
      path.resolve(record.stagedPath || "") !== expectedStagedPath ||
      path.resolve(record.replacedPath || "") !== expectedReplacedPath) {
    throw new Error("Interrupted restore journal paths do not match the active Shekh Stock database. No files were changed.");
  }
  return {
    activePath,
    stagingDirectory:expectedStagingDirectory,
    stagedPath:expectedStagedPath,
    replacedPath:expectedReplacedPath
  };
}

async function writeRestoreJournal({ journalPath, activePath, stagingDirectory, stagedPath, replacedPath, preRestoreBackupPath, restoreId, state, fileSystem = fs }) {
  const record = { version:1, restoreId, activePath, stagingDirectory, stagedPath, replacedPath, preRestoreBackupPath:preRestoreBackupPath || null, state };
  validateRestoreJournal(record, activePath, journalPath);
  try {
    await fileSystem.access(journalPath);
    throw new Error("An interrupted database restore must be recovered before another restore can start.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  await writeJsonAtomically(journalPath, record, fileSystem);
  return record;
}

async function updateRestoreJournal({ journalPath, record, state, fileSystem = fs }) {
  const updated = { ...record, state };
  validateRestoreJournal(updated, record.activePath, journalPath);
  await writeJsonAtomically(journalPath, updated, fileSystem);
  return updated;
}

async function clearRestoreJournal({ journalPath, fileSystem = fs }) {
  try {
    await fileSystem.unlink(journalPath);
    await syncDirectory(path.dirname(journalPath), fileSystem);
  } catch (error) { if (error.code !== "ENOENT") throw error; }
}

async function cleanupStaging(stagingDirectory, fileSystem) {
  try { await fileSystem.rm(stagingDirectory, { recursive:true, force:true, maxRetries:10, retryDelay:100 }); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}

async function recoverInterruptedRestore({ activeDatabasePath, journalPath = path.join(path.dirname(activeDatabasePath), "security", "restore-journal.json"), key, fileSystem = fs }) {
  let record;
  try {
    const journalInfo = await fileSystem.lstat(journalPath);
    if (journalInfo.isSymbolicLink() || !journalInfo.isFile()) {
      throw new Error("Restore journal is not a regular file.");
    }
    if (journalInfo.size > MAX_RESTORE_JOURNAL_BYTES) {
      throw new Error("Restore journal exceeds the safe size limit.");
    }
    const handle = await fileSystem.open(journalPath, "r");
    try {
      const openedInfo = await handle.stat();
      if (!openedInfo.isFile() || openedInfo.size > MAX_RESTORE_JOURNAL_BYTES) {
        throw new Error("Restore journal exceeds the safe size limit or is not a regular file.");
      }
      // Read at most one byte beyond the fixed limit. This also bounds memory
      // if the file grows after lstat() while startup recovery is reading it.
      const buffer = Buffer.alloc(MAX_RESTORE_JOURNAL_BYTES + 1);
      let offset = 0;
      while (offset < buffer.length) {
        const result = await handle.read(buffer, offset, buffer.length - offset, offset);
        if (!result.bytesRead) break;
        offset += result.bytesRead;
      }
      if (offset > MAX_RESTORE_JOURNAL_BYTES) {
        throw new Error("Restore journal exceeds the safe size limit.");
      }
      record = JSON.parse(buffer.subarray(0, offset).toString("utf8"));
    } finally {
      await handle.close();
    }
  } catch (error) {
    if (error.code === "ENOENT") return { recovered:false };
    throw new Error("Interrupted restore journal is unreadable. Database files were left untouched: " + error.message);
  }
  const paths = validateRestoreJournal(record, activeDatabasePath, journalPath);
  const activeExists = await exists(paths.activePath, fileSystem);
  const replacedExists = await exists(paths.replacedPath, fileSystem);
  const stagedExists = await exists(paths.stagedPath, fileSystem);

  // The original was moved but the replacement was not installed: restore
  // the original path before key loading, so startup cannot create a new DB.
  if (!activeExists && replacedExists) {
    if (!key) {
      // Keep the preserved original in place until its key and integrity are checked.
      await fileSystem.copyFile(paths.replacedPath, paths.activePath);
      return { recovered:false, pending:true, action:"copied-preserved-database" };
    }
    await renameAndSyncDirectory(paths.replacedPath, paths.activePath, fileSystem);
    if (await verifyEncryptedDatabase(paths.activePath, key) !== true) {
      throw new Error("The preserved pre-restore database failed key or integrity verification. It remains at " + paths.activePath);
    }
    await cleanupStaging(paths.stagingDirectory, fileSystem);
    await clearRestoreJournal({ journalPath, fileSystem });
    return { recovered:true, action:"rolled-back", databasePath:paths.activePath };
  }

  if (!key) return { recovered:false, pending:true };

  if (activeExists && await verifyEncryptedDatabase(paths.activePath, key) === true) {
    const safetyBackupVerified = typeof record.preRestoreBackupPath === "string" &&
      await verifyPreRestoreBackup(record.preRestoreBackupPath, key, fileSystem) === true;
    if (replacedExists && safetyBackupVerified) {
      await fileSystem.unlink(paths.replacedPath);
      await syncDirectory(path.dirname(paths.activePath), fileSystem);
    }
    const failedPath = paths.activePath + ".failed-restore-" + record.restoreId;
    try { await fileSystem.unlink(failedPath); await syncDirectory(path.dirname(paths.activePath), fileSystem); } catch (error) { if (error.code !== "ENOENT") throw error; }
    await cleanupStaging(paths.stagingDirectory, fileSystem);
    await clearRestoreJournal({ journalPath, fileSystem });
    return {
      recovered:true,
      action:"completed",
      databasePath:paths.activePath,
      preservedOriginalPath:replacedExists && !safetyBackupVerified ? paths.replacedPath : null
    };
  }

  if (activeExists && replacedExists && await verifyEncryptedDatabase(paths.replacedPath, key) === true) {
    const failedPath = paths.activePath + ".failed-restore-" + record.restoreId;
    await renameAndSyncDirectory(paths.activePath, failedPath, fileSystem);
    try {
      await renameAndSyncDirectory(paths.replacedPath, paths.activePath, fileSystem);
      if (await verifyEncryptedDatabase(paths.activePath, key) !== true) {
        throw new Error("The preserved pre-restore database failed verification after rollback.");
      }
    } catch (error) {
      try { await renameAndSyncDirectory(paths.activePath, paths.replacedPath, fileSystem); } catch {}
      try { await renameAndSyncDirectory(failedPath, paths.activePath, fileSystem); } catch {}
      throw new Error("Interrupted restore rollback failed. Preserve " + paths.replacedPath + " and " + failedPath + ". " + error.message);
    }
    try { await fileSystem.unlink(failedPath); await syncDirectory(path.dirname(paths.activePath), fileSystem); } catch {}
    await cleanupStaging(paths.stagingDirectory, fileSystem);
    await clearRestoreJournal({ journalPath, fileSystem });
    return { recovered:true, action:"rolled-back", databasePath:paths.activePath };
  }

  if (activeExists && stagedExists &&
      (!replacedExists || await verifyEncryptedDatabase(paths.replacedPath, key) !== true) &&
      await verifyEncryptedDatabase(paths.stagedPath, key) === true) {
    const failedPath = paths.activePath + ".failed-restore-" + record.restoreId;
    await renameAndSyncDirectory(paths.activePath, failedPath, fileSystem);
    try {
      await renameAndSyncDirectory(paths.stagedPath, paths.activePath, fileSystem);
      if (await verifyEncryptedDatabase(paths.activePath, key) !== true) {
        throw new Error("The staged encrypted restore failed verification after installation.");
      }
    } catch (error) {
      try { await renameAndSyncDirectory(paths.activePath, paths.stagedPath, fileSystem); } catch {}
      try { await renameAndSyncDirectory(failedPath, paths.activePath, fileSystem); } catch {}
      throw new Error("Interrupted restore candidate could not be installed safely. " + error.message);
    }
    try { await fileSystem.unlink(failedPath); } catch {}
    await cleanupStaging(paths.stagingDirectory, fileSystem);
    await clearRestoreJournal({ journalPath, fileSystem });
    return {
      recovered:true,
      action:"completed",
      databasePath:paths.activePath,
      preservedUnverifiedOriginal:replacedExists ? paths.replacedPath : null
    };
  }

  if (!activeExists && !replacedExists && stagedExists && await verifyEncryptedDatabase(paths.stagedPath, key) === true) {
    await renameAndSyncDirectory(paths.stagedPath, paths.activePath, fileSystem);
    if (await verifyEncryptedDatabase(paths.activePath, key) !== true) {
      throw new Error("Interrupted encrypted restore could not be verified after installation.");
    }
    await cleanupStaging(paths.stagingDirectory, fileSystem);
    await clearRestoreJournal({ journalPath, fileSystem });
    return { recovered:true, action:"completed", databasePath:paths.activePath };
  }

  if (typeof record.preRestoreBackupPath === "string" &&
      await verifyPreRestoreBackup(record.preRestoreBackupPath, key, fileSystem) === true) {
    const failedPath = paths.activePath + ".failed-restore-" + record.restoreId;
    if (activeExists) await renameAndSyncDirectory(paths.activePath, failedPath, fileSystem);
    try {
      await fileSystem.copyFile(record.preRestoreBackupPath, paths.activePath);
      await syncDirectory(path.dirname(paths.activePath), fileSystem);
      if (await verifyEncryptedDatabase(paths.activePath, key) !== true) {
        throw new Error("The encrypted pre-restore safety backup failed verification after recovery.");
      }
    } catch (error) {
      if (activeExists) {
        try { await renameAndSyncDirectory(failedPath, paths.activePath, fileSystem); } catch {}
      }
      throw new Error("The encrypted pre-restore safety backup could not be restored. " + error.message);
    }
    try { await fileSystem.unlink(failedPath); } catch {}
    await cleanupStaging(paths.stagingDirectory, fileSystem);
    await clearRestoreJournal({ journalPath, fileSystem });
    return {
      recovered:true,
      action:"rolled-back",
      databasePath:paths.activePath,
      preservedOriginalPath:replacedExists ? paths.replacedPath : null
    };
  }

  throw new Error(
    "Interrupted database restore could not be recovered safely. Preserve these files: " +
    [paths.activePath, paths.replacedPath, paths.stagedPath].join(", ")
  );
}

module.exports = {
  writeRestoreJournal,
  updateRestoreJournal,
  clearRestoreJournal,
  recoverInterruptedRestore,
  validateRestoreJournal,
  syncDirectory,
  renameAndSyncDirectory,
  MAX_RESTORE_JOURNAL_BYTES
};
