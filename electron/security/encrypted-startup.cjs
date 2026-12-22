const fs = require("node:fs/promises");
const { existsSync, createReadStream } = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const PlainDatabase = require("better-sqlite3-multiple-ciphers");
const { createDatabaseKeyStore } = require("./database-key-store.cjs");
const { wrapDatabaseKey, unwrapDatabaseKey } = require("./recovery-key.cjs");
const { verifyEncryptedDatabase } = require("./encrypted-sqlite.cjs");
const { encryptPlaintextDatabaseCopy, copyEncryptedDatabaseAtomically, verifyDatabaseContentsMatch, checkpointPlaintextDatabase, cleanupOrphanedMigrationStaging, cleanupOrphanedMigrationCandidatesInDirectory } = require("./plaintext-migration.cjs");
const { recoverInterruptedRestore, validateRestoreJournal } = require("./restore-recovery.cjs");

const SQLITE_HEADER = "SQLite format 3\0";

function quoteIdentifier(value) {
  return '"' + String(value).replace(/"/g, '""') + '"';
}

async function fileExists(filePath, fileSystem = fs) {
  try {
    const stat = await fileSystem.lstat(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) {
      throw new Error("Database security path must be a regular file, not a symbolic link or directory: " + filePath);
    }
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function writeJsonAtomically(filePath, value, fileSystem = fs) {
  await fileSystem.mkdir(path.dirname(filePath), { recursive:true });
  const temporaryPath = filePath + "." + crypto.randomUUID() + ".tmp";
  let handle;
  try {
    handle = await fileSystem.open(temporaryPath, "wx", 0o600);
    await handle.writeFile(JSON.stringify(value) + "\n", "utf8");
    await handle.sync();
    await handle.close();
    handle = null;
    await fileSystem.rename(temporaryPath, filePath);
  } catch (error) {
    if (handle) { try { await handle.close(); } catch {} }
    try { await fileSystem.unlink(temporaryPath); } catch {}
    throw error;
  }
}

async function readJson(filePath, fileSystem = fs) {
  try {
    const info = await fileSystem.lstat(filePath);
    if (info.isSymbolicLink() || !info.isFile()) {
      throw new Error("Security recovery record must be a regular file, not a symbolic link or directory.");
    }
    return JSON.parse(await fileSystem.readFile(filePath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw new Error("Security recovery record is unreadable or corrupt: " + error.message);
  }
}

async function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

async function inspectPlaintextDatabase(filePath, { fileSystem = fs } = {}) {
  const handle = await fileSystem.open(filePath, "r");
  const header = Buffer.alloc(16);
  try { await handle.read(header, 0, header.length, 0); }
  finally { await handle.close(); }
  if (header.toString("binary") !== SQLITE_HEADER) {
    throw new Error("The legacy database is not a recognized plaintext SQLite file. It was not opened or changed.");
  }

  let db;
  try {
    db = new PlainDatabase(filePath, { readonly:true, fileMustExist:true });
    const integrity = db.pragma("quick_check");
    if (!Array.isArray(integrity) || integrity.length !== 1 || integrity[0].quick_check !== "ok") {
      throw new Error("The legacy database failed SQLite integrity verification.");
    }
    const violations = db.pragma("foreign_key_check");
    if (!Array.isArray(violations) || violations.length) {
      throw new Error("The legacy database contains foreign-key violations.");
    }
    const schemaRow = db.prepare("SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations").get();
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all().map(row => row.name);
    const rowCounts = tables.map(name => {
      const count = db.prepare("SELECT COUNT(*) AS count FROM " + quoteIdentifier(name)).get().count;
      return { name, count };
    });
    return {
      schemaVersion:schemaRow.version,
      tableCount:tables.length,
      rowCount:rowCounts.reduce((total, row) => total + row.count, 0),
      rowCounts
    };
  } finally {
    if (db) db.close();
  }
}

function isStructurallyValidRecoveryRecord(record) {
  if (!record || record.version !== 1 || record.algorithm !== "aes-256-gcm") return false;
  const fields = [
    ["salt",16],
    ["nonce",12],
    ["ciphertext",32],
    ["tag",16]
  ];
  return fields.every(([name, expectedLength]) => {
    const encoded = record[name];
    if (typeof encoded !== "string" || !encoded) return false;
    const decoded = Buffer.from(encoded, "base64");
    return decoded.length === expectedLength && decoded.toString("base64") === encoded;
  });
}

async function ensureRecoveryCode({ key, recoveryRecordPath, confirmationPath, dialog, fileSystem = fs, clock = () => new Date(), force = false }) {
  const confirmed = await fileExists(confirmationPath, fileSystem);
  const existingRecord = await readJson(recoveryRecordPath, fileSystem);
  if (!force && confirmed && isStructurallyValidRecoveryRecord(existingRecord)) {
    return { shown:false };
  }

  const wrapped = wrapDatabaseKey(key);
  const pendingRecordPath = recoveryRecordPath + ".pending-" + crypto.randomUUID();
  await writeJsonAtomically(pendingRecordPath, wrapped.record, fileSystem);
  try {
    const result = await dialog.showMessageBox({
      type:"warning",
      title:"Save your Shekh Stock recovery code",
      message:"Save this recovery code somewhere separate from this PC.",
      detail:
        "This code is the only recovery method if the Windows-protected database key is lost. " +
        "Write it down or save it to a separate USB drive. Do not save it beside the database or its backups.\\n\\n" +
        wrapped.recoveryCode,
      buttons:["I have saved the recovery code","Cancel"],
      defaultId:0,
      cancelId:1,
      noLink:true
    });
    if (result.response !== 0) {
      throw new Error("Recovery-code setup was cancelled. The database was not opened or migrated.");
    }
    await fileSystem.rename(pendingRecordPath, recoveryRecordPath);
    await writeJsonAtomically(confirmationPath, {
      version:1,
      confirmedAt:clock().toISOString()
    }, fileSystem);
    return { shown:true };
  } finally {
    try { await fileSystem.unlink(pendingRecordPath); } catch {}
  }
}

function signMigrationReceipt(receipt, key) {
  const payload = { ...receipt };
  delete payload.mac;
  const mac = crypto.createHmac("sha256", key).update(JSON.stringify(payload)).digest("hex");
  return { ...payload, mac };
}

function verifyMigrationReceipt(receipt, key) {
  if (!receipt || !Buffer.isBuffer(key) || key.length !== 32 ||
      typeof receipt.mac !== "string" || !/^[a-f0-9]{64}$/i.test(receipt.mac)) return false;
  const payload = { ...receipt };
  delete payload.mac;
  const expected = crypto.createHmac("sha256", key).update(JSON.stringify(payload)).digest();
  const supplied = Buffer.from(receipt.mac, "hex");
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

async function recoverDatabaseKey({ encryptedDatabasePath, additionalDatabasePaths = [], recoveryRecordPath, keyStore, dialog, fileSystem = fs }) {
  const record = await readJson(recoveryRecordPath, fileSystem);
  if (!record) throw new Error("The protected database key is missing and no recovery record exists. The encrypted database was left untouched.");
  const picked = await dialog.showOpenDialog({
    title:"Choose the separate Shekh Stock recovery-code file",
    buttonLabel:"Recover database key",
    properties:["openFile"],
    filters:[{name:"Recovery code text file",extensions:["txt","key"]}]
  });
  if (picked.canceled || !picked.filePaths?.[0]) {
    throw new Error("Database-key recovery was cancelled. The encrypted database was left untouched.");
  }

  const recoveryCode = (await fileSystem.readFile(picked.filePaths[0], "utf8")).trim();
  const key = unwrapDatabaseKey(record, recoveryCode);
  const candidates = [...new Set([encryptedDatabasePath, ...additionalDatabasePaths])];
  let verifiedPath = null;
  for (const candidatePath of candidates) {
    if (await verifyEncryptedDatabase(candidatePath, key) === true) {
      verifiedPath = candidatePath;
      break;
    }
  }
  if (!verifiedPath) {
    key.fill(0);
    throw new Error("The recovery code did not unlock any valid encrypted Shekh Stock database or restore candidate. No files were changed.");
  }
  try { await keyStore.save(key); }
  catch (error) {
    key.fill(0);
    throw new Error("The database key was recovered but could not be re-protected by Windows. The database was not opened. " + error.message);
  }
  return key;
}

async function prepareEncryptedDatabase({
  userDataPath,
  safeStorage,
  dialog,
  fileSystem = fs,
  clock = () => new Date(),
  encryptedDatabasePath = path.join(userDataPath, "shekh-stock.encrypted.sqlite"),
  legacyDatabasePath = path.join(userDataPath, "shekh-stock.sqlite"),
  keyFilePath = path.join(userDataPath, "security", "database-key.json"),
  recoveryRecordPath = path.join(userDataPath, "security", "database-key-recovery.json"),
  recoveryConfirmationPath = path.join(userDataPath, "security", "recovery-code-confirmed.json"),
  backupDirectory = path.join(userDataPath, "backups")
}) {
  for (const value of [userDataPath, encryptedDatabasePath, legacyDatabasePath, keyFilePath, recoveryRecordPath, recoveryConfirmationPath, backupDirectory]) {
    if (typeof value !== "string" || !path.isAbsolute(value)) throw new Error("Encrypted database paths must be absolute.");
  }

  const restoreJournalPath = path.join(userDataPath, "security", "restore-journal.json");
  await cleanupOrphanedMigrationCandidatesInDirectory(backupDirectory, fileSystem);
  await cleanupOrphanedMigrationStaging({ destinationPath:encryptedDatabasePath, fileSystem });
  await cleanupOrphanedMigrationStaging({ destinationPath:legacyDatabasePath, fileSystem });

  // Restore may have moved the old active file just before power loss.
  // Recreate the active path from the preserved encrypted file before key
  // loading, but keep the journal until the key authenticates it.
  let restoreRecoveryResult = await recoverInterruptedRestore({
    activeDatabasePath:encryptedDatabasePath,
    journalPath:restoreJournalPath,
    fileSystem
  });

  let encryptedExists = await fileExists(encryptedDatabasePath, fileSystem);
  const legacyExists = await fileExists(legacyDatabasePath, fileSystem);
  let restoreJournalExists = await fileExists(restoreJournalPath, fileSystem);
  const keyStore = createDatabaseKeyStore({
    safeStorage,
    keyFilePath,
    databaseExists:() => existsSync(encryptedDatabasePath) || existsSync(restoreJournalPath),
    fileSystem
  });

  async function restoreCandidatePaths() {
    if (!restoreJournalExists) return [];
    const record = await readJson(restoreJournalPath, fileSystem);
    const paths = validateRestoreJournal(record, encryptedDatabasePath);
    return [paths.replacedPath, paths.stagedPath];
  }

  const migrationReceiptPath = path.join(userDataPath, "security", "database-encryption-migration.json");
  async function loadMigrationReceipt() {
    if (!legacyExists) return null;
    try {
      const receipt = await readJson(migrationReceiptPath, fileSystem);
      if (verifyMigrationReceipt(receipt, key) &&
          receipt.version === 1 &&
          receipt.legacyDatabasePath === legacyDatabasePath &&
          receipt.encryptedDatabasePath === encryptedDatabasePath &&
          typeof receipt.sourceSha256 === "string" &&
          /^[a-f0-9]{64}$/i.test(receipt.sourceSha256) &&
          typeof receipt.preMigrationBackupPath === "string" &&
          path.isAbsolute(receipt.preMigrationBackupPath) &&
          typeof receipt.preMigrationBackupSha256 === "string" &&
          /^[a-f0-9]{64}$/i.test(receipt.preMigrationBackupSha256)) {
        // The active encrypted database can continue to run if an old backup
        // is missing or damaged. The owner deletion control independently
        // requires that backup to pass its hash and encryption checks.
        return receipt;
      }
    } catch {}

    // Recover only an interrupted first migration: the active encrypted DB
    // must still match the original plaintext DB byte-for-byte at the logical
    // schema/row level. If the app has already used the encrypted DB and the
    // receipt was later lost, the mismatch intentionally blocks auto-recovery.
    if (await verifyDatabaseContentsMatch({
      plaintextPath:legacyDatabasePath,
      encryptedPath:encryptedDatabasePath,
      key
    }) !== true) return null;

    const sourceDigest = await sha256File(legacyDatabasePath);
    const preMigrationBackupPath = path.join(
      backupDirectory,
      "pre-encryption-legacy-" + sourceDigest.slice(0,20) + ".sqlite"
    );
    if (await fileExists(preMigrationBackupPath,fileSystem)) {
      if (await verifyEncryptedDatabase(preMigrationBackupPath,key) !== true ||
          await verifyDatabaseContentsMatch({plaintextPath:legacyDatabasePath,encryptedPath:preMigrationBackupPath,key}) !== true) {
        return null;
      }
    } else {
      await encryptPlaintextDatabaseCopy({
        sourcePath:legacyDatabasePath,
        destinationPath:preMigrationBackupPath,
        key,
        fileSystem
      });
      if (await verifyDatabaseContentsMatch({plaintextPath:legacyDatabasePath,encryptedPath:preMigrationBackupPath,key}) !== true) {
        return null;
      }
    }
    const preview = await inspectPlaintextDatabase(legacyDatabasePath,{fileSystem});
    const sourceStat = await fileSystem.stat(legacyDatabasePath);
    const receipt = signMigrationReceipt({
      version:1,
      legacyDatabasePath,
      encryptedDatabasePath,
      preMigrationBackupPath,
      preMigrationBackupSha256:await sha256File(preMigrationBackupPath),
      sourceSha256:sourceDigest,
      sourceSizeBytes:sourceStat.size,
      sourceMtimeMs:sourceStat.mtimeMs,
      schemaVersion:preview.schemaVersion,
      tableCount:preview.tableCount,
      rowCount:preview.rowCount,
      migratedAt:clock().toISOString(),
      legacyRemovedAt:null
    },key);
    await writeJsonAtomically(migrationReceiptPath,receipt,fileSystem);
    return receipt;
  }

  let key;
  try {
    key = await keyStore.loadOrCreate();
  } catch (keyError) {
    if ((!encryptedExists && !restoreJournalExists) || /secure key storage is unavailable/i.test(keyError.message || "")) {
      throw keyError;
    }
    key = await recoverDatabaseKey({
      encryptedDatabasePath,
      additionalDatabasePaths:await restoreCandidatePaths(),
      recoveryRecordPath,
      keyStore,
      dialog,
      fileSystem
    });
  }

  try {
    if (restoreJournalExists) {
      try {
        restoreRecoveryResult = await recoverInterruptedRestore({
          activeDatabasePath:encryptedDatabasePath,
          journalPath:restoreJournalPath,
          key,
          fileSystem
        });
      } catch (restoreError) {
        key.fill(0);
        key = await recoverDatabaseKey({
          encryptedDatabasePath,
          additionalDatabasePaths:await restoreCandidatePaths(),
          recoveryRecordPath,
          keyStore,
          dialog,
          fileSystem
        });
        restoreRecoveryResult = await recoverInterruptedRestore({
          activeDatabasePath:encryptedDatabasePath,
          journalPath:restoreJournalPath,
          key,
          fileSystem
        });
      }
      encryptedExists = await fileExists(encryptedDatabasePath, fileSystem);
      restoreJournalExists = await fileExists(restoreJournalPath, fileSystem);
    }

    if (encryptedExists) {
      if (await verifyEncryptedDatabase(encryptedDatabasePath, key) !== true) {
        key.fill(0);
        key = await recoverDatabaseKey({
          encryptedDatabasePath,
          recoveryRecordPath,
          keyStore,
          dialog,
          fileSystem
        });
      }
      if (await verifyEncryptedDatabase(encryptedDatabasePath, key) !== true) {
        throw new Error("The encrypted database failed authentication or integrity checks. It was not replaced.");
      }
      await ensureRecoveryCode({
        key, recoveryRecordPath, confirmationPath:recoveryConfirmationPath, dialog, fileSystem, clock
      });
      const migrationReceipt = await loadMigrationReceipt();
      if (legacyExists && !migrationReceipt) {
        throw new Error(
          "Both encrypted and plaintext databases exist, but their migration relationship could not be verified. " +
          "To protect your stock, IMEI and sales data, startup has stopped without changing either database. " +
          "Keep both files and restore only after a verified comparison."
        );
      }
      return {
        key,
        databasePath:encryptedDatabasePath,
        legacyPlaintextPath:legacyExists ? legacyDatabasePath : null,
        preMigrationBackupPath:migrationReceipt?.preMigrationBackupPath || null,
        migrationReceipt,
        restoreRecovery:restoreRecoveryResult
      };
    }

    if (restoreJournalExists) {
      throw new Error("An interrupted database restore is still unresolved. No new database was created.");
    }

    if (legacyExists) {
      const preview = await inspectPlaintextDatabase(legacyDatabasePath, { fileSystem });
      const consent = await dialog.showMessageBox({
        type:"warning",
        title:"Encrypt your existing Shekh Stock database",
        message:"An existing plaintext Shekh Stock database was found.",
        detail:
          "Schema version: " + preview.schemaVersion + "\n" +
          "Tables: " + preview.tableCount + "\n" +
          "Total rows: " + preview.rowCount + "\n\n" +
          "Shekh Stock will create a verified encrypted backup and a separate encrypted database. " +
          "Your original database will remain unchanged for rollback and will not be deleted automatically.",
        buttons:["Encrypt and continue","Cancel"],
        defaultId:0,
        cancelId:1,
        noLink:true
      });
      if (consent.response !== 0) {
        throw new Error("Database encryption migration was cancelled. Your original database was not changed.");
      }

      await ensureRecoveryCode({
        key, recoveryRecordPath, confirmationPath:recoveryConfirmationPath, dialog, fileSystem, clock
      });
      // Existing installs commonly retain SQLite WAL/SHM sidecars after a
      // previous run or interrupted shutdown. Recover and checkpoint them
      // automatically before hashing, backing up, or copying the legacy DB.
      await checkpointPlaintextDatabase(legacyDatabasePath, { fileSystem });
      await fileSystem.mkdir(backupDirectory, { recursive:true });
      const sourceDigest = await sha256File(legacyDatabasePath);
      const preMigrationBackupPath = path.join(
        backupDirectory,
        "pre-encryption-legacy-" + sourceDigest.slice(0, 20) + ".sqlite"
      );
      await cleanupOrphanedMigrationStaging({ destinationPath:preMigrationBackupPath, fileSystem });
      if (await fileExists(preMigrationBackupPath, fileSystem)) {
        if (await verifyEncryptedDatabase(preMigrationBackupPath, key) !== true) {
          throw new Error("The existing pre-encryption backup path is occupied by an invalid file. It was not overwritten.");
        }
      } else {
        await encryptPlaintextDatabaseCopy({
          sourcePath:legacyDatabasePath,
          destinationPath:preMigrationBackupPath,
          key,
          fileSystem
        });
      }
      if (await sha256File(legacyDatabasePath) !== sourceDigest) {
        throw new Error("The original plaintext database changed during encryption. The encrypted candidate was not installed; the original remains untouched.");
      }
      const postMigrationPreview = await inspectPlaintextDatabase(legacyDatabasePath, { fileSystem });
      if (postMigrationPreview.schemaVersion !== preview.schemaVersion ||
          postMigrationPreview.tableCount !== preview.tableCount ||
          postMigrationPreview.rowCount !== preview.rowCount) {
        throw new Error("The original database changed during migration. The encrypted candidate was not installed.");
      }
      await copyEncryptedDatabaseAtomically({
        sourcePath:preMigrationBackupPath,
        destinationPath:encryptedDatabasePath,
        key,
        fileSystem
      });
      if (await sha256File(legacyDatabasePath) !== sourceDigest) {
        throw new Error("The original plaintext database changed before migration could be finalized. The encrypted copy was kept separate and the original was not removed.");
      }
      if (await verifyEncryptedDatabase(encryptedDatabasePath, key) !== true) {
        throw new Error("Encrypted migration output failed final verification. The original plaintext database remains untouched.");
      }
      const sourceStat = await fileSystem.stat(legacyDatabasePath);
      const preMigrationBackupSha256 = await sha256File(preMigrationBackupPath);
      const migrationReceipt = {
        version:1,
        legacyDatabasePath,
        encryptedDatabasePath,
        preMigrationBackupPath,
        preMigrationBackupSha256,
        sourceSha256:sourceDigest,
        sourceSizeBytes:sourceStat.size,
        sourceMtimeMs:sourceStat.mtimeMs,
        schemaVersion:preview.schemaVersion,
        tableCount:preview.tableCount,
        rowCount:preview.rowCount,
        migratedAt:clock().toISOString(),
        legacyRemovedAt:null
      };
      const signedMigrationReceipt = signMigrationReceipt(migrationReceipt, key);
      await writeJsonAtomically(migrationReceiptPath, signedMigrationReceipt, fileSystem);
      return {
        key,
        databasePath:encryptedDatabasePath,
        legacyPlaintextPath:legacyDatabasePath,
        preMigrationBackupPath,
        migrationPreview:preview,
        migrationReceipt:signedMigrationReceipt,
        sourceSha256:sourceDigest,
        restoreRecovery:restoreRecoveryResult
      };
    }

    await ensureRecoveryCode({
      key, recoveryRecordPath, confirmationPath:recoveryConfirmationPath, dialog, fileSystem, clock
    });
    return { key, databasePath:encryptedDatabasePath, legacyPlaintextPath:null, restoreRecovery:restoreRecoveryResult };
  } catch (error) {
    if (Buffer.isBuffer(key)) key.fill(0);
    throw error;
  }
}

module.exports = {
  prepareEncryptedDatabase,
  inspectPlaintextDatabase,
  ensureRecoveryCode,
  recoverDatabaseKey,
  signMigrationReceipt,
  verifyMigrationReceipt
};
