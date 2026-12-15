const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const RECORD_VERSION = 1;
const MAX_RECORD_BYTES = 16 * 1024;
const MIN_CREDENTIAL_LENGTH = 40;
const MAX_CREDENTIAL_LENGTH = 128;

function validateCredential(value) {
  if (typeof value !== "string" || value.length < MIN_CREDENTIAL_LENGTH ||
      value.length > MAX_CREDENTIAL_LENGTH || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("Paired-device credential has an invalid format.");
  }
  return value;
}

function createDeviceCredentialStore({
  safeStorage,
  filePath,
  fileSystem = fs
}) {
  if (!safeStorage ||
      typeof safeStorage.isAsyncEncryptionAvailable !== "function" ||
      typeof safeStorage.encryptStringAsync !== "function" ||
      typeof safeStorage.decryptStringAsync !== "function") {
    throw new TypeError("Electron asynchronous safeStorage is required.");
  }
  if (typeof filePath !== "string" || !path.isAbsolute(filePath)) {
    throw new TypeError("An absolute paired-device credential path is required.");
  }

  async function assertProtectionAvailable() {
    if (await safeStorage.isAsyncEncryptionAvailable() !== true) {
      throw new Error("Windows secure credential storage is unavailable. This device will not save or use an unprotected pairing credential.");
    }
  }

  async function save(credential) {
    validateCredential(credential);
    await assertProtectionAvailable();
    const encrypted = await safeStorage.encryptStringAsync(credential);
    if (!Buffer.isBuffer(encrypted) || encrypted.length < 16 || encrypted.length > MAX_RECORD_BYTES) {
      throw new Error("Windows secure storage returned an invalid credential record.");
    }
    const record = JSON.stringify({
      version: RECORD_VERSION,
      encryptedCredential: encrypted.toString("base64")
    }) + "\n";
    await fileSystem.mkdir(path.dirname(filePath), { recursive:true });
    const temporaryPath = filePath + "." + crypto.randomUUID() + ".tmp";
    let handle;
    try {
      handle = await fileSystem.open(temporaryPath, "wx", 0o600);
      await handle.writeFile(record, "utf8");
      await handle.sync();
      await handle.close();
      handle = null;
      await fileSystem.rename(temporaryPath, filePath);
    } catch (error) {
      if (handle) { try { await handle.close(); } catch {} }
      try { await fileSystem.unlink(temporaryPath); } catch {}
      throw error;
    }
    return { success:true };
  }

  async function load() {
    await assertProtectionAvailable();
    let raw;
    try {
      // Do not follow a replaced credential path: a symlink could redirect
      // the read into an unrelated file inside the user's profile.
      const stat = await fileSystem.lstat(filePath);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size < 1 || stat.size > MAX_RECORD_BYTES) {
        throw new Error("Paired-device credential file is invalid or too large.");
      }
      raw = await fileSystem.readFile(filePath, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }

    let record;
    try { record = JSON.parse(raw); }
    catch { throw new Error("Paired-device credential file is corrupt."); }
    if (!record || record.version !== RECORD_VERSION ||
        typeof record.encryptedCredential !== "string" ||
        record.encryptedCredential.length < 16 ||
        record.encryptedCredential.length > MAX_RECORD_BYTES) {
      throw new Error("Paired-device credential file has an unsupported format.");
    }

    const encrypted = Buffer.from(record.encryptedCredential, "base64");
    if (!encrypted.length || encrypted.toString("base64") !== record.encryptedCredential) {
      throw new Error("Paired-device credential file is corrupt.");
    }

    let decrypted;
    try { decrypted = await safeStorage.decryptStringAsync(encrypted); }
    catch { throw new Error("Windows could not decrypt the paired-device credential."); }
    if (!decrypted || typeof decrypted.result !== "string") {
      throw new Error("Windows did not return a valid paired-device credential.");
    }
    const credential = validateCredential(decrypted.result);
    if (decrypted.shouldReEncrypt === true) await save(credential);
    return credential;
  }

  async function clear() {
    try {
      await fileSystem.unlink(filePath);
      return { success:true, alreadyAbsent:false };
    } catch (error) {
      if (error.code === "ENOENT") return { success:true, alreadyAbsent:true };
      throw error;
    }
  }

  return Object.freeze({ save, load, clear });
}

module.exports = {
  createDeviceCredentialStore,
  RECORD_VERSION,
  MAX_RECORD_BYTES,
  MIN_CREDENTIAL_LENGTH,
  MAX_CREDENTIAL_LENGTH
};
