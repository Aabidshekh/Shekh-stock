const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { PRODUCT_ID, LICENCE_SCHEMA_VERSION, rejectDuplicateJsonKeys } = require("./licence-verifier.cjs");

const RECORD_VERSION = 1;
const ACTIVATION_REQUEST_VERSION = 1;
const INSTALLATION_SECRET_BYTES = 32;
const MAX_IDENTITY_RECORD_BYTES = 16 * 1024;
const MAX_ACTIVATION_RECORD_BYTES = 96 * 1024;
const HOST_BINDING_DOMAIN = "shekh-stock:licence-host-binding:v1";

function decodeSecret(value) {
  if (typeof value !== "string" || value.length > 128) {
    throw new Error("Protected installation identity is invalid.");
  }
  const secret = Buffer.from(value, "base64");
  if (secret.length !== INSTALLATION_SECRET_BYTES || secret.toString("base64") !== value) {
    secret.fill(0);
    throw new Error("Protected installation identity has an invalid format.");
  }
  return secret;
}

function deriveHostBinding(secret) {
  if (!Buffer.isBuffer(secret) || secret.length !== INSTALLATION_SECRET_BYTES) {
    throw new TypeError("A 256-bit installation identity is required.");
  }
  return "ss1:" + crypto.createHmac("sha256", secret)
    .update(HOST_BINDING_DOMAIN, "utf8")
    .digest("hex");
}

function safeStatus(state, summary = null, reasonCode = null) {
  if (!summary) return Object.freeze({ state, reasonCode });
  return Object.freeze({
    state,
    edition: summary.edition,
    issuedAt: summary.issuedAtMs,
    expiresAt: summary.expiresAtMs,
    hostBound: summary.hostBound,
    reasonCode
  });
}

function classifyVerificationError(error) {
  const message = String(error?.message || "");
  if (/different host/i.test(message)) return "host-mismatch";
  if (/expired/i.test(message)) return "expired";
  if (/clock is invalid|issue date is invalid/i.test(message)) return "clock-invalid";
  if (/signature verification failed/i.test(message)) return "signature-invalid";
  return "invalid-file";
}

function createLicenceActivationStore({
  safeStorage,
  identityFilePath,
  activationFilePath,
  verifier,
  fileSystem = fs,
  randomBytes = crypto.randomBytes,
  now = () => Date.now()
} = {}) {
  if (!safeStorage ||
      typeof safeStorage.isAsyncEncryptionAvailable !== "function" ||
      typeof safeStorage.encryptStringAsync !== "function" ||
      typeof safeStorage.decryptStringAsync !== "function") {
    throw new TypeError("Electron asynchronous safeStorage is required for licence activation.");
  }
  if (typeof identityFilePath !== "string" || !path.isAbsolute(identityFilePath)) {
    throw new TypeError("An absolute licence installation identity path is required.");
  }
  if (activationFilePath !== undefined &&
      (typeof activationFilePath !== "string" || !path.isAbsolute(activationFilePath))) {
    throw new TypeError("An absolute licence activation path is required when configured.");
  }
  if (activationFilePath && identityFilePath === activationFilePath) {
    throw new TypeError("Installation identity and activation must use separate files.");
  }
  if (verifier !== undefined && (!verifier || typeof verifier.verify !== "function")) {
    throw new TypeError("The configured licence verifier is invalid.");
  }
  if (verifier && !activationFilePath) {
    throw new TypeError("Activation storage path is required when licence verification is enabled.");
  }

  async function assertProtectionAvailable() {
    if (await safeStorage.isAsyncEncryptionAvailable() !== true) {
      const error = new Error("Windows secure storage is unavailable. Licence identity was not stored.");
      error.code = "LICENCE_STORAGE_UNAVAILABLE";
      throw error;
    }
  }

  async function inspectFile(filePath, maximumBytes, label) {
    let stat;
    try {
      stat = await fileSystem.lstat(filePath);
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
    if (stat.isSymbolicLink() || !stat.isFile() || stat.size < 1 || stat.size > maximumBytes) {
      throw new Error(label + " is invalid, linked, or exceeds its size limit. No data was changed.");
    }
    return stat;
  }

  async function readJsonRecord(filePath, maximumBytes, label) {
    const stat = await inspectFile(filePath, maximumBytes, label);
    if (!stat) return null;
    const raw = await fileSystem.readFile(filePath, "utf8");
    let record;
    try {
      rejectDuplicateJsonKeys(raw);
      record = JSON.parse(raw);
    }
    catch { throw new Error(label + " is corrupt. Existing activation was left untouched."); }
    if (!record || typeof record !== "object" || Array.isArray(record) ||
        Object.getPrototypeOf(record) !== Object.prototype) {
      throw new Error(label + " has an unsupported format.");
    }
    return record;
  }

  async function writeJsonAtomically(filePath, record, maximumBytes, label) {
    const serialized = JSON.stringify(record) + "\n";
    if (Buffer.byteLength(serialized, "utf8") > maximumBytes) {
      throw new Error(label + " exceeds its size limit.");
    }
    await fileSystem.mkdir(path.dirname(filePath), { recursive: true });
    const temporaryPath = filePath + "." + crypto.randomUUID() + ".tmp";
    let handle;
    try {
      handle = await fileSystem.open(temporaryPath, "wx", 0o600);
      await handle.writeFile(serialized, "utf8");
      await handle.sync();
      await handle.close();
      handle = null;
      await fileSystem.rename(temporaryPath, filePath);
    } catch (error) {
      if (handle) { try { await handle.close(); } catch {} }
      try { await fileSystem.unlink(temporaryPath); } catch {}
      throw new Error(label + " could not be saved safely: " + error.message);
    }
  }

  async function activationExists() {
    if (!activationFilePath) return false;
    return Boolean(await inspectFile(
      activationFilePath, MAX_ACTIVATION_RECORD_BYTES, "Licence activation record"
    ));
  }

  async function loadIdentity({ createIfMissing = false } = {}) {
    await assertProtectionAvailable();
    const record = await readJsonRecord(
      identityFilePath, MAX_IDENTITY_RECORD_BYTES, "Licence installation identity"
    );
    if (!record) {
      if (!createIfMissing) return null;
      if (await activationExists()) {
        throw new Error("Licence identity is missing while an activation record exists. Rehost recovery is required; identity was not regenerated.");
      }
      const secret = randomBytes(INSTALLATION_SECRET_BYTES);
      if (!Buffer.isBuffer(secret) || secret.length !== INSTALLATION_SECRET_BYTES) {
        throw new Error("Secure random generator did not return a 256-bit installation identity.");
      }
      try {
        const encrypted = await safeStorage.encryptStringAsync(secret.toString("base64"));
        if (!Buffer.isBuffer(encrypted) || encrypted.length < 16 || encrypted.length > MAX_IDENTITY_RECORD_BYTES) {
          throw new Error("Windows secure storage returned an invalid protected identity.");
        }
        await writeJsonAtomically(identityFilePath, {
          version: RECORD_VERSION,
          encryptedSecret: encrypted.toString("base64")
        }, MAX_IDENTITY_RECORD_BYTES, "Licence installation identity");
      } catch (error) {
        secret.fill(0);
        throw error;
      }
      return secret;
    }

    const keys = Object.keys(record).sort();
    if (keys.length !== 2 || keys[0] !== "encryptedSecret" || keys[1] !== "version" ||
        record.version !== RECORD_VERSION || typeof record.encryptedSecret !== "string" ||
        record.encryptedSecret.length < 16 || record.encryptedSecret.length > MAX_IDENTITY_RECORD_BYTES) {
      throw new Error("Licence installation identity has an unsupported or corrupt format.");
    }
    const encrypted = Buffer.from(record.encryptedSecret, "base64");
    if (!encrypted.length || encrypted.toString("base64") !== record.encryptedSecret) {
      throw new Error("Licence installation identity is corrupt.");
    }
    let decrypted;
    try { decrypted = await safeStorage.decryptStringAsync(encrypted); }
    catch { throw new Error("Windows could not decrypt the licence installation identity."); }
    if (!decrypted || typeof decrypted.result !== "string") {
      throw new Error("Windows did not return a valid licence installation identity.");
    }
    const secret = decodeSecret(decrypted.result);
    if (decrypted.shouldReEncrypt === true) {
      try {
        const refreshed = await safeStorage.encryptStringAsync(decrypted.result);
        if (!Buffer.isBuffer(refreshed) || refreshed.length < 16 || refreshed.length > MAX_IDENTITY_RECORD_BYTES) {
          throw new Error("Windows secure storage returned an invalid refreshed identity.");
        }
        await writeJsonAtomically(identityFilePath, {
          version: RECORD_VERSION,
          encryptedSecret: refreshed.toString("base64")
        }, MAX_IDENTITY_RECORD_BYTES, "Licence installation identity");
      } catch (error) {
        secret.fill(0);
        throw new Error("Licence installation identity needs protection refresh; activation was not opened.");
      }
    }
    return secret;
  }

  async function verifyStoredActivation() {
    let record;
    try {
      record = await readJsonRecord(
        activationFilePath, MAX_ACTIVATION_RECORD_BYTES, "Licence activation record"
      );
    } catch {
      return safeStatus("invalid-file", null, "activation-record-unreadable");
    }
    if (!record) return safeStatus("not-installed");
    const keys = Object.keys(record).sort();
    if (keys.length !== 2 || keys[0] !== "envelope" || keys[1] !== "version" ||
        record.version !== RECORD_VERSION || typeof record.envelope !== "string") {
      return safeStatus("invalid-file", null, "activation-record-format");
    }
    let secret;
    try {
      secret = await loadIdentity();
      if (!secret) return safeStatus("rehost-required", null, "installation-identity-missing");
      const summary = verifier.verify(record.envelope, {
        expectedHostBinding: deriveHostBinding(secret)
      });
      return safeStatus("valid", summary);
    } catch (error) {
      if (error.code === "LICENCE_STORAGE_UNAVAILABLE") {
        return safeStatus("storage-unavailable", null, "windows-protection-unavailable");
      }
      if (/identity is missing while an activation record exists/i.test(String(error.message))) {
        return safeStatus("rehost-required", null, "installation-identity-missing");
      }
      if (/identity|decrypt|protected|corrupt|unsupported format/i.test(String(error.message))) {
        return safeStatus("storage-corrupt", null, "installation-identity-unavailable");
      }
      return safeStatus(classifyVerificationError(error), null, "activation-verification-failed");
    } finally {
      if (Buffer.isBuffer(secret)) secret.fill(0);
    }
  }

  async function createActivationRequest() {
    const createdAtMs = now();
    if (!Number.isSafeInteger(createdAtMs) || createdAtMs < 0) {
      throw new Error("System clock is invalid. Activation request was not created.");
    }
    const secret = await loadIdentity({ createIfMissing: true });
    try {
      // The opaque host binding is intentionally exported only inside this
      // owner-mediated offline request file. Never return it through renderer
      // IPC or any LAN/client response.
      return Object.freeze({
        requestVersion: ACTIVATION_REQUEST_VERSION,
        productId: PRODUCT_ID,
        licenceSchemaVersion: LICENCE_SCHEMA_VERSION,
        requestId: crypto.randomUUID(),
        createdAtMs,
        hostBinding: deriveHostBinding(secret)
      });
    } finally {
      secret.fill(0);
    }
  }

  async function importEnvelope(serializedEnvelope) {
    if (typeof serializedEnvelope !== "string" ||
        Buffer.byteLength(serializedEnvelope, "utf8") < 2 ||
        Buffer.byteLength(serializedEnvelope, "utf8") > 64 * 1024) {
      throw new Error("Licence file is missing or exceeds the size limit.");
    }
    const secret = await loadIdentity({ createIfMissing: true });
    let summary;
    try {
      summary = verifier.verify(serializedEnvelope, {
        expectedHostBinding: deriveHostBinding(secret)
      });
    } finally {
      secret.fill(0);
    }
    // Verification happens before writing. Preserve the previous activation so
    // a failed read-back verification cannot strand a previously valid licence.
    const previous = await readJsonRecord(
      activationFilePath, MAX_ACTIVATION_RECORD_BYTES, "Licence activation record"
    );
    await writeJsonAtomically(activationFilePath, {
      version: RECORD_VERSION,
      envelope: serializedEnvelope
    }, MAX_ACTIVATION_RECORD_BYTES, "Licence activation record");
    const persisted = await verifyStoredActivation();
    if (persisted.state !== "valid") {
      if (previous) {
        await writeJsonAtomically(
          activationFilePath, previous, MAX_ACTIVATION_RECORD_BYTES, "Previous licence activation"
        );
      } else {
        try { await fileSystem.unlink(activationFilePath); } catch {}
      }
      throw new Error("Saved licence activation could not be re-verified (" + persisted.state + "). Previous activation was preserved.");
    }
    return safeStatus("valid", summary);
  }

  const api = { createActivationRequest };
  if (verifier) {
    api.getStatus = verifyStoredActivation;
    api.importEnvelope = importEnvelope;
  }
  return Object.freeze(api);
}

// Request generation is deliberately usable without a signing-key verifier.
// This keeps host identity creation independent from production key provisioning
// and prevents a test/fixture key from becoming an accidental startup dependency.
function createLicenceActivationRequestStore(options = {}) {
  return createLicenceActivationStore({
    ...options,
    activationFilePath: undefined,
    verifier: undefined
  });
}

module.exports = {
  createLicenceActivationStore,
  createLicenceActivationRequestStore,
  deriveHostBinding,
  RECORD_VERSION,
  ACTIVATION_REQUEST_VERSION,
  INSTALLATION_SECRET_BYTES,
  MAX_IDENTITY_RECORD_BYTES,
  MAX_ACTIVATION_RECORD_BYTES
};
