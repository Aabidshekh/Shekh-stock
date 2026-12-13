// Explicit shop-client LAN command policy. This module does not start a server;
// it is a fail-closed policy primitive for the future authenticated LAN adapter.
const LAN_CLIENT_COMMANDS = new Set([
  "auth:login",
  "auth:logout",
  "auth:change-password",
  "locations:list",
  "products:list",
  "product:create",
  "product:update",
  "product:deactivate",
  "catalog-categories:list",
  "devices:available",
  "inventory:batches",
  "inventory:batch-by-barcode",
  "inventory:overview",
  "inventory:batch-overview",
  "inventory:adjust",
  "stock-adjustment:create",
  "stock-out:create",
  "transfer:details",
  "transfer:create",
  "transfer:receive",
  "purchase:create",
  "sale:create",
  "return:create",
  "damage:create",
  "replacement:create",
  "sales:history",
  "sales:details",
  "purchase:history",
  "purchase:details",
  "suppliers:list",
  "suppliers:ledger",
  "suppliers:account-summary",
  "operations:history",
  "dashboard:summary",
  "notifications:list",
  "notifications:read",
  "notifications:read-all"
]);

function isLanClientCommandAllowed(command) {
  return typeof command === "string" && LAN_CLIENT_COMMANDS.has(command);
}

function assertLanClientCommandAllowed(command) {
  if (!isLanClientCommandAllowed(command)) {
    throw new Error("Command is not available to shop clients.");
  }
  return command;
}

module.exports = {
  LAN_CLIENT_COMMANDS,
  isLanClientCommandAllowed,
  assertLanClientCommandAllowed
};
