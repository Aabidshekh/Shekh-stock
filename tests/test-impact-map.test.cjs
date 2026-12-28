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

test("isolated notification changes select only the focused notification regression", () => {
  const result = selectTests(["electron/notifications/service.cjs"]);
  assert.equal(result.mode, "focused");
  assert.deepEqual(result.tests, ["tests/notifications.test.cjs"]);
});

test("renderer changes select focused checks and the browser workflow", () => {
  const result = selectTests(["renderer/app-ui.js"]);
  assert.equal(result.mode, "focused");
  assert.ok(result.tests.includes("tests/pairing-ui.test.cjs"));
  assert.ok(result.tests.includes("tests/purchase-multiline-ui.test.cjs"));
  assert.ok(result.tests.includes("tests/add-product-preview.test.cjs"));
  assert.ok(result.workflows.includes(".github/workflows/ui-check.yml"));
});

test("unknown and empty change sets fail safe to the full suite", () => {
  assert.equal(selectTests(["docs/unknown-file.md"]).mode, "full");
  assert.equal(selectTests([]).mode, "full");
});
