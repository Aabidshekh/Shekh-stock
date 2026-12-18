const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {
  createLicenceVerifier,
  canonicalize,
  PRODUCT_ID,
  LICENCE_SCHEMA_VERSION
} = require("../electron/security/licence-verifier.cjs");

const NOW = Date.UTC(2026, 11, 19, 12, 0, 0);
const keyPair = crypto.generateKeyPairSync("ed25519");
const publicKeyPem = keyPair.publicKey.export({ type: "spki", format: "pem" });

function claims(overrides = {}) {
  return {
    schemaVersion: LICENCE_SCHEMA_VERSION,
    productId: PRODUCT_ID,
    licenceId: "licence-test-0001",
    customerRef: "Shekh Stock Test",
    edition: "standard",
    issuedAtMs: NOW - 1000,
    expiresAtMs: null,
    hostBinding: "host-binding-test-000001",
    maxClientSeats: 3,
    features: ["inventory", "reports"],
    ...overrides
  };
}

function signedEnvelope(payload, signer = keyPair.privateKey) {
  const signature = crypto.sign(null, Buffer.from(canonicalize(payload)), signer).toString("base64");
  return JSON.stringify({ payload, signature });
}

function verifier(clock = () => NOW, key = publicKeyPem) {
  return createLicenceVerifier({ publicKeyPem: key, now: clock });
}

test("valid offline Ed25519 licence verifies and exposes only entitlement summary", () => {
  const result = verifier().verify(signedEnvelope(claims()), {
    expectedHostBinding: "host-binding-test-000001"
  });
  assert.deepEqual(result, {
    valid: true,
    licenceId: "licence-test-0001",
    customerRef: "Shekh Stock Test",
    edition: "standard",
    issuedAtMs: NOW - 1000,
    expiresAtMs: null,
    hostBound: true,
    maxClientSeats: 3,
    features: ["inventory", "reports"]
  });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.features), true);
});

test("valid perpetual unbound licence does not require a host identity", () => {
  const result = verifier().verify(signedEnvelope(claims({ hostBinding: null })));
  assert.equal(result.hostBound, false);
});

test("canonicalization sorts object keys recursively and rejects non-JSON values", () => {
  assert.equal(canonicalize({ z: 1, a: { y: true, b: null } }), '{"a":{"b":null,"y":true},"z":1}');
  assert.throws(() => canonicalize({ value: undefined }), /JSON data/);
  assert.throws(() => canonicalize({ value: Number.NaN }), /invalid number/);
  assert.throws(() => canonicalize(new Array(1)), /dense JSON arrays/);
  const sparseNested = [1, , 3];
  assert.throws(() => canonicalize({ values: sparseNested }), /dense JSON arrays/);
  const customArray = [1];
  customArray.extra = true;
  assert.throws(() => canonicalize(customArray), /dense JSON arrays/);
});

test("tampered payload, signature and wrong signing key are rejected", () => {
  const original = JSON.parse(signedEnvelope(claims()));
  original.payload.maxClientSeats = 99;
  assert.throws(() => verifier().verify(JSON.stringify(original)), /signature verification failed/);

  const wrongKey = crypto.generateKeyPairSync("ed25519");
  assert.throws(() => verifier().verify(signedEnvelope(claims(), wrongKey.privateKey)), /signature verification failed/);

  original.payload = claims();
  original.signature = Buffer.alloc(64, 7).toString("base64");
  assert.throws(() => verifier().verify(JSON.stringify(original)), /signature verification failed/);
});

test("rejects wrong product, unsupported schema, unknown claims and malformed envelopes", () => {
  assert.throws(() => verifier().verify(signedEnvelope(claims({ productId: "other-app" }))), /unsupported product or schema/);
  assert.throws(() => verifier().verify(signedEnvelope(claims({ schemaVersion: 2 }))), /unsupported product or schema/);
  assert.throws(() => verifier().verify(signedEnvelope({ ...claims(), hidden: true })), /unsupported claim/);
  assert.throws(() => verifier().verify("{broken"), /not valid JSON/);
  assert.throws(() => verifier().verify(JSON.stringify({ payload: claims(), signature: "bad!" })), /unsupported format/);
});

test("rejects duplicate JSON keys in both the envelope and signed claims", () => {
  const valid = JSON.parse(signedEnvelope(claims()));
  const duplicateEnvelope = '{"payload":' + JSON.stringify(valid.payload) + ',"signature":' + JSON.stringify(valid.signature) + ',"signature":' + JSON.stringify(valid.signature) + '}';
  assert.throws(() => verifier().verify(duplicateEnvelope), /duplicate object keys/);

  const payloadWithDuplicate = JSON.stringify(valid.payload).replace(
    '"maxClientSeats":3',
    '"maxClientSeats":3,"maxClientSeats":3'
  );
  const duplicateClaim = '{"payload":' + payloadWithDuplicate + ',"signature":' + JSON.stringify(valid.signature) + '}';
  assert.throws(() => verifier().verify(duplicateClaim), /duplicate object keys/);

  const escapedDuplicate = '{"payload":{"a":1,"\\u0061":2},"signature":"x"}';
  assert.throws(() => verifier().verify(escapedDuplicate), /duplicate object keys/);
});

test("duplicate-key scanner checks nested objects but ignores key-like text inside strings", () => {
  const valid = JSON.parse(signedEnvelope(claims()));
  const payloadWithNestedDuplicate = JSON.stringify(valid.payload).replace(
    /}$/,
    ',"metadata":{"nested":1,"nested":2}}'
  );
  const nestedDuplicate = '{"payload":' + payloadWithNestedDuplicate +
    ',"signature":' + JSON.stringify(valid.signature) + '}';
  assert.throws(() => verifier().verify(nestedDuplicate), /duplicate object keys/);

  const keyLikeText = JSON.stringify({
    payload: claims({ customerRef: 'literal "nested":1,"nested":2 text' }),
    signature: valid.signature
  });
  assert.throws(() => verifier().verify(keyLikeText), /signature verification failed/);
});

test("rejects wrong host, invalid dates, expiry, seat counts and feature lists", () => {
  assert.throws(() => verifier().verify(signedEnvelope(claims()), { expectedHostBinding: "different-host-binding-0001" }), /different host/);
  assert.throws(() => verifier().verify(signedEnvelope(claims({ issuedAtMs: NOW + 10 * 60 * 1000 }))), /issue date is invalid/);
  assert.throws(() => verifier().verify(signedEnvelope(claims({ expiresAtMs: NOW - 1 }))), /has expired/);
  assert.throws(() => verifier(() => NOW + 1).verify(signedEnvelope(claims({ expiresAtMs: NOW }))), /has expired/);
  assert.throws(() => verifier().verify(signedEnvelope(claims({ expiresAtMs: NOW }))), /has expired/);
  assert.throws(() => verifier().verify(signedEnvelope(claims({ maxClientSeats: 0 })), { expectedHostBinding: "host-binding-test-000001" }), /seat limit is invalid/);
  assert.throws(() => verifier().verify(signedEnvelope(claims({ maxClientSeats: 101 })), { expectedHostBinding: "host-binding-test-000001" }), /seat limit is invalid/);
  assert.throws(() => verifier().verify(signedEnvelope(claims({ features: ["reports", "reports"] })), { expectedHostBinding: "host-binding-test-000001" }), /feature entitlements are invalid/);
});

test("rejects private-key PEM configuration and invalid verifier clocks", () => {
  const privateKeyPem = keyPair.privateKey.export({ type: "pkcs8", format: "pem" });
  assert.throws(
    () => createLicenceVerifier({ publicKeyPem: privateKeyPem }),
    /public key, not a private key/
  );
  assert.throws(
    () => verifier(() => Number.NaN).verify(signedEnvelope(claims())),
    /verification clock is invalid/
  );
  assert.throws(
    () => verifier(() => -1).verify(signedEnvelope(claims())),
    /verification clock is invalid/
  );
});

test("rejects invalid key types and missing trusted public key", () => {
  assert.throws(() => createLicenceVerifier(), /public key is required/);
  const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const rsaPem = rsa.publicKey.export({ type: "spki", format: "pem" });
  assert.throws(() => createLicenceVerifier({ publicKeyPem: rsaPem }), /must be Ed25519/);
});

test("rejects oversized licence files", () => {
  assert.throws(() => verifier().verify(" ".repeat(65 * 1024)), /size limit/);
});
