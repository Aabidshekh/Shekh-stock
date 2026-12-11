// Keep the inventory transaction IPC payload contract in one place so it can be
// exercised against the real SQLite services without starting the Electron UI.
function registerInventoryTransactionHandlers({ handleTrusted, inventory, commerce }) {
  if (typeof handleTrusted !== "function") throw new TypeError("A trusted IPC registrar is required.");
  if (!inventory || typeof inventory.createStockOut !== "function") throw new TypeError("Inventory service is required.");
  if (!commerce || typeof commerce.createReturn !== "function") throw new TypeError("Commerce service is required.");

  handleTrusted("stock-out:create", (_event, input = {}) =>
    inventory.createStockOut(input.token, input.stockOut)
  );
  handleTrusted("return:create", (_event, input = {}) =>
    commerce.createReturn(input.token, input.return)
  );
}

module.exports = { registerInventoryTransactionHandlers };
