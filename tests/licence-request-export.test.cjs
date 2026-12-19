const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  createActivationRequestExportService,
  validateActivationRequest,
  MAX_REQUEST_BYTES
} = require("../electron/security/licence-request-export.cjs");

function validRequest(overrides = {}) {
  return {
    requestVersion: 1,
    productId: "shekh-stock",
    licenceSchemaVersion: 1,
    requestId: "123e4567-e89b-42d3-a456-426614174000",
    createdAtMs: Date.UTC(2026, 11, 19),
    hostBinding: "ss1:" + "a".repeat(64),
    ...overrides
  };
}

async function fixture(options = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-licence-export-"));
  const outputDirectory = path.join(directory, "output");
  await fs.mkdir(outputDirectory);
  let requestCalls = 0;
  let dialogCalls = 0;
  const auth = {
    requireOwner(token) {
      if (token !== "owner-token") throw new Error("Owner permission is required.");
      return { role: "owner" };
    }
  };
  const requestStore = {
    async createActivationRequest() {
      requestCalls += 1;
      if (options.requestError) throw options.requestError;
      return options.request || validRequest();
    }
  };
  const dialog = {
    async showSaveDialog(input) {
      dialogCalls += 1;
      options.onDialog?.(input);
      return options.dialogResult || {
        canceled: false,
        filePath: path.join(outputDirectory, "activation-request.json")
      };
    }
  };
  const service = createActivationRequestExportService({
    auth,
    requestStore,
    dialog,
    documentsPath: outputDirectory,
    now: () => Date.UTC(2026, 11, 19, 12)
  });
  return {
    directory, outputDirectory, service,
    get requestCalls() { return requestCalls; },
    get dialogCalls() { return dialogCalls; },
    cleanup: () => fs.rm(directory, { recursive: true, force: true })
  };
}

test("activation request export requires Owner authorization before opening Save dialog", async () => {
  const f = await fixture();
  try {
    await assert.rejects(f.service.exportRequest("staff-token"), /Owner permission/);
    assert.equal(f.dialogCalls, 0);
    assert.equal(f.requestCalls, 0);
  } finally {
    await f.cleanup();
  }
});

test("cancelled Save dialog does not create installation identity or request", async () => {
  const f = await fixture({ dialogResult: { canceled: true, filePath: undefined } });
  try {
    assert.deepEqual(await f.service.exportRequest("owner-token"), { canceled: true });
    assert.equal(f.requestCalls, 0);
  } finally {
    await f.cleanup();
  }
});

test("successful export writes bounded JSON atomically and returns no host binding", async () => {
  const f = await fixture();
  try {
    let dialogOptions;
    const service = createActivationRequestExportService({
      auth: { requireOwner: token => {
        assert.equal(token, "owner-token");
        return { role: "owner" };
      } },
      requestStore: { createActivationRequest: async () => validRequest() },
      dialog: { showSaveDialog: async options => {
        dialogOptions = options;
        return { canceled: false, filePath: path.join(f.outputDirectory, "activation-request.json") };
      } },
      documentsPath: f.outputDirectory,
      now: () => Date.UTC(2026, 11, 19, 12)
    });
    const result = await service.exportRequest("owner-token");
    assert.equal(dialogOptions.filters[0].extensions[0], "json");
    assert.equal(path.isAbsolute(dialogOptions.defaultPath), true);
    assert.deepEqual(result, {
      canceled: false,
      filePath: path.join(f.outputDirectory, "activation-request.json")
    });
    assert.equal(Object.hasOwn(result, "hostBinding"), false);
    const saved = JSON.parse(await fs.readFile(result.filePath, "utf8"));
    assert.deepEqual(saved, validRequest());
    assert.equal((await fs.stat(result.filePath)).size <= MAX_REQUEST_BYTES, true);
    assert.equal((await fs.readdir(f.outputDirectory)).length, 1);
  } finally {
    await f.cleanup();
  }
});

test("existing destination is never overwritten", async () => {
  const f = await fixture();
  const destination = path.join(f.outputDirectory, "activation-request.json");
  try {
    await fs.writeFile(destination, "keep existing file");
    await assert.rejects(f.service.exportRequest("owner-token"), /Choose a new filename/);
    assert.equal(await fs.readFile(destination, "utf8"), "keep existing file");
    assert.equal(f.requestCalls, 0, "existing destinations must not create a new host identity");
  } finally {
    await f.cleanup();
  }
});

test("invalid request fields and unexpected extra data are rejected before writing", async () => {
  const f = await fixture({ request: validRequest({ customerName: "Must not be exported" }) });
  try {
    await assert.rejects(f.service.exportRequest("owner-token"), /unsupported format/);
    assert.equal(await fs.readdir(f.outputDirectory).then(items => items.length), 0);
  } finally {
    await f.cleanup();
  }
});

test("non-JSON destination is rejected", async () => {
  const f = await fixture();
  try {
    const service = createActivationRequestExportService({
      auth: { requireOwner: () => ({ role: "owner" }) },
      requestStore: { createActivationRequest: async () => validRequest() },
      dialog: { showSaveDialog: async () => ({
        canceled: false,
        filePath: path.join(f.outputDirectory, "activation-request.txt")
      }) },
      documentsPath: f.outputDirectory,
      now: () => Date.UTC(2026, 11, 19, 12)
    });
    await assert.rejects(service.exportRequest("owner-token"), /ending in .json/);
  } finally {
    await f.cleanup();
  }
});

test("out-of-range system clock is rejected before opening Save dialog", async () => {
  const f = await fixture();
  try {
    const service = createActivationRequestExportService({
      auth: { requireOwner: () => ({ role: "owner" }) },
      requestStore: { createActivationRequest: async () => validRequest() },
      dialog: { showSaveDialog: async () => {
        throw new Error("Save dialog must not open for an invalid clock.");
      } },
      documentsPath: f.outputDirectory,
      now: () => Number.MAX_SAFE_INTEGER
    });
    await assert.rejects(service.exportRequest("owner-token"), /outside the supported date range/);
    assert.equal(await fs.readdir(f.outputDirectory).then(items => items.length), 0);
  } finally {
    await f.cleanup();
  }
});

test("request validation rejects malformed host binding and unexpected oversized fields", () => {
  assert.throws(() => validateActivationRequest(validRequest({ hostBinding: "secret" })), /invalid fields/);
  const huge = validRequest({ hostBinding: "ss1:" + "a".repeat(64) });
  huge.requestId = "x".repeat(MAX_REQUEST_BYTES + 1);
  assert.throws(() => validateActivationRequest(huge), /invalid fields/);
});
