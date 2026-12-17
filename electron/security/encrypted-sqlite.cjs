const fs = require("node:fs/promises");
const fsSync = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3-multiple-ciphers");

const CIPHER = "chacha20";

function quoteSqlString(value) {
  if (typeof value !== "string" || value.includes("\0")) throw new Error("Invalid SQLite file path.");
  return "'" + value.replace(/'/g, "''") + "'";
}

function openEncrypted(filePath, key, options = {}) {
  const db = new Database(filePath, options);
  try {
    db.pragma(`cipher = '${CIPHER}'`);
    db.key(key);
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");
    return db;
  } catch (error) {
    try { db.close(); } catch {}
    throw error;
  }
}

function verifyEncryptedDatabase(filePath, key) {
  let db;
  try {
    const info = fsSync.lstatSync(filePath);
    if (info.isSymbolicLink() || !info.isFile()) return false;
    db = openEncrypted(filePath, key, { readonly:true, fileMustExist:true });
    const integrity = db.pragma("quick_check");
    if (!Array.isArray(integrity) || integrity.length !== 1 || integrity[0].quick_check !== "ok") return false;
    const violations = db.pragma("foreign_key_check");
    return Array.isArray(violations) && violations.length === 0;
  } catch {
    return false;
  } finally {
    if (db) db.close();
  }
}

async function backupEncryptedDatabase({ database, key, destinationPath, fileSystem = fs }) {
  if (!database?.open || typeof database.exec !== "function") throw new Error("An open encrypted database connection is required.");
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("A 256-bit database key is required.");
  if (typeof destinationPath !== "string" || !path.isAbsolute(destinationPath)) throw new Error("An absolute backup path is required.");

  const destination = path.resolve(destinationPath);
  const source = typeof database.name === "string" && database.name !== ":memory:" ? path.resolve(database.name) : null;
  if (source && source === destination) throw new Error("The active database cannot be used as its own backup.");
  await fileSystem.mkdir(path.dirname(destination), { recursive:true });
  try {
    await fileSystem.access(destination);
    throw new Error("Backup destination already exists; refusing to overwrite it.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const temporary = destination + ".partial-" + crypto.randomUUID();
  try {
    // VACUUM INTO writes a consistent snapshot through this encrypted connection.
    // Do not use better-sqlite3's generic backup() here: it opens its own
    // destination connection and does not accept the source encryption key.
    database.exec("VACUUM INTO " + quoteSqlString(temporary));
    if (await verifyEncryptedDatabase(temporary, key) !== true) {
      throw new Error("Encrypted backup failed authenticated integrity verification.");
    }
    const header = Buffer.alloc(16);
    const handle = await fileSystem.open(temporary, "r");
    try { await handle.read(header, 0, header.length, 0); }
    finally { await handle.close(); }
    if (header.toString("binary") === "SQLite format 3\0") {
      throw new Error("Backup provider produced a plaintext SQLite file; refusing to publish it.");
    }
    await assertNoSQLiteSidecars(temporary,fileSystem,"Encrypted backup candidate");
    await fileSystem.rename(temporary, destination);
    return { success:true, destinationPath:destination };
  } catch (error) {
    for (const suffix of ["","-journal","-wal","-shm"]) {
      try { await fileSystem.unlink(temporary + suffix); } catch {}
    }
    throw error;
  }
}

async function assertNoSQLiteSidecars(databasePath, fileSystem = fs, label = "SQLite file") {
  for (const suffix of ["-journal","-wal", "-shm"]) {
    try {
      const info = await fileSystem.lstat(databasePath + suffix);
      if (info.isSymbolicLink() || !info.isFile()) {
        throw new Error(label + " has an unsafe SQLite " + suffix.slice(1) + " sidecar path.");
      }
      throw new Error(label + " has an SQLite " + suffix.slice(1) + " sidecar. Close/checkpoint it or create a self-contained backup before copying.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

async function restoreEncryptedDatabaseFile({ sourcePath, destinationPath, key, fileSystem = fs }) {
  if (typeof sourcePath !== "string" || !path.isAbsolute(sourcePath)) throw new Error("An absolute encrypted backup path is required.");
  if (typeof destinationPath !== "string" || !path.isAbsolute(destinationPath)) throw new Error("An absolute database destination path is required.");
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("A 256-bit database key is required.");

  const source = path.resolve(sourcePath);
  const destination = path.resolve(destinationPath);
  if (source === destination) throw new Error("The backup cannot be restored over itself.");
  await assertNoSQLiteSidecars(source, fileSystem, "Encrypted backup");
  await assertNoSQLiteSidecars(destination, fileSystem, "Restore destination");
  if (await verifyEncryptedDatabase(source, key) !== true) {
    throw new Error("Encrypted backup failed key or integrity verification; destination was not changed.");
  }

  await fileSystem.mkdir(path.dirname(destination), { recursive:true });
  const temporary = destination + ".restore-" + crypto.randomUUID();
  const previous = destination + ".previous-" + crypto.randomUUID();
  let previousMoved = false;
  let restoredInstalled = false;
  try {
    await fileSystem.copyFile(source, temporary);
    if (await verifyEncryptedDatabase(temporary, key) !== true) {
      throw new Error("Staged encrypted restore failed verification.");
    }
    try {
      await fileSystem.rename(destination, previous);
      previousMoved = true;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    await fileSystem.rename(temporary, destination);
    restoredInstalled = true;
    if (await verifyEncryptedDatabase(destination, key) !== true) {
      throw new Error("Restored database failed final verification.");
    }
    if (previousMoved) await fileSystem.unlink(previous);
    return { success:true, destinationPath:destination };
  } catch (error) {
    if (restoredInstalled) {
      try { await fileSystem.unlink(destination); } catch {}
    }
    if (previousMoved) {
      try { await fileSystem.rename(previous, destination); }
      catch (rollbackError) {
        throw new Error(error.message + " Rollback failed: " + rollbackError.message + ". Preserve " + previous + ".");
      }
    }
    throw error;
  } finally {
    try { await fileSystem.unlink(temporary); } catch {}
  }
}

module.exports = {
  CIPHER,
  openEncrypted,
  verifyEncryptedDatabase,
  backupEncryptedDatabase,
  restoreEncryptedDatabaseFile,
  assertNoSQLiteSidecars
};
