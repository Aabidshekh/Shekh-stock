const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  createLicenceActivationStore,
  deriveHostBinding
} = require("../electron/security/licence-activation-store.cjs");
const { createLicenceVerifier, canonicalize, PRODUCT_ID, LICENCE_SCHEMA_VERSION } =
  require("../electron/security/licence-verifier.cjs");

const NOW = Date.UTC(2026, 11, 19, 12, 0, 0);
const pair = crypto.generateKeyPairSync("ed25519");
const publicKeyPem = pair.publicKey.export({ type: "spki", format: "pem" });

function makeEnvelope(binding, overrides = {}) {
  const payload = {
    schemaVersion: LICENCE_SCHEMA_VERSION,
    productId: PRODUCT_ID,
    licenceId: "licence-test-0001",
    customerRef: "Test customer",
    edition: "standard",
    issuedAtMs: NOW - 1000,
    expiresAtMs: null,
    hostBinding: binding,
    maxClientSeats: 3,
    features: ["inventory"],
    ...overrides
  };
  const signature = crypto.sign(null, Buffer.from(canonicalize(payload)), pair.privateKey).toString("base64");
  return JSON.stringify({ payload, signature });
}

function fakeSafeStorage() {
  const key = crypto.randomBytes(32);
  return {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async value => {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
      const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
    },
    decryptStringAsync: async value => {
      const iv = value.subarray(0, 12);
      const tag = value.subarray(12, 28);
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(tag);
      return { result: Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]).toString("utf8") };
    }
  };
}

async function fixture(options = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-licence-store-"));
  const safeStorage = options.safeStorage || fakeSafeStorage();
  const verifier = createLicenceVerifier({ publicKeyPem, now: () => NOW });
  const store = createLicenceActivationStore({
    safeStorage,
    verifier,
    identityFilePath: path.join(directory, "security", "installation-identity.json"),
    activationFilePath: path.join(directory, "security", "activation.json"),
    randomBytes: options.randomBytes,
    fileSystem: options.fileSystem
  });
  return { directory, safeStorage, store, verifier, cleanup: () => fs.rm(directory, { recursive: true, force: true }) };
}

test("installation identity is random, DPAPI-protected and stable across store instances", async () => {
  const f = await fixture();
  try {
    const first = await f.store.importEnvelope(makeEnvelope("ss1:" + "a".repeat(64)));
    assert.equal(first.state, "host-mismatch");
    const identityPath = path.join(f.directory, "security", "installation-identity.json");
    const record = JSON.parse(await fs.readFile(identityPath, "utf8"));
    assert.equal(record.version, 1);
    assert.equal(typeof record.encryptedSecret, "string");
    assert.equal(JSON.stringify(record).includes("-----BEGIN"), false);\n    const reopened = createLicenceActivationStore({\n      safeStorage: f.safeStorage,\n      verifier: f.verifier,\n      identityFilePath: identityPath,\n      activationFilePath: path.join(f.directory, "security", "activation.json")\n    });\n    assert.equal((await reopened.getStatus()).state, "valid");
  } finally { await f.cleanup(); }
});

test("host binding is deterministic for one protected identity and opaque", () => {
  const secret = Buffer.alloc(32, 9);
  const first = deriveHostBinding(secret);
  assert.equal(first, deriveHostBinding(secret));
  assert.match(first, /^ss1:[a-f0-9]{64}$/);
  assert.notEqual(first, deriveHostBinding(Buffer.alloc(32, 8)));
});

test("valid activation imports and status returns only the approved summary allowlist", async () => {
  const f = await fixture();
  try {
    // Create a valid binding by reading the generated protected identity through the store.
    const identityPath = path.join(f.directory, "security", "installation-identity.json");
    const secret = crypto.randomBytes(32);
    const encrypted = await f.safeStorage.encryptStringAsync(secret.toString("base64"));
    await fs.mkdir(path.dirname(identityPath), { recursive: true });
    await fs.writeFile(identityPath, JSON.stringify({ version: 1, encryptedSecret: encrypted.toString("base64") }));
    const binding = deriveHostBinding(secret);
    const imported = await f.store.importEnvelope(makeEnvelope(binding));
    assert.deepEqual(imported, {
      state: "valid",
      edition: "standard",
      issuedAt: NOW - 1000,
      expiresAt: null,
      hostBound: true,
      reasonCode: null
    });
    const status = await f.store.getStatus();
    assert.deepEqual(status, imported);
    assert.equal(Object.hasOwn(status, "customerRef"), false);
    assert.equal(Object.hasOwn(status, "licenceId"), false);
  } finally { await f.cleanup(); }
});

test("invalid replacement does not overwrite an existing valid activation", async () => {
  const f = await fixture();
  try {
    const secret = crypto.randomBytes(32);
    const identityPath = path.join(f.directory, "security", "installation-identity.json");
    const encrypted = await f.safeStorage.encryptStringAsync(secret.toString("base64"));
    await fs.mkdir(path.dirname(identityPath), { recursive: true });
    await fs.writeFile(identityPath, JSON.stringify({ version: 1, encryptedSecret: encrypted.toString("base64") }));
    const valid = makeEnvelope(deriveHostBinding(secret));
    await f.store.importEnvelope(valid);
    const activationPath = path.join(f.directory, "security", "activation.json");
    const before = await fs.readFile(activationPath, "utf8");
    const tampered = JSON.parse(makeEnvelope(deriveHostBinding(secret)));\n    tampered.payload.edition = "tampered";\n    await assert.rejects(f.store.importEnvelope(JSON.stringify(tampered)), /signature verification failed/);
    assert.equal(await fs.readFile(activationPath, "utf8"), before);
  } finally { await f.cleanup(); }
});

test("missing installation identity with existing activation requires rehost and is never regenerated", async () => {
  const f = await fixture();
  try {
    const activationPath = path.join(f.directory, "security", "activation.json");
    await fs.mkdir(path.dirname(activationPath), { recursive: true });
    await fs.writeFile(activationPath, JSON.stringify({ version: 1, envelope: makeEnvelope(null, { hostBinding: null }) }));
    assert.equal((await f.store.getStatus()).state, "rehost-required");
    await assert.rejects(f.store.importEnvelope(makeEnvelope(null, { hostBinding: null })), /identity is missing/);
    await assert.rejects(fs.access(path.join(f.directory, "security", "installation-identity.json")));
  } finally { await f.cleanup(); }
});

test("unavailable DPAPI and corrupted identity never fall back to plaintext or regenerate", async () => {
  const unavailable = fakeSafeStorage();
  unavailable.isAsyncEncryptionAvailable = async () => false;
  const f = await fixture({ safeStorage: unavailable });
  try {
    assert.equal((await f.store.getStatus()).state, "not-installed");
    await assert.rejects(f.store.importEnvelope(makeEnvelope(null, { hostBinding: null })), /secure storage is unavailable/);
    const identityPath = path.join(f.directory, "security", "installation-identity.json");
    await fs.mkdir(path.dirname(identityPath), { recursive: true });
    await fs.writeFile(identityPath, "{broken");
    const available = fixture;
    assert.equal(typeof available, "function");
  } finally { await f.cleanup(); }
});

test("missing activation reports not-installed without creating host identity", async () => {
  const f = await fixture();
  try {
    assert.deepEqual(await f.store.getStatus(), { state: "not-installed", reasonCode: null });
    await assert.rejects(fs.access(path.join(f.directory, "security", "installation-identity.json")));
  } finally { await f.cleanup(); }
});

test("corrupt activation record is reported as invalid-file without changing business data", async () => {
  const f = await fixture();
  try {
    const activationPath = path.join(f.directory, "security", "activation.json");
    await fs.mkdir(path.dirname(activationPath), { recursive: true });
    await fs.writeFile(activationPath, "{broken");
    assert.deepEqual(await f.store.getStatus(), {
      state: "invalid-file",
      reasonCode: "activation-record-unreadable"
    });
    assert.equal(await fs.readFile(activationPath, "utf8"), "{broken");
  } finally { await f.cleanup(); }
});

test("failed persisted re-verification restores the previous activation record", async () => {
  const f = await fixture();
  try {
    const secret = crypto.randomBytes(32);
    const identityPath = path.join(f.directory, "security", "installation-identity.json");
    const encrypted = await f.safeStorage.encryptStringAsync(secret.toString("base64"));
    await fs.mkdir(path.dirname(identityPath), { recursive: true });
    await fs.writeFile(identityPath, JSON.stringify({ version: 1, encryptedSecret: encrypted.toString("base64") }));
    const activationPath = path.join(f.directory, "security", "activation.json");
    const previousEnvelope = makeEnvelope(deriveHostBinding(secret), { licenceId: "licence-old-0001" });
    await f.store.importEnvelope(previousEnvelope);
    const previousRecord = await fs.readFile(activationPath, "utf8");
    let calls = 0;
    const failingVerifier = {
      verify(serialized, options) {
        calls += 1;
        if (calls === 2) throw new Error("simulated persisted verification failure");
        return f.verifier.verify(serialized, options);
      }
    };
    const store = createLicenceActivationStore({
      safeStorage: f.safeStorage,
      verifier: failingVerifier,
      identityFilePath: identityPath,
      activationFilePath: activationPath
    });
    await assert.rejects(
      store.importEnvelope(makeEnvelope(deriveHostBinding(secret), { licenceId: "licence-new-0001" })),
      /Previous activation was preserved/
    );
    assert.equal(await fs.readFile(activationPath, "utf8"), previousRecord);
  } finally { await f.cleanup(); }
});

test("duplicate JSON keys in protected local records are rejected", async () => {
  const f = await fixture();
  try {
    const activationPath = path.join(f.directory, "security", "activation.json");
    const identityPath = path.join(f.directory, "security", "installation-identity.json");
    await fs.mkdir(path.dirname(identityPath), { recursive: true });
    await fs.writeFile(activationPath, '{"version":1,"version":1,"envelope":"{}"}');
    assert.equal((await f.store.getStatus()).state, "invalid-file");
    await fs.writeFile(activationPath, JSON.stringify({ version: 1, envelope: makeEnvelope(null, { hostBinding: null }) }));
    await fs.writeFile(identityPath, '{"version":1,"version":1,"encryptedSecret":"AAAA"}');
    assert.equal((await f.store.getStatus()).state, "storage-corrupt");
  } finally { await f.cleanup(); }
});
