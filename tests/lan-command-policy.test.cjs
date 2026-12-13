const test = require("node:test");
const assert = require("node:assert/strict");
const {
  LAN_CLIENT_COMMANDS,
  PROTOCOL_VERSION,
  validateLanRequestEnvelope,
  createLanCommandAdapter,
  isLanClientCommandAllowed,
  assertLanClientCommandAllowed
} = require("../electron/host/lan-command-policy.cjs");
const { createCommandDispatcher } = require("../electron/host/command-dispatcher.cjs");

test("shop-client LAN policy allows only explicitly reviewed business commands", () => {
  for (const command of LAN_CLIENT_COMMANDS) {
    assert.equal(isLanClientCommandAllowed(command), true, command);
    assert.equal(assertLanClientCommandAllowed(command), command);
  }
});

test("shop-client LAN policy denies host administration and local file operations", () => {
  const denied = [
    "auth:setup-owner", "auth:create-staff", "auth:list-users",
    "auth:deactivate-staff", "auth:reset-staff-password", "auth:assign-staff-shop",
    "devices:pairing:create", "devices:pairing:list", "devices:pairing:revoke",
    "database:backup", "database:restore", "database:configure-backups",
    "import:preview-external", "import:validate-json", "import:commit-json",
    "migration:commit-catalog", "migration:commit-stock", "migration:commit-transactions",
    "app:status", "database:raw-query", "../database", "transfer:approve"
  ];
  for (const command of denied) {
    assert.equal(isLanClientCommandAllowed(command), false, command);
    assert.throws(() => assertLanClientCommandAllowed(command), /not available to shop clients/, command);
  }
});

test("shop-client LAN policy fails closed for non-string, empty and unknown commands", () => {
  for (const command of [undefined, null, "", 12, {}, "sale:delete"]) {
    assert.equal(isLanClientCommandAllowed(command), false);
    assert.throws(() => assertLanClientCommandAllowed(command), /not available to shop clients/);
  }
});

test("LAN envelope validates protocol, request id, command and object payload", () => {
  const request = { version:PROTOCOL_VERSION, requestId:"12345678-1234-1234", command:"sale:create", input:{ token:"s", sale:{} } };
  assert.equal(validateLanRequestEnvelope(request), request);
  for (const bad of [
    null,
    [],
    { ...request, version:2 },
    { ...request, requestId:"x" },
    { ...request, command:"database:backup" },
    { ...request, input:"not-an-object" },
    { ...request, locationId:"attacker-shop" }
  ]) assert.throws(() => validateLanRequestEnvelope(bad));
});

test("LAN adapter enforces allowlist even when a forbidden command exists in dispatcher", async () => {
  const dispatcher = createCommandDispatcher();
  dispatcher.register("sale:create", (context, input) => ({ context, input }));
  dispatcher.register("database:backup", () => ({ leaked:true }));
  const adapter = createLanCommandAdapter({ dispatcher });
  const context = Object.freeze({ deviceId:"paired-1", locationId:"shop-1" });
  const request = { version:1, requestId:"12345678-1234-1234", command:"sale:create", input:{ sale:{ items:[] } } };
  assert.deepEqual(await adapter.dispatch(request, context), { context, input:request.input });
  await assert.rejects(adapter.dispatch(request, null), /Authenticated paired-device context/);
  await assert.rejects(adapter.dispatch(request, { deviceId:"paired-1", locationId:"" }), /Authenticated paired-device context/);
  await assert.rejects(adapter.dispatch({ ...request, command:"database:backup" }, context), /not available to shop clients/);
});

test("LAN adapter rejects unregistered allowlisted commands and oversized requests", async () => {
  const dispatcher = createCommandDispatcher();
  const adapter = createLanCommandAdapter({ dispatcher });
  const base = { version:1, requestId:"12345678-1234-1234", command:"sale:create", input:{} };
  await assert.rejects(adapter.dispatch(base, { deviceId:"paired-1", locationId:"shop-1" }), /Unknown host command/);
  await assert.rejects(adapter.dispatch({ ...base, input:{ blob:"x".repeat(300 * 1024) } }, { deviceId:"paired-1", locationId:"shop-1" }), /size limit/);
});

test("every LAN allowlisted command has a corresponding desktop service handler", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");
  const inventory = fs.readFileSync(path.join(__dirname, "..", "electron", "ipc", "inventory-transactions.cjs"), "utf8");
  const registered = new Set([
    ...[...main.matchAll(/handleTrusted\("([^"]+)"/g)].map(match => match[1]),
    ...[...inventory.matchAll(/handleTrusted\("([^"]+)"/g)].map(match => match[1])
  ]);
  for (const command of LAN_CLIENT_COMMANDS) {
    assert.equal(registered.has(command), true, "Missing desktop handler for " + command);
  }
});
