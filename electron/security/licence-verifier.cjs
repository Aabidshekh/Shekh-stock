const crypto = require("node:crypto");

const PRODUCT_ID = "shekh-stock";
const LICENCE_SCHEMA_VERSION = 1;
const MAX_LICENCE_BYTES = 64 * 1024;
const MAX_CLIENT_SEATS = 100;
const MAX_FEATURES = 100;
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
const CLAIM_KEYS = new Set([
  "schemaVersion",
  "productId",
  "licenceId",
  "customerRef",
  "edition",
  "issuedAtMs",
  "expiresAtMs",
  "hostBinding",
  "maxClientSeats",
  "features"
]);

function canonicalize(value, depth = 0) {
  if (depth > 16) throw new Error("Licence claims are nested too deeply.");
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Licence claims contain an invalid number.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_FEATURES) throw new Error("Licence claim array is too large.");
    // A sparse/custom-property array is not JSON data. Reject it instead of
    // silently canonicalizing holes as empty slots and creating ambiguity.
    if (Object.keys(value).length !== value.length ||
        Array.from({ length: value.length }, (_, index) => Object.hasOwn(value, index)).some(present => !present)) {
      throw new Error("Licence claim arrays must be dense JSON arrays.");
    }
    return "[" + value.map(item => canonicalize(item, depth + 1)).join(",") + "]";
  }
  if (!value || typeof value !== "object" ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new Error("Licence claims must contain only plain JSON data.");
  }
  const keys = Object.keys(value).sort();
  if (keys.some(key => key === "__proto__" || key === "prototype" || key === "constructor")) {
    throw new Error("Licence claims contain a reserved property.");
  }
  return "{" + keys.map(key =>
    JSON.stringify(key) + ":" + canonicalize(value[key], depth + 1)
  ).join(",") + "}";
}

function rejectDuplicateJsonKeys(source) {
  let cursor = 0;

  function skipWhitespace() {
    while (/\s/.test(source[cursor] || "")) cursor += 1;
  }

  function parseString() {
    const start = cursor;
    cursor += 1;
    while (cursor < source.length) {
      const char = source[cursor];
      if (char === "\\") {
        cursor += 2;
      } else if (char === '"') {
        cursor += 1;
        return JSON.parse(source.slice(start, cursor));
      } else {
        cursor += 1;
      }
    }
    throw new Error("Licence JSON contains an unterminated string.");
  }

  function parseValue(depth) {
    if (depth > 24) throw new Error("Licence JSON is nested too deeply.");
    skipWhitespace();
    const char = source[cursor];

    if (char === "{") {
      cursor += 1;
      skipWhitespace();
      const keys = new Set();
      if (source[cursor] === "}") {
        cursor += 1;
        return;
      }
      while (cursor < source.length) {
        skipWhitespace();
        const key = parseString();
        if (keys.has(key)) throw new Error("Licence JSON contains duplicate object keys.");
        keys.add(key);
        skipWhitespace();
        cursor += 1;
        parseValue(depth + 1);
        skipWhitespace();
        if (source[cursor] === "}") {
          cursor += 1;
          return;
        }
        cursor += 1;
      }
      return;
    }

    if (char === "[") {
      cursor += 1;
      skipWhitespace();
      if (source[cursor] === "]") {
        cursor += 1;
        return;
      }
      while (cursor < source.length) {
        parseValue(depth + 1);
        skipWhitespace();
        if (source[cursor] === "]") {
          cursor += 1;
          return;
        }
        cursor += 1;
      }
      return;
    }

    if (char === '"') {
      parseString();
      return;
    }

    while (cursor < source.length && !/[\s,\]}]/.test(source[cursor])) cursor += 1;
  }

  parseValue(0);
}

function validateClaims(claims, { now, expectedHostBinding }) {
  if (!claims || typeof claims !== "object" || Array.isArray(claims) ||
      (Object.getPrototypeOf(claims) !== Object.prototype && Object.getPrototypeOf(claims) !== null)) {
    throw new Error("Licence payload must be a JSON object.");
  }
  for (const key of Object.keys(claims)) {
    if (!CLAIM_KEYS.has(key)) throw new Error("Licence contains an unsupported claim.");
  }
  for (const key of CLAIM_KEYS) {
    if (!Object.hasOwn(claims, key)) throw new Error("Licence is missing a required claim.");
  }
  if (claims.schemaVersion !== LICENCE_SCHEMA_VERSION || claims.productId !== PRODUCT_ID) {
    throw new Error("Licence is for an unsupported product or schema.");
  }
  if (typeof claims.licenceId !== "string" || !/^[A-Za-z0-9._-]{8,100}$/.test(claims.licenceId)) {
    throw new Error("Licence identifier is invalid.");
  }
  if (typeof claims.customerRef !== "string" || claims.customerRef.length < 1 ||
      claims.customerRef.length > 120 || /[\u0000-\u001f\u007f]/.test(claims.customerRef)) {
    throw new Error("Licence customer reference is invalid.");
  }
  if (typeof claims.edition !== "string" || !/^[A-Za-z0-9._-]{1,40}$/.test(claims.edition)) {
    throw new Error("Licence edition is invalid.");
  }
  if (!Number.isSafeInteger(claims.issuedAtMs) || claims.issuedAtMs < 0 ||
      claims.issuedAtMs > now + MAX_CLOCK_SKEW_MS) {
    throw new Error("Licence issue date is invalid.");
  }
  if (claims.expiresAtMs !== null &&
      (!Number.isSafeInteger(claims.expiresAtMs) || claims.expiresAtMs <= claims.issuedAtMs)) {
    throw new Error("Licence expiry date is invalid.");
  }
  if (claims.expiresAtMs !== null && now >= claims.expiresAtMs) {
    throw new Error("Licence has expired.");
  }
  if (claims.hostBinding !== null &&
      (typeof claims.hostBinding !== "string" ||
       !/^[A-Za-z0-9._:-]{16,160}$/.test(claims.hostBinding))) {
    throw new Error("Licence host binding is invalid.");
  }
  if (claims.hostBinding !== null &&
      (typeof expectedHostBinding !== "string" || claims.hostBinding !== expectedHostBinding)) {
    throw new Error("Licence is activated for a different host.");
  }
  if (!Number.isInteger(claims.maxClientSeats) ||
      claims.maxClientSeats < 1 || claims.maxClientSeats > MAX_CLIENT_SEATS) {
    throw new Error("Licence client-seat limit is invalid.");
  }
  if (!Array.isArray(claims.features) || claims.features.length > MAX_FEATURES ||
      claims.features.some(feature => typeof feature !== "string" ||
        !/^[A-Za-z0-9._-]{1,60}$/.test(feature)) ||
      new Set(claims.features).size !== claims.features.length) {
    throw new Error("Licence feature entitlements are invalid.");
  }
  return claims;
}

function createLicenceVerifier({ publicKeyPem, now = () => Date.now() } = {}) {
  if (typeof publicKeyPem !== "string" || !publicKeyPem.trim()) {
    throw new TypeError("A trusted licence verification public key is required.");
  }
  if (typeof now !== "function") throw new TypeError("A clock function is required.");
  if (!/^-----BEGIN PUBLIC KEY-----\s/.test(publicKeyPem)) {
    throw new TypeError("The licence verifier must be configured with a public key, not a private key.");
  }
  const publicKey = crypto.createPublicKey(publicKeyPem);
  if (publicKey.asymmetricKeyType !== "ed25519") {
    throw new TypeError("The licence verification key must be Ed25519.");
  }

  function verify(serializedEnvelope, { expectedHostBinding } = {}) {
    if (typeof serializedEnvelope !== "string" ||
        Buffer.byteLength(serializedEnvelope, "utf8") < 2 ||
        Buffer.byteLength(serializedEnvelope, "utf8") > MAX_LICENCE_BYTES) {
      throw new Error("Licence file is missing or exceeds the size limit.");
    }
    let envelope;
    try {
      rejectDuplicateJsonKeys(serializedEnvelope);
      envelope = JSON.parse(serializedEnvelope);
    } catch (error) {
      if (error.message.includes("duplicate object keys") || error.message.includes("nested too deeply")) throw error;
      throw new Error("Licence file is not valid JSON.");
    }
    if (!envelope || typeof envelope !== "object" || Array.isArray(envelope) ||
        Object.keys(envelope).length !== 2 ||
        !Object.hasOwn(envelope, "payload") || !Object.hasOwn(envelope, "signature") ||
        typeof envelope.signature !== "string" ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(envelope.signature)) {
      throw new Error("Licence envelope has an unsupported format.");
    }

    const signature = Buffer.from(envelope.signature, "base64");
    if (!signature.length || signature.toString("base64") !== envelope.signature || signature.length !== 64) {
      throw new Error("Licence signature encoding is invalid.");
    }

    const signedBytes = Buffer.from(canonicalize(envelope.payload), "utf8");
    if (!crypto.verify(null, signedBytes, publicKey, signature)) {
      throw new Error("Licence signature verification failed.");
    }

    const currentTime = now();
    if (!Number.isSafeInteger(currentTime) || currentTime < 0) {
      throw new Error("Licence verification clock is invalid.");
    }
    const claims = validateClaims(envelope.payload, {
      now: currentTime,
      expectedHostBinding
    });
    return Object.freeze({
      valid: true,
      licenceId: claims.licenceId,
      customerRef: claims.customerRef,
      edition: claims.edition,
      issuedAtMs: claims.issuedAtMs,
      expiresAtMs: claims.expiresAtMs,
      hostBound: claims.hostBinding !== null,
      maxClientSeats: claims.maxClientSeats,
      features: Object.freeze([...claims.features])
    });
  }

  return Object.freeze({ verify });
}

module.exports = {
  createLicenceVerifier,
  canonicalize,
  rejectDuplicateJsonKeys,
  PRODUCT_ID,
  LICENCE_SCHEMA_VERSION,
  MAX_LICENCE_BYTES,
  MAX_CLIENT_SEATS
};
