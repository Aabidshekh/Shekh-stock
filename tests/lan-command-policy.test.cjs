const test = require("node:test");
const assert = require("node:assert/strict");
const {
  LAN_CLIENT_COMMANDS,
  isLanClientCommandAllowed,
  assertLanClientCommandAllowed
} = require("../electron/host/lan-command-policy.cjs");

test("shop-client LAN policy allows only explicitly reviewed business commands", () => {
  for (const command of LAN_CLIENT_COMMANDS) {
    assert.equal(isLanClientCommandAllowed(command), true, command);
    assert.equal(assertLanClientCommandAllowed(command), command);
  }
});

test("shop-client LAN policy denies host administration and local file operations", () => {
  const denied = [
    "auth:setup-owner",
    "auth:create-staff",
    "auth:list-users",
    "auth:deactivate-staff",
    "auth:reset-staff-password",
    "auth:assign-staff-shop",
    "devices:pairing:create",
    "devices:pairing:list",
    "devices:pairing:revoke",
    "database:backup",
    "database:restore",
    "database:configure-backups",
    "import:preview-external",
    "import:validate-json",
    "import:commit-json",
    "migration:commit-catalog",
    "migration:commit-stock",
    "migration:commit-transactions",
    "app:status",
    "database:raw-query",
    "../database"
  ];

  for (const command of denied) {
    assert.equal(isLanClientCommandAllowed(command), false, command);
    assert.throws(
      () => assertLanClientCommandAllowed(command),
      /not available to shop clients/,
      command
    );
  }
});

test("shop-client LAN policy fails closed for non-string, empty and unknown commands", () => {
  for (const command of [undefined, null, "", 12, {}, "sale:delete", "transfer:approve"]) {
    assert.equal(isLanClientCommandAllowed(command), false);
    assert.throws(() => assertLanClientCommandAllowed(command), /not available to shop clients/);
  }
});
