const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const KEY_BYTES = 32;
const RECORD_VERSION = 1;
const MAX_RECORD_BYTES = 16 * 1024;

function decodeKey(value) {
  if (typeof value !== "string" || value.length > 128) {
    throw new Error("Stored database key is invalid.");
  }
  const key = Buffer.from(value, "base64");
  if (key.length !== KEY_BYTES || key.toString("base64") !== value) {
    key.fill(0);
    throw new Error("Stored database key has an invalid format.");
  }
  return key;
}

function createDatabaseKeyStore({
  safeStorage,
  keyFilePath,
  databaseExists,
  fileSystem = fs,
  randomBytes = crypto.randomBytes
}) {
  if (!safeStorage || typeof safeStorage.isAsyncEncryptionAvailable !== "function" ||
      typeof safeStorage.encryptStringAsync !== "function" ||
      typeof safeStorage.decryptStringAsync !== "function") {
    throw new Error("Electron asynchronous safeStorage is required.");
  }
  if (typeof keyFilePath !== "string" || !path.isAbsolute(keyFilePath)) {
    throw new Error("An absolute database key path is required.");
  }
  if (typeof databaseExists !== "function") {
    throw new Error("A database existence check is required.");
  }

  async function writeEncryptedRecord(encodedKey) {
    const encrypted = await safeStorage.encryptStringAsync(encodedKey);
    if (!Buffer.isBuffer(encrypted) || encrypted.length < 16 || encrypted.length > MAX_RECORD_BYTES) {
      throw new Error("Windows key protection returned an invalid encrypted key record.");
    }
    const record = JSON.stringify({
      version: RECORD_VERSION,
      encryptedKey: encrypted.toString("base64")
    }) + "\n";
    await fileSystem.mkdir(path.dirname(keyFilePath), { recursive:true });
    const temporaryPath = keyFilePath + "." + crypto.randomUUID() + ".tmp";
    let handle;
    try {
      handle = await fileSystem.open(temporaryPath, "wx", 0o600);
      await handle.writeFile(record, "utf8");
      await handle.sync();
      await handle.close();
      handle = null;
      await fileSystem.rename(temporaryPath, keyFilePath);
    } catch (error) {
      if (handle) {
        try { await handle.close(); } catch {}
      }
      try { await fileSystem.unlink(temporaryPath); } catch {}
      throw error;
    }
  }

  async function save(key) {
    if (!Buffer.isBuffer(key) || key.length !== KEY_BYTES) {
      throw new Error("A 256-bit database key is required.");
    }
    if (await safeStorage.isAsyncEncryptionAvailable() !== true) {
      throw new Error("Windows secure key storage is unavailable. The database key was not saved.");
    }
    await writeEncryptedRecord(key.toString("base64"));
    return true;
  }

  async function loadOrCreate() {
    if (await safeStorage.isAsyncEncryptionAvailable() !== true) {
      throw new Error("Windows secure key storage is unavailable. Shekh Stock will not open or create a database without protected key storage.");
    }

    let raw;
    try {
      const stat = await fileSystem.lstat(keyFilePath);
      if (stat.isSymbolicLink() || !stat.isFile() || stat.size < 1 || stat.size > MAX_RECORD_BYTES) {
        throw new Error("Database key file is invalid, linked, or too large. The database was not changed.");
      }
      raw = await fileSystem.readFile(keyFilePath, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      if (databaseExists()) {
        throw new Error("The database encryption key is missing. Do not create a new key or database; restore the protected key or use the recovery procedure.");
      }
      const key = randomBytes(KEY_BYTES);
      if (!Buffer.isBuffer(key) || key.length !== KEY_BYTES) {
        throw new Error("Secure random generator did not return a 256-bit database key.");
      }
      try {
        await writeEncryptedRecord(key.toString("base64"));
        return key;
      } catch (writeError) {
        key.fill(0);
        throw writeError;
      }
    }

    let record;
    try { record = JSON.parse(raw); }
    catch { throw new Error("Database key file is corrupt. The existing database was left untouched."); }
    if (!record || record.version !== RECORD_VERSION ||
        typeof record.encryptedKey !== "string" || record.encryptedKey.length < 16 ||
        record.encryptedKey.length > MAX_RECORD_BYTES) {
      throw new Error("Database key file has an unsupported or invalid format. The existing database was left untouched.");
    }

    let encrypted;
    try {
      encrypted = Buffer.from(record.encryptedKey, "base64");
      if (!encrypted.length || encrypted.toString("base64") !== record.encryptedKey) {
        throw new Error("Invalid base64");
      }
    } catch {
      throw new Error("Database key file is corrupt. The existing database was left untouched.");
    }

    let decrypted;
    try { decrypted = await safeStorage.decryptStringAsync(encrypted); }
    catch { throw new Error("Windows could not decrypt the database key. The existing database was left untouched."); }
    if (!decrypted || typeof decrypted.result !== "string") {
      throw new Error("Windows did not return a valid database key. The existing database was left untouched.");
    }

    const key = decodeKey(decrypted.result);
    if (decrypted.shouldReEncrypt === true) {
      try {
        await writeEncryptedRecord(decrypted.result);
      } catch (error) {
        key.fill(0);
        throw new Error("Database key protection needs updating, but the protected key could not be refreshed. The database was not opened.");
      }
    }
    return key;
  }

  return { loadOrCreate, save };
}

module.exports = { createDatabaseKeyStore, KEY_BYTES };
