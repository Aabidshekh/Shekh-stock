const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { createDatabaseKeyStore, KEY_BYTES } = require("./key-store.cjs");

async function withTempDirectory(fn) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-key-"));
  try { return await fn(directory); }
  finally { fs.rmSync(directory, { recursive:true, force:true }); }
}

function fakeSafeStorage({ available = true, shouldReEncrypt = false } = {}) {
  return {
    async isAsyncEncryptionAvailable() { return available; },
    async encryptStringAsync(value) { return Buffer.from("test-protected:" + value, "utf8"); },
    async decryptStringAsync(value) {
      const text = value.toString("utf8");
      if (!text.startsWith("test-protected:")) throw new Error("cannot decrypt");
      return { result:text.slice("test-protected:".length), shouldReEncrypt };
    }
  };
}

test("key store creates a random 256-bit key and persists only protected bytes", async () => {
  await withTempDirectory(async directory => {
    const keyFilePath = path.join(directory, "security", "database-key.json");
    const store = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage(),
      keyFilePath,
      databaseExists:() => false
    });
    const key = await store.loadOrCreate();
    assert.equal(key.length, KEY_BYTES);
    const record = JSON.parse(fs.readFileSync(keyFilePath, "utf8"));
    assert.equal(record.version, 1);
    assert.ok(!record.encryptedKey.includes(key.toString("base64")));
    assert.ok(!fs.readFileSync(keyFilePath, "utf8").includes(key.toString("hex")));
    key.fill(0);
  });
});

test("key store reopens with the same key after restart", async () => {
  await withTempDirectory(async directory => {
    const keyFilePath = path.join(directory, "database-key.json");
    const safeStorage = fakeSafeStorage();
    const first = createDatabaseKeyStore({ safeStorage, keyFilePath, databaseExists:() => false });
    const firstKey = await first.loadOrCreate();
    const expected = Buffer.from(firstKey);
    firstKey.fill(0);

    const second = createDatabaseKeyStore({ safeStorage, keyFilePath, databaseExists:() => true });
    const reopenedKey = await second.loadOrCreate();
    assert.deepEqual(reopenedKey, expected);
    reopenedKey.fill(0);
    expected.fill(0);
  });
});


test("key store can persist a recovered 256-bit key through DPAPI protection", async () => {
  await withTempDirectory(async directory => {
    const keyFilePath = path.join(directory, "recovered", "database-key.json");
    const expected = crypto.randomBytes(KEY_BYTES);
    const store = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage(),
      keyFilePath,
      databaseExists:() => true
    });
    assert.equal(await store.save(expected), true);
    const reopened = await store.loadOrCreate();
    assert.deepEqual(reopened, expected);
    reopened.fill(0);
    expected.fill(0);
  });
});

test("missing key with an existing database fails closed instead of generating a new key", async () => {
  await withTempDirectory(async directory => {
    const keyFilePath = path.join(directory, "missing-key.json");
    const store = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage(),
      keyFilePath,
      databaseExists:() => true
    });
    await assert.rejects(store.loadOrCreate(), /key is missing/i);
    assert.equal(fs.existsSync(keyFilePath), false);
  });
});

test("unavailable DPAPI storage and corrupt key files fail closed", async () => {
  await withTempDirectory(async directory => {
    const unavailable = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage({available:false}),
      keyFilePath:path.join(directory, "unavailable.json"),
      databaseExists:() => false
    });
    await assert.rejects(unavailable.loadOrCreate(), /secure key storage is unavailable/i);

    const keyFilePath = path.join(directory, "corrupt.json");
    fs.writeFileSync(keyFilePath, "{broken", "utf8");
    const corrupt = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage(),
      keyFilePath,
      databaseExists:() => true
    });
    await assert.rejects(corrupt.loadOrCreate(), /corrupt/i);
    assert.equal(fs.readFileSync(keyFilePath, "utf8"), "{broken");
  });
});

test("key store refreshes protected ciphertext when safeStorage requests re-encryption", async () => {
  await withTempDirectory(async directory => {
    const keyFilePath = path.join(directory, "rotate.json");
    const initial = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage(),
      keyFilePath,
      databaseExists:() => false
    });
    const key = await initial.loadOrCreate();
    const expected = Buffer.from(key);
    key.fill(0);

    const rotating = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage({shouldReEncrypt:true}),
      keyFilePath,
      databaseExists:() => true
    });
    const reopened = await rotating.loadOrCreate();
    assert.deepEqual(reopened, expected);
    reopened.fill(0);
    expected.fill(0);
  });
});


function userBoundSafeStorage(userSecret) {
  return {
    async isAsyncEncryptionAvailable() { return true; },
    async encryptStringAsync(value) {
      const nonce = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv("aes-256-gcm", userSecret, nonce);
      const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
      return Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]);
    },
    async decryptStringAsync(value) {
      if (!Buffer.isBuffer(value) || value.length < 29) throw new Error("invalid protected record");
      const decipher = crypto.createDecipheriv("aes-256-gcm", userSecret, value.subarray(0, 12));
      decipher.setAuthTag(value.subarray(12, 28));
      return { result:Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]).toString("utf8"), shouldReEncrypt:false };
    }
  };
}

test("copying the protected key file to a different Windows user cannot unlock the copied database", async () => {
  await withTempDirectory(async directory => {
    const sourceKeyPath = path.join(directory, "pc-a", "database-key.json");
    const copiedKeyPath = path.join(directory, "pc-b", "database-key.json");
    const pcASecret = crypto.randomBytes(32);
    const pcBSecret = crypto.randomBytes(32);
    try {
      const originalStore = createDatabaseKeyStore({
        safeStorage:userBoundSafeStorage(pcASecret),
        keyFilePath:sourceKeyPath,
        databaseExists:() => false
      });
      const originalKey = await originalStore.loadOrCreate();
      originalKey.fill(0);
      fs.mkdirSync(path.dirname(copiedKeyPath), { recursive:true });
      fs.copyFileSync(sourceKeyPath, copiedKeyPath);
      const copiedBytes = fs.readFileSync(copiedKeyPath);

      const copiedStore = createDatabaseKeyStore({
        safeStorage:userBoundSafeStorage(pcBSecret),
        keyFilePath:copiedKeyPath,
        databaseExists:() => true
      });
      await assert.rejects(copiedStore.loadOrCreate(), /could not decrypt the database key/i);
      assert.deepEqual(fs.readFileSync(copiedKeyPath), copiedBytes,
        "failed decryption must not overwrite or replace the copied key record");
    } finally {
      pcASecret.fill(0);
      pcBSecret.fill(0);
    }
  });
});
