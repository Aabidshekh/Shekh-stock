const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { pathToFileURL } = require("node:url");
const CipherDatabase = require("better-sqlite3-multiple-ciphers");
const { CIPHER, verifyEncryptedDatabase } = require("./encrypted-backup.cjs");

function quoteSqlString(value) {
  if (typeof value !== "string" || value.includes("\0")) throw new Error("Invalid SQLite file path.");
  return "'" + value.replace(/'/g, "''") + "'";
}

function encryptedFileUri(filePath, key) {
  const uri = pathToFileURL(filePath);
  uri.searchParams.set("cipher", CIPHER);
  // SQLite3MC accepts raw hexadecimal keys through its URI key parameter.
  // The key never appears in a filesystem path or a plaintext staging file.
  uri.searchParams.set("key", "raw:hex:" + key.toString("hex"));
  return uri.href;
}

async function assertNoMigrationSidecars(filePath, fileSystem) {
  for (const suffix of ["-journal", "-wal", "-shm"]) {
    try {
      await fileSystem.lstat(filePath + suffix);
      throw new Error("Migration source has an SQLite " + suffix.slice(1) + " sidecar; close and checkpoint it before migration.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

async function encryptPlaintextDatabaseCopy({ sourcePath, destinationPath, key, fileSystem = fs }) {
  if (typeof sourcePath !== "string" || !path.isAbsolute(sourcePath)) throw new Error("An absolute plaintext source path is required.");
  if (typeof destinationPath !== "string" || !path.isAbsolute(destinationPath)) throw new Error("An absolute encrypted destination path is required.");
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("A 256-bit database key is required.");
  const source = path.resolve(sourcePath);
  const destination = path.resolve(destinationPath);
  if (source === destination) throw new Error("Encryption migration must never modify the original database in place.");

  await assertNoMigrationSidecars(source, fileSystem);
  await fileSystem.mkdir(path.dirname(destination), { recursive:true });
  try {
    await fileSystem.access(destination);
    throw new Error("Encrypted migration destination already exists; refusing to overwrite it.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  // VACUUM INTO writes the destination through SQLite3MC's encrypted VFS.
  // Unlike backup()+rekey(), this does not create a plaintext disk staging DB.
  // A crash can leave only this encrypted candidate, which startup cleanup removes.
  const candidate = destination + ".migration-candidate-" + crypto.randomUUID();
  let plain;
  try {
    plain = new CipherDatabase(source, { readonly:true, fileMustExist:true });
    const integrity = plain.pragma("quick_check");
    if (!Array.isArray(integrity) || integrity.length !== 1 || integrity[0].quick_check !== "ok") {
      throw new Error("Original plaintext database failed integrity verification.");
    }
    const foreignKeys = plain.pragma("foreign_key_check");
    if (!Array.isArray(foreignKeys) || foreignKeys.length !== 0) {
      throw new Error("Original plaintext database has foreign-key violations.");
    }

    // Prevent SQLite temporary work files from becoming plaintext disk artifacts.
    plain.pragma("temp_store = MEMORY");
    const targetUri = encryptedFileUri(candidate, key);
    plain.exec("VACUUM INTO " + quoteSqlString(targetUri));
    if (await verifyEncryptedDatabase(candidate, key) !== true) {
      throw new Error("Encrypted migration candidate failed key or integrity verification.");
    }
    const handle = await fileSystem.open(candidate, "r");
    const header = Buffer.alloc(16);
    try { await handle.read(header, 0, 16, 0); }
    finally { await handle.close(); }
    if (header.toString("binary") === "SQLite format 3\0") {
      throw new Error("Migration candidate is still plaintext; refusing to publish it.");
    }
    await assertNoMigrationSidecars(candidate, fileSystem);
    await fileSystem.rename(candidate, destination);
    return { success:true, sourcePath:source, destinationPath:destination };
  } finally {
    if (plain) { try { plain.close(); } catch {} }
    // On errors this removes the partial encrypted candidate. If the process
    // is terminated before finally runs, startup cleanup removes its UUID name.
    try { await fileSystem.unlink(candidate); } catch {}
  }
}

const { cleanupOrphanedMigrationStaging } = require("../electron/security/migration-staging-cleanup.cjs");

module.exports = { encryptPlaintextDatabaseCopy, cleanupOrphanedMigrationStaging };
