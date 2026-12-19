const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const {
  PRODUCT_ID,
  LICENCE_SCHEMA_VERSION
} = require("./licence-verifier.cjs");
const { ACTIVATION_REQUEST_VERSION } = require("./licence-activation-store.cjs");

const MAX_REQUEST_BYTES = 8 * 1024;

function validateActivationRequest(request) {
  const expectedKeys = [
    "createdAtMs",
    "hostBinding",
    "licenceSchemaVersion",
    "productId",
    "requestId",
    "requestVersion"
  ];
  if (!request || typeof request !== "object" || Array.isArray(request) ||
      Object.keys(request).sort().join("|") !== expectedKeys.join("|")) {
    throw new Error("Activation request has an unsupported format.");
  }
  if (request.requestVersion !== ACTIVATION_REQUEST_VERSION ||
      request.productId !== PRODUCT_ID ||
      request.licenceSchemaVersion !== LICENCE_SCHEMA_VERSION ||
      typeof request.requestId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request.requestId) ||
      !Number.isSafeInteger(request.createdAtMs) || request.createdAtMs < 0 ||
      typeof request.hostBinding !== "string" ||
      !/^ss1:[a-f0-9]{64}$/.test(request.hostBinding)) {
    throw new Error("Activation request contains invalid fields.");
  }
  const serialized = JSON.stringify(request, null, 2) + "\n";
  if (Buffer.byteLength(serialized, "utf8") > MAX_REQUEST_BYTES) {
    throw new Error("Activation request exceeds its size limit.");
  }
  return serialized;
}

async function assertAbsentRegularTarget(filePath, fileSystem) {
  const directory = path.dirname(filePath);
  const directoryStat = await fileSystem.lstat(directory);
  if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink()) {
    throw new Error("Choose a normal local folder for the activation request.");
  }
  try {
    const targetStat = await fileSystem.lstat(filePath);
    if (targetStat.isSymbolicLink() || !targetStat.isFile()) {
      throw new Error("The selected activation request destination is not a regular file.");
    }
    throw new Error("A file already exists at this location. Choose a new filename to avoid overwriting existing data.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function writeRequestAtomically(filePath, serialized, fileSystem) {
  await assertAbsentRegularTarget(filePath, fileSystem);
  const temporaryPath = filePath + "." + crypto.randomUUID() + ".tmp";
  let handle;
  let linked = false;
  try {
    handle = await fileSystem.open(temporaryPath, "wx", 0o600);
    await handle.writeFile(serialized, "utf8");
    await handle.sync();
    await handle.close();
    handle = null;
    // link() creates the final name atomically and refuses to overwrite a file
    // that appeared after the initial destination check.
    await fileSystem.link(temporaryPath, filePath);
    linked = true;
    const persisted = await fileSystem.readFile(filePath, "utf8");
    const stat = await fileSystem.lstat(filePath);
    if (!stat.isFile() || stat.isSymbolicLink() ||
        stat.size > MAX_REQUEST_BYTES || persisted !== serialized) {
      throw new Error("Saved activation request failed read-back verification.");
    }
    return;
  } catch (error) {
    if (linked) {
      try {
        const current = await fileSystem.readFile(filePath, "utf8");
        if (current === serialized) await fileSystem.unlink(filePath);
      } catch {}
    }
    throw new Error("Activation request could not be saved safely: " + error.message);
  } finally {
    if (handle) { try { await handle.close(); } catch {} }
    try { await fileSystem.unlink(temporaryPath); } catch {}
  }
}

function createActivationRequestExportService({
  auth,
  requestStore,
  dialog,
  documentsPath,
  fileSystem = fs,
  now = () => Date.now()
} = {}) {
  if (!auth || typeof auth.requireOwner !== "function") {
    throw new TypeError("Owner authorization is required for activation request export.");
  }
  if (!requestStore || typeof requestStore.createActivationRequest !== "function") {
    throw new TypeError("A host-local activation request store is required.");
  }
  if (!dialog || typeof dialog.showSaveDialog !== "function") {
    throw new TypeError("A native Save dialog is required for activation request export.");
  }
  if (typeof documentsPath !== "string" || !path.isAbsolute(documentsPath)) {
    throw new TypeError("An absolute Documents folder path is required.");
  }
  if (typeof now !== "function") throw new TypeError("A clock function is required.");

  async function exportRequest(token) {
    auth.requireOwner(token);
    const timestamp = now();
    if (!Number.isSafeInteger(timestamp) || timestamp < 0) {
      throw new Error("System clock is invalid. Activation request was not exported.");
    }
    const date = new Date(timestamp);
    if (!Number.isFinite(date.getTime())) {
      throw new Error("System clock is outside the supported date range. Activation request was not exported.");
    }
    const stamp = date.toISOString().replace(/[:.]/g, "-");
    const result = await dialog.showSaveDialog({
      title: "Save Shekh Stock activation request",
      defaultPath: path.join(documentsPath, "Shekh-Stock-Activation-Request-" + stamp + ".json"),
      buttonLabel: "Save Request",
      filters: [{ name: "Shekh Stock activation request", extensions: ["json"] }]
    });
    if (result?.canceled || !result?.filePath) return Object.freeze({ canceled: true });
    if (typeof result.filePath !== "string" || !path.isAbsolute(result.filePath) ||
        path.extname(result.filePath).toLowerCase() !== ".json") {
      throw new Error("Choose an absolute destination ending in .json.");
    }

    const destinationPath = path.resolve(result.filePath);
    // Check the destination before creating a host identity. The write helper
    // repeats this check and uses exclusive link creation to close the race.
    await assertAbsentRegularTarget(destinationPath, fileSystem);
    const request = await requestStore.createActivationRequest();
    const serialized = validateActivationRequest(request);
    await writeRequestAtomically(destinationPath, serialized, fileSystem);
    // Never return request contents or the opaque host binding through IPC.
    return Object.freeze({ canceled: false, filePath: destinationPath });
  }

  return Object.freeze({ exportRequest });
}

module.exports = {
  createActivationRequestExportService,
  validateActivationRequest,
  MAX_REQUEST_BYTES
};
