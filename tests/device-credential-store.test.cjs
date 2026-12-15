const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  createDeviceCredentialStore
} = require("../electron/security/device-credential-store.cjs");

async function setup(overrides = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-device-credential-"));
  const filePath = path.join(directory, "device-credential.json");
  let available = true;
  let reEncrypt = false;
  const safeStorage = {
    async isAsyncEncryptionAvailable() { return available; },
    async encryptStringAsync(value) { return Buffer.from("protected:" + value, "utf8"); },
    async decryptStringAsync(value) {
      const decoded = value.toString("utf8");
      if (!decoded.startsWith("protected:")) throw new Error("bad ciphertext");
      return { result:decoded.slice("protected:".length), shouldReEncrypt:reEncrypt };
    },
    ...overrides
  };
  return {
    directory, filePath, safeStorage,
    store:createDeviceCredentialStore({ safeStorage, filePath }),
    setAvailable(value) { available = value; },
    setReEncrypt(value) { reEncrypt = value; }
  };
}

test("paired-device credential is protected at rest and survives reload", async () => {
  const context = await setup();
  try {
    const credential = "A".repeat(43);
    await context.store.save(credential);
    const bytes = await fs.readFile(context.filePath);
    assert.equal(bytes.includes(Buffer.from(credential)), false);
    assert.equal(bytes.includes(Buffer.from("protected:" + credential)), false);
    assert.equal(await context.store.load(), credential);
    assert.deepEqual(await context.store.clear(), { success:true, alreadyAbsent:false });
    assert.equal(await context.store.load(), null);
    assert.deepEqual(await context.store.clear(), { success:true, alreadyAbsent:true });
  } finally {
    await fs.rm(context.directory, { recursive:true, force:true });
  }
});

test("credential store refuses plaintext fallback when Windows secure storage is unavailable", async () => {
  const context = await setup();
  try {
    context.setAvailable(false);
    await assert.rejects(context.store.save("A".repeat(43)), /secure credential storage is unavailable/);
    await assert.rejects(context.store.load(), /secure credential storage is unavailable/);
    await assert.rejects(fs.access(context.filePath));
  } finally {
    await fs.rm(context.directory, { recursive:true, force:true });
  }
});

test("credential store rejects malformed credentials and corrupt encrypted records", async () => {
  const context = await setup();
  try {
    await assert.rejects(context.store.save("short"), /invalid format/);
    await fs.writeFile(context.filePath, "{broken", "utf8");
    await assert.rejects(context.store.load(), /file is corrupt/);
    await fs.writeFile(context.filePath, JSON.stringify({ version:99, encryptedCredential:"YWJjZGVmZ2hpamtsbW5vcA==" }), "utf8");
    await assert.rejects(context.store.load(), /unsupported format/);
  } finally {
    await fs.rm(context.directory, { recursive:true, force:true });
  }
});

test("credential store re-protects credentials when safeStorage requests migration", async () => {
  const context = await setup();
  try {
    const credential = "B".repeat(43);
    await context.store.save(credential);
    context.setReEncrypt(true);
    assert.equal(await context.store.load(), credential);
    const record = JSON.parse(await fs.readFile(context.filePath, "utf8"));
    assert.equal(record.version, 1);
    assert.equal(Buffer.from(record.encryptedCredential, "base64").toString("utf8"), "protected:" + credential);
  } finally {
    await fs.rm(context.directory, { recursive:true, force:true });
  }
});

test("credential store refuses a symlinked credential path", async () => {
  const safeStorage = {
    async isAsyncEncryptionAvailable() { return true; },
    async encryptStringAsync(value) { return Buffer.from("protected:" + value, "utf8"); },
    async decryptStringAsync(value) { return { result:value.toString().slice("protected:".length), shouldReEncrypt:false }; }
  };
  const fileSystem = {
    async lstat() { return { isFile:() => false, isSymbolicLink:() => true, size:128 }; },
    async readFile() { throw new Error("must not follow symlink"); }
  };
  const store = createDeviceCredentialStore({
    safeStorage,
    filePath:path.join(os.tmpdir(), "symlinked-device-credential.json"),
    fileSystem
  });
  await assert.rejects(store.load(), /file is invalid or too large/);
});
