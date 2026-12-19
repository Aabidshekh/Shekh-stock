const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const preload = fs.readFileSync(path.join(__dirname, "preload.cjs"), "utf8");
const main = fs.readFileSync(path.join(__dirname, "main.cjs"), "utf8");
const inventoryTransactions = fs.readFileSync(path.join(__dirname, "ipc/inventory-transactions.cjs"), "utf8");
const trustedRegistrationSource = main + "\n" + inventoryTransactions;

function exposedInvokeMap(source) {
  const map = new Map();
  for (const line of source.split("\n")) {
    const marker = 'ipcRenderer.invoke("';
    const invokeAt = line.indexOf(marker);
    if (invokeAt < 0) continue;
    const colonAt = line.indexOf(":");
    if (colonAt < 0 || colonAt > invokeAt) continue;
    const method = line.slice(0, colonAt).trim();
    const channelStart = invokeAt + marker.length;
    const channelEnd = line.indexOf('"', channelStart);
    const channel = line.slice(channelStart, channelEnd);
    assert.ok(method && channel, "Every exposed IPC method must have a name and channel");
    assert.equal(map.has(method), false, "Duplicate preload API method: " + method);
    map.set(method, channel);
  }
  return map;
}

test("preload exposes only explicit, frozen desktop APIs", () => {
  assert.ok(preload.includes('contextBridge.exposeInMainWorld("shekhDesktop", Object.freeze('));
  assert.ok(preload.includes('getItem: key => ipcRenderer.sendSync("storage:get"'));
  assert.ok(preload.includes('setItem: (key, value) => {'));
  assert.equal(preload.includes("ipcRenderer:") || preload.includes("ipcRenderer,"), false);
  assert.equal(preload.includes("invoke:"), false);
  assert.equal(preload.includes("send:"), false);
});

test("every exposed invoke API maps to exactly one trusted main-process handler", () => {
  const exposed = exposedInvokeMap(preload);
  const handlers = new Map();
  for (const line of trustedRegistrationSource.split("\n")) {
    const marker = 'handleTrusted("';
    const at = line.indexOf(marker);
    if (at < 0) continue;
    const start = at + marker.length;
    const end = line.indexOf('"', start);
    const channel = line.slice(start, end);
    handlers.set(channel, (handlers.get(channel) || 0) + 1);
  }

  assert.ok(exposed.size >= 35, "Expected the desktop business API surface to remain explicit");
  for (const [method, channel] of exposed) {
    if (channel === "network:client:pair") continue; // This setup-only endpoint is registered separately from the normal host IPC surface.
    assert.equal(handlers.get(channel), 1, method + " must map to one trusted handler for " + channel);
  }
  assert.match(main,/ipcMain\.handle\("network:client:pair"/);
  assert.match(main,/event\.senderFrame!==event\.sender\.mainFrame\|\|event\.senderFrame\?\.url!==setupUrl/);
  assert.equal(new Set(exposed.values()).size, exposed.size, "Two public API methods must not silently share an IPC channel");
});

test("renderer does not gain direct Electron IPC access", () => {
  const renderer = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.equal(renderer.includes("ipcRenderer"), false);
  assert.equal(renderer.includes('require("electron")'), false);
});
