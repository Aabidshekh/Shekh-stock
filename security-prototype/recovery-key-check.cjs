const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const { wrapDatabaseKey, unwrapDatabaseKey } = require("./recovery-key.cjs");

test("owner recovery code unwraps the same 256-bit database key", () => {
  const databaseKey = crypto.randomBytes(32);
  const { recoveryCode, record } = wrapDatabaseKey(databaseKey);
  assert.equal(recoveryCode.length, 43);
  assert.equal(record.version, 1);
  assert.equal(record.algorithm, "aes-256-gcm");
  const recovered = unwrapDatabaseKey(record, recoveryCode);
  assert.deepEqual(recovered, databaseKey);
  recovered.fill(0);
  databaseKey.fill(0);
});

test("wrong recovery code fails without returning a partial key", () => {
  const databaseKey = crypto.randomBytes(32);
  const first = wrapDatabaseKey(databaseKey);
  const second = wrapDatabaseKey(databaseKey);
  assert.throws(
    () => unwrapDatabaseKey(first.record, second.recoveryCode),
    /incorrect|changed/i
  );
  databaseKey.fill(0);
});

test("tampered recovery record and unsupported versions fail closed", () => {
  const databaseKey = crypto.randomBytes(32);
  const { recoveryCode, record } = wrapDatabaseKey(databaseKey);
  const tampered = { ...record, ciphertext:Buffer.from("x".repeat(32)).toString("base64") };
  assert.throws(() => unwrapDatabaseKey(tampered, recoveryCode), /incorrect|changed/i);
  assert.throws(() => unwrapDatabaseKey({ ...record, version:99 }, recoveryCode), /unsupported/i);
  databaseKey.fill(0);
});

test("recovery record contains no plaintext database key or recovery code", () => {
  const databaseKey = crypto.randomBytes(32);
  const { recoveryCode, record } = wrapDatabaseKey(databaseKey);
  const serialized = JSON.stringify(record);
  assert.ok(!serialized.includes(databaseKey.toString("hex")));
  assert.ok(!serialized.includes(databaseKey.toString("base64")));
  assert.ok(!serialized.includes(recoveryCode));
  databaseKey.fill(0);
});
