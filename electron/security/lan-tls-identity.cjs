const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const tls = require("node:tls");
const { X509Certificate } = require("node:crypto");
const selfsigned = require("selfsigned");

const RECORD_VERSION = 1;
const MAX_RECORD_BYTES = 32 * 1024;
const MAX_PRIVATE_KEY_BYTES = 16 * 1024;

function certificateFingerprint(certificatePem) {
  const certificate = new X509Certificate(certificatePem);
  return crypto.createHash("sha256").update(certificate.raw).digest("hex");
}

function validateIdentity(certificatePem, privateKeyPem, expectedFingerprint, now = Date.now()) {
  if (typeof certificatePem !== "string" || certificatePem.length < 128 || certificatePem.length > 16 * 1024 ||
      typeof privateKeyPem !== "string" || privateKeyPem.length < 128 || privateKeyPem.length > MAX_PRIVATE_KEY_BYTES) {
    throw new Error("LAN TLS identity has an invalid format.");
  }
  const certificate = new X509Certificate(certificatePem);
  const fingerprint = certificateFingerprint(certificatePem);
  if (typeof expectedFingerprint !== "string" || !/^[a-f0-9]{64}$/i.test(expectedFingerprint) ||
      !crypto.timingSafeEqual(Buffer.from(fingerprint,"hex"),Buffer.from(expectedFingerprint,"hex"))) {
    throw new Error("LAN TLS certificate fingerprint does not match its protected identity record.");
  }
  const validFrom = Date.parse(certificate.validFrom);
  const validTo = Date.parse(certificate.validTo);
  if (!Number.isFinite(validFrom) || !Number.isFinite(validTo) || now < validFrom || now >= validTo) {
    throw new Error("LAN TLS certificate is not currently valid. Rotate it from the host owner settings.");
  }
  // This also verifies that the protected private key belongs to this certificate.
  tls.createSecureContext({ cert:certificatePem, key:privateKeyPem, minVersion:"TLSv1.2" });
  return { certificatePem, privateKeyPem, fingerprint, validTo };
}

function assertCertificateKeyPair(certificatePem, privateKeyPem, now = new Date()) {
  const certificate = new X509Certificate(certificatePem);
  const fingerprint = certificateFingerprint(certificatePem);
  const timestamp = now instanceof Date ? now.getTime() : Number(now);
  const identity = validateIdentity(certificatePem,privateKeyPem,fingerprint,timestamp);
  return { fingerprint:identity.fingerprint, validTo:identity.validTo, subject:certificate.subject };
}

function createLanTlsIdentityStore({ safeStorage, filePath, fileSystem = fs, now = () => Date.now() }) {
  if (!safeStorage ||
      typeof safeStorage.isAsyncEncryptionAvailable !== "function" ||
      typeof safeStorage.encryptStringAsync !== "function" ||
      typeof safeStorage.decryptStringAsync !== "function") {
    throw new TypeError("Electron asynchronous safeStorage is required for the LAN TLS identity.");
  }
  if (typeof filePath !== "string" || !path.isAbsolute(filePath)) {
    throw new TypeError("An absolute LAN TLS identity path is required.");
  }

  async function assertProtectionAvailable() {
    if (await safeStorage.isAsyncEncryptionAvailable() !== true) {
      throw new Error("Windows secure storage is unavailable. The LAN host will not store a plaintext TLS private key.");
    }
  }

  async function writeIdentity(certificatePem, privateKeyPem) {
    await assertProtectionAvailable();
    const encryptedKey = await safeStorage.encryptStringAsync(privateKeyPem);
    if (!Buffer.isBuffer(encryptedKey) || encryptedKey.length < 16 || encryptedKey.length > MAX_PRIVATE_KEY_BYTES) {
      throw new Error("Windows secure storage returned an invalid LAN TLS private-key record.");
    }
    const fingerprint = certificateFingerprint(certificatePem);
    const record = JSON.stringify({
      version:RECORD_VERSION,
      certificatePem,
      encryptedPrivateKey:encryptedKey.toString("base64"),
      fingerprint
    }) + "\n";
    if (Buffer.byteLength(record,"utf8") > MAX_RECORD_BYTES) throw new Error("LAN TLS identity record exceeds its size limit.");

    await fileSystem.mkdir(path.dirname(filePath),{recursive:true});
    const temporaryPath = filePath + "." + crypto.randomUUID() + ".tmp";
    let handle;
    try {
      handle = await fileSystem.open(temporaryPath,"wx",0o600);
      await handle.writeFile(record,"utf8");
      await handle.sync();
      await handle.close();
      handle = null;
      await fileSystem.rename(temporaryPath,filePath);
    } catch (error) {
      if (handle) { try { await handle.close(); } catch {} }
      try { await fileSystem.unlink(temporaryPath); } catch {}
      throw error;
    }
    return validateIdentity(certificatePem,privateKeyPem,fingerprint,now());
  }

  async function generateIdentity() {
    await assertProtectionAvailable();
    const started = new Date(now() - 60_000);
    const expires = new Date(now());
    expires.setFullYear(expires.getFullYear() + 2);
    const generated = await selfsigned.generate(
      [{ name:"commonName", value:"Shekh Stock Central Host" }],
      {
        keyType:"ec",
        curve:"P-256",
        algorithm:"sha256",
        notBeforeDate:started,
        notAfterDate:expires,
        extensions:[
          { name:"basicConstraints", cA:false, critical:true },
          { name:"keyUsage", digitalSignature:true, keyEncipherment:true, critical:true },
          { name:"extKeyUsage", serverAuth:true },
          { name:"subjectAltName", altNames:[
            { type:2, value:"localhost" },
            { type:7, ip:"127.0.0.1" },
            { type:7, ip:"::1" }
          ]}
        ]
      }
    );
    return writeIdentity(generated.cert,generated.private);
  }

  async function load() {
    await assertProtectionAvailable();
    let raw;
    try {
      const stat = await fileSystem.lstat(filePath);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size < 1 || stat.size > MAX_RECORD_BYTES) {
        throw new Error("LAN TLS identity file is invalid or too large.");
      }
      raw = await fileSystem.readFile(filePath,"utf8");
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
    let record;
    try { record = JSON.parse(raw); }
    catch { throw new Error("LAN TLS identity file is corrupt."); }
    if (!record || record.version !== RECORD_VERSION ||
        typeof record.certificatePem !== "string" ||
        typeof record.encryptedPrivateKey !== "string" ||
        typeof record.fingerprint !== "string") {
      throw new Error("LAN TLS identity file has an unsupported format.");
    }
    const encryptedKey = Buffer.from(record.encryptedPrivateKey,"base64");
    if (!encryptedKey.length || encryptedKey.length > MAX_PRIVATE_KEY_BYTES ||
        encryptedKey.toString("base64") !== record.encryptedPrivateKey) {
      throw new Error("LAN TLS private-key record is corrupt.");
    }
    let decrypted;
    try { decrypted = await safeStorage.decryptStringAsync(encryptedKey); }
    catch { throw new Error("Windows could not decrypt the LAN TLS private key."); }
    if (!decrypted || typeof decrypted.result !== "string") {
      throw new Error("Windows did not return a valid LAN TLS private key.");
    }
    const identity = validateIdentity(record.certificatePem,decrypted.result,record.fingerprint,now());
    if (decrypted.shouldReEncrypt === true) {
      await writeIdentity(identity.certificatePem,identity.privateKeyPem);
    }
    return identity;
  }

  // Multiple Owner start requests can arrive before the LAN server has begun
  // listening. Share one in-flight initialization so two generated certificates
  // cannot race to replace the same persisted identity.
  let loadOrCreatePromise = null;
  async function loadOrCreate() {
    if (loadOrCreatePromise) return loadOrCreatePromise;
    loadOrCreatePromise = (async () => {
      const existing = await load();
      return existing || generateIdentity();
    })();
    try {
      return await loadOrCreatePromise;
    } finally {
      loadOrCreatePromise = null;
    }
  }

  async function rotate() {
    // Call only after an explicit owner confirmation; every paired client must re-pin.
    return generateIdentity();
  }

  return Object.freeze({ load, loadOrCreate, getOrCreate:loadOrCreate, rotate });
}

module.exports = {
  createLanTlsIdentityStore,
  certificateFingerprint,
  validateIdentity,
  assertCertificateKeyPair,
  RECORD_VERSION,
  MAX_RECORD_BYTES
};
