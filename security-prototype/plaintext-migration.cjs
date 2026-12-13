const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const PlainDatabase = require("better-sqlite3");
const CipherDatabase = require("better-sqlite3-multiple-ciphers");
const { CIPHER, verifyEncryptedDatabase } = require("./encrypted-backup.cjs");

function quoteSqlString(value) {
  if (typeof value !== "string" || value.includes("\0")) throw new Error("Invalid SQLite file path.");
  return "'" + value.replace(/'/g, "''") + "'";
}

async function encryptPlaintextDatabaseCopy({ sourcePath, destinationPath, key, fileSystem = fs }) {
  if (typeof sourcePath !== "string" || !path.isAbsolute(sourcePath)) throw new Error("An absolute plaintext source path is required.");
  if (typeof destinationPath !== "string" || !path.isAbsolute(destinationPath)) throw new Error("An absolute encrypted destination path is required.");
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("A 256-bit database key is required.");
  const source = path.resolve(sourcePath);
  const destination = path.resolve(destinationPath);
  if (source === destination) throw new Error("Encryption migration must never modify the original database in place.");

  await fileSystem.mkdir(path.dirname(destination), { recursive:true });
  try {
    await fileSystem.access(destination);
    throw new Error("Encrypted migration destination already exists; refusing to overwrite it.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const temporaryPlain = destination + ".migration-staging-" + crypto.randomUUID();
  let plain;
  let encrypted;
  try {
    plain = new PlainDatabase(source, { readonly:true, fileMustExist:true });
    const integrity = plain.pragma("quick_check");
    if (!Array.isArray(integrity) || integrity.length !== 1 || integrity[0].quick_check !== "ok") {
      throw new Error("Original plaintext database failed integrity verification.");
    }
    const foreignKeys = plain.pragma("foreign_key_check");
    if (!Array.isArray(foreignKeys) || foreignKeys.length !== 0) {
      throw new Error("Original plaintext database has foreign-key violations.");
    }
    await plain.backup(temporaryPlain);
    plain.close();
    plain = null;

    encrypted = new CipherDatabase(temporaryPlain);
    encrypted.pragma(`cipher = '${CIPHER}'`);
    encrypted.pragma("journal_mode = DELETE");
    const rekeyResult = encrypted.rekey(key);
    if (rekeyResult !== 0) throw new Error("SQLite encryption rekey did not return success.");
    encrypted.close();
    encrypted = null;

    if (await verifyEncryptedDatabase(temporaryPlain, key) !== true) {
      throw new Error("Encrypted migration candidate failed key or integrity verification.");
    }
    const handle = await fileSystem.open(temporaryPlain, "r");
    const header = Buffer.alloc(16);
    try { await handle.read(header, 0, 16, 0); }
    finally { await handle.close(); }
    if (header.toString("binary") === "SQLite format 3\0") {
      throw new Error("Encryption migration candidate is still plaintext.");
    }

    await fileSystem.rename(temporaryPlain, destination);
    return { success:true, sourcePath:source, destinationPath:destination };
  } catch (error) {
    throw error;
  } finally {
    if (plain) { try { plain.close(); } catch {} }
    if (encrypted) { try { encrypted.close(); } catch {} }
    try { await fileSystem.unlink(temporaryPlain); } catch {}
  }
}

async function cleanupOrphanedMigrationStaging({ destinationPath, fileSystem = fs }) {
  if (typeof destinationPath !== "string" || !path.isAbsolute(destinationPath)) {
    throw new Error("An absolute database destination path is required.");
  }
  const directory = path.dirname(path.resolve(destinationPath));
  const prefix = path.basename(destinationPath) + ".migration-staging-";
  let entries;
  try { entries = await fileSystem.readdir(directory, { withFileTypes:true }); }
  catch (error) {
    if (error.code === "ENOENT") return 0;
    throw error;
  }
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.startsWith(prefix)) continue;
    const suffix = entry.name.slice(prefix.length);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(suffix)) continue;

    // A forced shutdown can leave the plaintext staging database and SQLite
    // rollback/WAL sidecars behind. Remove only the exact UUID-owned staging
    // file and its known SQLite sidecars; never sweep arbitrary neighboring files.
    for (const candidate of [entry.name, entry.name + "-journal", entry.name + "-wal", entry.name + "-shm"]) {
      try {
        const stat = await fileSystem.lstat(path.join(directory, candidate));
        if (!stat.isFile() || stat.isSymbolicLink()) continue;
        await fileSystem.unlink(path.join(directory, candidate));
        if (candidate === entry.name) removed += 1;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  }
  return removed;
}

module.exports = { encryptPlaintextDatabaseCopy, cleanupOrphanedMigrationStaging };
