const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  createLanTlsIdentityStore,
  certificateFingerprint,
  validateIdentity
} = require("../electron/security/lan-tls-identity.cjs");

async function setup(overrides = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(),"shekh-lan-tls-"));
  const filePath = path.join(directory,"security","lan-tls-identity.json");
  let available = true;
  let shouldReEncrypt = false;
  const safeStorage = {
    async isAsyncEncryptionAvailable(){ return available; },
    async encryptStringAsync(value){ return Buffer.from("protected:"+value,"utf8"); },
    async decryptStringAsync(value){
      const raw = value.toString("utf8");
      if(!raw.startsWith("protected:"))throw new Error("bad protected data");
      return { result:raw.slice("protected:".length), shouldReEncrypt };
    }
  };
  const store = createLanTlsIdentityStore({
    safeStorage,
    filePath,
    ...overrides
  });
  return {
    directory,filePath,store,safeStorage,
    setAvailable(value){available=value;},
    setShouldReEncrypt(value){shouldReEncrypt=value;},
    async cleanup(){await fs.rm(directory,{recursive:true,force:true});}
  };
}

test("LAN TLS identity is generated once, encrypted at rest and reloads with the same fingerprint", async () => {
  const env = await setup();
  try {
    const first = await env.store.loadOrCreate();
    assert.equal(first.fingerprint.length,64);
    assert.equal(first.fingerprint,certificateFingerprint(first.certificatePem));
    assert.ok(first.privateKeyPem.includes("PRIVATE KEY"));
    const raw = await fs.readFile(env.filePath,"utf8");
    assert.equal(raw.includes(first.privateKeyPem),false);
    assert.equal(raw.includes("protected:"),false);

    const second = await env.store.loadOrCreate();
    assert.equal(second.fingerprint,first.fingerprint);
    assert.equal(second.privateKeyPem,first.privateKeyPem);
  } finally { await env.cleanup(); }
});

test("concurrent LAN host starts share one TLS identity initialization", async () => {
  const env = await setup();
  try {
    const [first, second, third] = await Promise.all([
      env.store.getOrCreate(),
      env.store.getOrCreate(),
      env.store.loadOrCreate()
    ]);
    assert.equal(first.fingerprint, second.fingerprint);
    assert.equal(second.fingerprint, third.fingerprint);
    const persisted = await env.store.load();
    assert.equal(persisted.fingerprint, first.fingerprint);
  } finally { await env.cleanup(); }
});

test("LAN TLS identity fails closed when Windows secure storage is unavailable", async () => {
  const env = await setup();
  try {
    env.setAvailable(false);
    await assert.rejects(env.store.loadOrCreate(),/secure storage is unavailable/);
    await assert.rejects(fs.access(env.filePath));
  } finally { await env.cleanup(); }
});

test("corrupt or tampered LAN TLS identity records are never silently replaced", async () => {
  const env = await setup();
  try {
    const identity = await env.store.loadOrCreate();
    const record = JSON.parse(await fs.readFile(env.filePath,"utf8"));
    record.fingerprint = crypto.randomBytes(32).toString("hex");
    await fs.writeFile(env.filePath,JSON.stringify(record));
    await assert.rejects(env.store.loadOrCreate(),/fingerprint does not match/);
    assert.equal((await fs.readFile(env.filePath,"utf8")).includes(identity.privateKeyPem),false);
  } finally { await env.cleanup(); }
});

test("LAN TLS identity rotation produces a new pin only through the explicit rotate operation", async () => {
  const env = await setup();
  try {
    const first = await env.store.loadOrCreate();
    const second = await env.store.rotate();
    assert.notEqual(second.fingerprint,first.fingerprint);
    const loaded = await env.store.load();
    assert.equal(loaded.fingerprint,second.fingerprint);
  } finally { await env.cleanup(); }
});

test("LAN TLS identity re-encrypts protected key material when safeStorage requests it", async () => {
  const env = await setup();
  try {
    await env.store.loadOrCreate();
    env.setShouldReEncrypt(true);
    const before = await fs.readFile(env.filePath,"utf8");
    const loaded = await env.store.load();
    const after = await fs.readFile(env.filePath,"utf8");
    assert.equal(loaded.fingerprint,JSON.parse(before).fingerprint);
    assert.equal(after, before);
  } finally { await env.cleanup(); }
});

test("LAN TLS identity refuses a symlinked identity path before reading it", async () => {
  let readAttempted = false;
  const env = await setup({
    fileSystem: {
      async lstat() {
        return { isFile:()=>false, isSymbolicLink:()=>true, size:256 };
      },
      async readFile() { readAttempted = true; throw new Error("must not follow symlink"); }
    }
  });
  try {
    await assert.rejects(env.store.load(),/invalid or too large/);
    assert.equal(readAttempted,false);
  } finally { await env.cleanup(); }
});

test("LAN TLS identity validation rejects expired certificates", async () => {
  const env = await setup();
  try {
    const identity = await env.store.loadOrCreate();
    assert.throws(
      ()=>validateIdentity(identity.certificatePem,identity.privateKeyPem,identity.fingerprint,Date.now()+3*365*24*60*60*1000),
      /not currently valid/
    );
  } finally { await env.cleanup(); }
});
