const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  createLicenceActivationStore,
  createLicenceActivationRequestStore,
  deriveHostBinding
} = require("../electron/security/licence-activation-store.cjs");
const {
  createLicenceVerifier,
  canonicalize,
  PRODUCT_ID,
  LICENCE_SCHEMA_VERSION
} = require("../electron/security/licence-verifier.cjs");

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
      return {
        result: Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]).toString("utf8")
      };
    }
  };
}

async function fixture(options = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-licence-store-"));
  const safeStorage = options.safeStorage || fakeSafeStorage();
  const verifier = createLicenceVerifier({ publicKeyPem, now: () => NOW });
  const identityFilePath = path.join(directory, "security", "installation-identity.json");
  const activationFilePath = path.join(directory, "security", "activation.json");
  const store = createLicenceActivationStore({
    safeStorage,
    verifier,
    identityFilePath,
    activationFilePath,
    randomBytes: options.randomBytes,
    fileSystem: options.fileSystem,
    now: options.now
  });
  return {
    directory, safeStorage, store, verifier, identityFilePath, activationFilePath,
    cleanup: () => fs.rm(directory, { recursive: true, force: true })
  };
}

async function writeIdentity(f, secret) {
  const encrypted = await f.safeStorage.encryptStringAsync(secret.toString("base64"));
  await fs.mkdir(path.dirname(f.identityFilePath), { recursive: true });
  await fs.writeFile(f.identityFilePath, JSON.stringify({
    version: 1,
    encryptedSecret: encrypted.toString("base64")
  }));
}

test("installation identity is DPAPI-protected and stable across store instances", async () => {
  const f = await fixture();
  try {
    const imported = await f.store.importEnvelope(makeEnvelope(null, { hostBinding: null }));
    assert.equal(imported.state, "valid");
    const record = JSON.parse(await fs.readFile(f.identityFilePath, "utf8"));
    assert.equal(record.version, 1);
    assert.equal(typeof record.encryptedSecret, "string");
    assert.equal(JSON.stringify(record).includes("-----BEGIN"), false);

    const reopened = createLicenceActivationStore({
      safeStorage: f.safeStorage,
      verifier: f.verifier,
      identityFilePath: f.identityFilePath,
      activationFilePath: f.activationFilePath
    });
    assert.equal((await reopened.getStatus()).state, "valid");
  } finally {
    await f.cleanup();
  }
});

test("offline activation requests keep a stable opaque host binding without exposing the installation secret", async () => {
  const f = await fixture({ now: () => NOW });
  try {
    const first = await f.store.createActivationRequest();
    const second = await f.store.createActivationRequest();
    assert.deepEqual(Object.keys(first).sort(), [
      "createdAtMs",
      "hostBinding",
      "licenceSchemaVersion",
      "productId",
      "requestId",
      "requestVersion"
    ]);
    assert.equal(first.requestVersion, 1);
    assert.equal(first.productId, PRODUCT_ID);
    assert.equal(first.licenceSchemaVersion, LICENCE_SCHEMA_VERSION);
    assert.equal(first.createdAtMs, NOW);
    assert.match(first.requestId, /^[0-9a-f-]{36}$/);
    assert.notEqual(first.requestId, second.requestId);
    assert.equal(first.hostBinding, second.hostBinding);
    assert.match(first.hostBinding, /^ss1:[a-f0-9]{64}$/);
    assert.equal(JSON.stringify(first).includes("encryptedSecret"), false);
    assert.equal(JSON.stringify(first).includes("installationSecret"), false);
    const identity = JSON.parse(await fs.readFile(f.identityFilePath, "utf8"));
    assert.equal(typeof identity.encryptedSecret, "string");
  } finally {
    await f.cleanup();
  }
});

test("request-only store works without any licence verifier or activation path", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-licence-request-only-"));
  const safeStorage = fakeSafeStorage();
  const store = createLicenceActivationRequestStore({
    safeStorage,
    identityFilePath: path.join(directory, "security", "installation-identity.json"),
    now: () => NOW
  });
  try {
    assert.deepEqual(Object.keys(store), ["createActivationRequest"]);
    assert.equal(Object.hasOwn(store, "getStatus"), false);
    assert.equal(Object.hasOwn(store, "importEnvelope"), false);
    const request = await store.createActivationRequest();
    assert.equal(request.productId, PRODUCT_ID);
    assert.equal(request.licenceSchemaVersion, LICENCE_SCHEMA_VERSION);
    assert.match(request.hostBinding, /^ss1:[a-f0-9]{64}$/);
    const identity = JSON.parse(await fs.readFile(
      path.join(directory, "security", "installation-identity.json"), "utf8"
    ));
    assert.equal(identity.version, 1);
    assert.equal(typeof identity.encryptedSecret, "string");
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("request-only store refuses a corrupt pre-existing identity without replacing it", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-licence-request-corrupt-"));
  const identityFilePath = path.join(directory, "security", "installation-identity.json");
  const safeStorage = fakeSafeStorage();
  await fs.mkdir(path.dirname(identityFilePath), { recursive: true });
  await fs.writeFile(identityFilePath, "{corrupt");
  const store = createLicenceActivationRequestStore({
    safeStorage,
    identityFilePath,
    now: () => NOW
  });
  try {
    await assert.rejects(store.createActivationRequest(), /corrupt/);
    assert.equal(await fs.readFile(identityFilePath, "utf8"), "{corrupt");
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("invalid system clock prevents activation request and identity creation", async () => {
  const f = await fixture({ now: () => -1 });
  try {
    await assert.rejects(f.store.createActivationRequest(), /System clock is invalid/);
    await assert.rejects(fs.access(f.identityFilePath));
  } finally {
    await f.cleanup();
  }
});

test("host binding is deterministic for one protected identity and opaque", () => {
  const secret = Buffer.alloc(32, 9);
  const first = deriveHostBinding(secret);
  assert.equal(first, deriveHostBinding(secret));
  assert.match(first, /^ss1:[a-f0-9]{64}$/);
  assert.notEqual(first, deriveHostBinding(Buffer.alloc(32, 8)));
});

test("valid host-bound activation exposes only the approved status summary", async () => {
  const f = await fixture();
  try {
    const secret = crypto.randomBytes(32);
    await writeIdentity(f, secret);
    const imported = await f.store.importEnvelope(makeEnvelope(deriveHostBinding(secret)));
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
  } finally {
    await f.cleanup();
  }
});

test("invalid replacement does not overwrite an existing valid activation", async () => {
  const f = await fixture();
  try {
    const secret = crypto.randomBytes(32);
    await writeIdentity(f, secret);
    const valid = makeEnvelope(deriveHostBinding(secret));
    await f.store.importEnvelope(valid);
    const before = await fs.readFile(f.activationFilePath, "utf8");

    const tampered = JSON.parse(makeEnvelope(deriveHostBinding(secret)));
    tampered.payload.edition = "tampered";
    await assert.rejects(
      f.store.importEnvelope(JSON.stringify(tampered)),
      /signature verification failed/
    );
    assert.equal(await fs.readFile(f.activationFilePath, "utf8"), before);
  } finally {
    await f.cleanup();
  }
});

test("missing installation identity with existing activation requires rehost and is never regenerated", async () => {
  const f = await fixture();
  try {
    await fs.mkdir(path.dirname(f.activationFilePath), { recursive: true });
    await fs.writeFile(f.activationFilePath, JSON.stringify({
      version: 1,
      envelope: makeEnvelope(null, { hostBinding: null })
    }));
    assert.equal((await f.store.getStatus()).state, "rehost-required");
    await assert.rejects(
      f.store.importEnvelope(makeEnvelope(null, { hostBinding: null })),
      /identity is missing/
    );
    await assert.rejects(fs.access(f.identityFilePath));
  } finally {
    await f.cleanup();
  }
});

test("unavailable DPAPI and corrupted identity never fall back to plaintext or regenerate", async () => {
  const unavailable = fakeSafeStorage();
  unavailable.isAsyncEncryptionAvailable = async () => false;
  const f = await fixture({ safeStorage: unavailable });
  try {
    assert.equal((await f.store.getStatus()).state, "not-installed");
    await assert.rejects(
      f.store.importEnvelope(makeEnvelope(null, { hostBinding: null })),
      /secure storage is unavailable/
    );
  } finally {
    await f.cleanup();
  }

  const damaged = await fixture();
  try {
    await fs.mkdir(path.dirname(damaged.identityFilePath), { recursive: true });
    await fs.writeFile(damaged.identityFilePath, "{broken");
    await fs.writeFile(damaged.activationFilePath, JSON.stringify({
      version: 1,
      envelope: makeEnvelope(null, { hostBinding: null })
    }));
    assert.equal((await damaged.store.getStatus()).state, "storage-corrupt");
    await assert.rejects(
      damaged.store.importEnvelope(makeEnvelope(null, { hostBinding: null })),
      /corrupt/
    );
    assert.equal(await fs.readFile(damaged.identityFilePath, "utf8"), "{broken");
  } finally {
    await damaged.cleanup();
  }
});

test("missing activation reports not-installed without creating host identity", async () => {
  const f = await fixture();
  try {
    assert.deepEqual(await f.store.getStatus(), {
      state: "not-installed",
      reasonCode: null
    });
    await assert.rejects(fs.access(f.identityFilePath));
  } finally {
    await f.cleanup();
  }
});

test("corrupt activation record is reported as invalid-file and preserved", async () => {
  const f = await fixture();
  try {
    await fs.mkdir(path.dirname(f.activationFilePath), { recursive: true });
    await fs.writeFile(f.activationFilePath, "{broken");
    assert.deepEqual(await f.store.getStatus(), {
      state: "invalid-file",
      reasonCode: "activation-record-unreadable"
    });
    assert.equal(await fs.readFile(f.activationFilePath, "utf8"), "{broken");
  } finally {
    await f.cleanup();
  }
});

test("failed persisted re-verification restores the previous activation record", async () => {
  const f = await fixture();
  try {
    const secret = crypto.randomBytes(32);
    await writeIdentity(f, secret);
    const previousEnvelope = makeEnvelope(deriveHostBinding(secret), {
      licenceId: "licence-old-0001"
    });
    await f.store.importEnvelope(previousEnvelope);
    const previousRecord = await fs.readFile(f.activationFilePath, "utf8");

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
      identityFilePath: f.identityFilePath,
      activationFilePath: f.activationFilePath
    });
    await assert.rejects(
      store.importEnvelope(makeEnvelope(deriveHostBinding(secret), {
        licenceId: "licence-new-0001"
      })),
      /Previous activation was preserved/
    );
    assert.equal(await fs.readFile(f.activationFilePath, "utf8"), previousRecord);
  } finally {
    await f.cleanup();
  }
});

test("duplicate JSON keys in protected local records are rejected", async () => {
  const f = await fixture();
  try {
    await fs.mkdir(path.dirname(f.identityFilePath), { recursive: true });
    await fs.writeFile(f.activationFilePath, '{"version":1,"version":1,"envelope":"{}"}');
    assert.equal((await f.store.getStatus()).state, "invalid-file");

    await fs.writeFile(f.activationFilePath, JSON.stringify({
      version: 1,
      envelope: makeEnvelope(null, { hostBinding: null })
    }));
    await fs.writeFile(f.identityFilePath, '{"version":1,"version":1,"encryptedSecret":"AAAA"}');
    assert.equal((await f.store.getStatus()).state, "storage-corrupt");
  } finally {
    await f.cleanup();
  }
});
