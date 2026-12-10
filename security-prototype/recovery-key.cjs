const crypto = require("node:crypto");

const RECORD_VERSION = 1;
const RECOVERY_KEY_BYTES = 32;
const DATABASE_KEY_BYTES = 32;
const CIPHER = "aes-256-gcm";
const AAD = Buffer.from("ShekhStock.DatabaseKeyRecovery.v1", "utf8");

function encodeRecoveryCode(secret) {
  return secret.toString("base64url");
}

function decodeRecoveryCode(code) {
  if (typeof code !== "string" || code.length !== 43) {
    throw new Error("Recovery code format is invalid.");
  }
  const secret = Buffer.from(code, "base64url");
  if (secret.length !== RECOVERY_KEY_BYTES || encodeRecoveryCode(secret) !== code) {
    secret.fill(0);
    throw new Error("Recovery code format is invalid.");
  }
  return secret;
}

function wrapDatabaseKey(databaseKey, { randomBytes = crypto.randomBytes } = {}) {
  if (!Buffer.isBuffer(databaseKey) || databaseKey.length !== DATABASE_KEY_BYTES) {
    throw new Error("A 256-bit database key is required.");
  }
  const recoverySecret = randomBytes(RECOVERY_KEY_BYTES);
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  if (![recoverySecret,salt,nonce].every(Buffer.isBuffer) ||
      recoverySecret.length !== RECOVERY_KEY_BYTES || salt.length !== 16 || nonce.length !== 12) {
    recoverySecret.fill(0);
    throw new Error("Secure random generator returned invalid recovery material.");
  }

  let wrappingKey;
  try {
    wrappingKey = crypto.hkdfSync("sha256", recoverySecret, salt, AAD, 32);
    const cipher = crypto.createCipheriv(CIPHER, wrappingKey, nonce);
    cipher.setAAD(AAD);
    const ciphertext = Buffer.concat([cipher.update(databaseKey), cipher.final()]);
    const tag = cipher.getAuthTag();
    const record = {
      version: RECORD_VERSION,
      algorithm: CIPHER,
      salt: salt.toString("base64"),
      nonce: nonce.toString("base64"),
      ciphertext: ciphertext.toString("base64"),
      tag: tag.toString("base64")
    };
    return { recoveryCode:encodeRecoveryCode(recoverySecret), record };
  } finally {
    recoverySecret.fill(0);
    if (Buffer.isBuffer(wrappingKey)) wrappingKey.fill(0);
  }
}

function unwrapDatabaseKey(record) {
  if (!record || record.version !== RECORD_VERSION || record.algorithm !== CIPHER) {
    throw new Error("Recovery record version or algorithm is unsupported.");
  }
  const recoveryCode = arguments.length > 1 ? arguments[1] : null;
  const secret = decodeRecoveryCode(recoveryCode);
  let wrappingKey;
  try {
    const salt = Buffer.from(record.salt || "", "base64");
    const nonce = Buffer.from(record.nonce || "", "base64");
    const ciphertext = Buffer.from(record.ciphertext || "", "base64");
    const tag = Buffer.from(record.tag || "", "base64");
    if (salt.length !== 16 || nonce.length !== 12 ||
        ciphertext.length !== DATABASE_KEY_BYTES || tag.length !== 16) {
      throw new Error("Recovery record is corrupt.");
    }
    wrappingKey = crypto.hkdfSync("sha256", secret, salt, AAD, 32);
    const decipher = crypto.createDecipheriv(CIPHER, wrappingKey, nonce);
    decipher.setAAD(AAD);
    decipher.setAuthTag(tag);
    const key = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    if (key.length !== DATABASE_KEY_BYTES) {
      key.fill(0);
      throw new Error("Recovery record contains an invalid database key.");
    }
    return key;
  } catch {
    throw new Error("Recovery code is incorrect or the recovery record has been changed.");
  } finally {
    secret.fill(0);
    if (Buffer.isBuffer(wrappingKey)) wrappingKey.fill(0);
  }
}

module.exports = {
  wrapDatabaseKey,
  unwrapDatabaseKey,
  RECORD_VERSION,
  RECOVERY_KEY_BYTES,
  DATABASE_KEY_BYTES
};
