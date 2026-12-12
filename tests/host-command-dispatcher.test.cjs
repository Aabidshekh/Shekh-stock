const test = require("node:test");
const assert = require("node:assert/strict");
const { createCommandDispatcher, createElectronCommandAdapter } = require("../electron/host/command-dispatcher.cjs");

test("host dispatcher routes registered commands independently of transport", async () => {
  const dispatcher = createCommandDispatcher();
  const calls = [];
  dispatcher.register("sale:create", async (context, input) => {
    calls.push({ context, input });
    return { success:true, saleId:"sale-1" };
  });

  const input = { token:"session", sale:{ locationId:"shop-1", items:[] } };
  const result = await dispatcher.dispatch("sale:create", null, input);

  assert.deepEqual(result, { success:true, saleId:"sale-1" });
  assert.deepEqual(calls, [{ context:null, input }]);
  assert.equal(dispatcher.has("sale:create"), true);
  assert.deepEqual(dispatcher.listCommands(), ["sale:create"]);
});

test("host dispatcher rejects unknown, duplicate and malformed commands", async () => {
  const dispatcher = createCommandDispatcher();
  dispatcher.register("inventory:overview", () => ({ ready:true }));

  assert.throws(() => dispatcher.register("inventory:overview", () => null), /already registered/);
  assert.throws(() => dispatcher.register("../database", () => null), /Invalid host command/);
  await assert.rejects(dispatcher.dispatch("database:raw-query"), /Unknown host command/);
});

test("Electron adapter enforces trusted frame before using the shared dispatcher", async () => {
  const dispatcher = createCommandDispatcher();
  const registered = new Map();
  const ipcMain = { handle:(channel, handler) => {
    assert.equal(registered.has(channel), false);
    registered.set(channel, handler);
  }};
  const trusted = { trusted:true };
  const adapter = createElectronCommandAdapter({
    ipcMain,
    isTrustedAppFrame:event => event === trusted,
    dispatcher
  });
  adapter.handle("inventory:overview", (event, input) => ({ trusted:event === trusted, locationId:input.locationId }));

  assert.deepEqual(await registered.get("inventory:overview")(trusted, { locationId:"shop-1" }), {
    trusted:true, locationId:"shop-1"
  });
  await assert.rejects(registered.get("inventory:overview")({ trusted:false }, { locationId:"shop-2" }), /Untrusted application frame/);
  assert.deepEqual(await dispatcher.dispatch("inventory:overview", null, { locationId:"shop-3" }), {
    trusted:false, locationId:"shop-3"
  });
});
