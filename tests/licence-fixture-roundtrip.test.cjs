const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  createLicenceVerifier,
  canonicalize,
  PRODUCT_ID,
  LICENCE_SCHEMA_VERSION
} = require("../electron/security/licence-verifier.cjs");

test("signed offline licence fixture survives disk import without persisting a signing key", () => {
  const now = Date.UTC(2026, 11, 19, 12, 0, 0);
  const pair = crypto.generateKeyPairSync("ed25519");
  const publicKeyPem = pair.publicKey.export({ type: "spki", format: "pem" });
  const claims = {
    schemaVersion: LICENCE_SCHEMA_VERSION,
    productId: PRODUCT_ID,
    licenceId: "fixture-roundtrip-0001",
    customerRef: "CI fixture only",
    edition: "standard",
    issuedAtMs: now - 1000,
    expiresAtMs: null,
    hostBinding: "fixture-host-binding-000001",
    maxClientSeats: 3,
    features: ["inventory", "reports"]
  };
  const signature = crypto.sign(null, Buffer.from(canonicalize(claims)), pair.privateKey).toString("base64");
  const envelope = JSON.stringify({ payload: claims, signature });
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-stock-licence-fixture-"));

  try {
    const licencePath = path.join(tempDir, "licence.json");
    const publicKeyPath = path.join(tempDir, "verification-public-key.pem");
    fs.writeFileSync(licencePath, envelope, { encoding: "utf8", flag: "wx" });
    fs.writeFileSync(publicKeyPath, publicKeyPem, { encoding: "utf8", flag: "wx" });

    const importedEnvelope = fs.readFileSync(licencePath, "utf8");
    const importedPublicKey = fs.readFileSync(publicKeyPath, "utf8");
    const result = createLicenceVerifier({
      publicKeyPem: importedPublicKey,
      now: () => now
    }).verify(importedEnvelope, {
      expectedHostBinding: "fixture-host-binding-000001"
    });

    assert.equal(result.valid, true);
    assert.equal(result.licenceId, "fixture-roundtrip-0001");
    assert.equal(result.maxClientSeats, 3);
    assert.deepEqual(result.features, ["inventory", "reports"]);
    assert.deepEqual(fs.readdirSync(tempDir).sort(), ["licence.json", "verification-public-key.pem"]);
    assert.doesNotMatch(importedEnvelope, /PRIVATE KEY/);
    assert.doesNotMatch(importedPublicKey, /PRIVATE KEY/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
