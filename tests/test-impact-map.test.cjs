const test = require("node:test");
const assert = require("node:assert/strict");
const { selectTests } = require("../scripts/test-impact-map.cjs");

test("database, security, backup, IPC and startup changes select the full suite", () => {
  for (const file of [
    "electron/database/migrations/033_example.sql",
    "electron/security/auth.cjs",
    "electron/backup/restore.cjs",
    "electron/ipc/inventory.cjs",
    "electron/inventory/service.cjs",
    "electron/commerce/service.cjs",
    "electron/import/external-import.cjs",
    "electron/host/server.cjs",
    "electron/main.cjs",
    "package-lock.json"
  ]) {
    assert.equal(selectTests([file]).mode, "full", file);
  }
});

test("inventory changes select inventory and directly affected catalog and ledger tests", () => {
  const result = selectTests(["electron/inventory/service.cjs"]);
  assert.equal(result.mode, "focused");
  assert.ok(result.tests.includes("tests/security-inventory.test.cjs"));
  assert.ok(result.tests.includes("tests/catalog-categories.test.cjs"));
  assert.ok(result.tests.includes("tests/supplier-ledger.test.cjs"));
});

test("renderer changes select focused checks and the browser workflow", () => {
  const result = selectTests(["renderer/app-ui.js"]);
  assert.equal(result.mode, "focused");
  assert.ok(result.tests.includes("tests/pairing-ui.test.cjs"));
  assert.ok(result.workflows.includes(".github/workflows/ui-check.yml"));
});

test("unknown and empty change sets fail safe to the full suite", () => {
  assert.equal(selectTests(["docs/unknown-file.md"]).mode, "full");
  assert.equal(selectTests([]).mode, "full");
});
