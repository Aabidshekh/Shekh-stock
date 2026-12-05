const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const preload = fs.readFileSync(path.join(__dirname, "preload.cjs"), "utf8");
const main = fs.readFileSync(path.join(__dirname, "main.cjs"), "utf8");

function exposedInvokeMap(source) {
  const map = new Map();
  const pattern = /^\s{2}(\w+):\s*(?:\([^\n]*?\)|[A-Za-z_$][\w$]*)\s*=>\s*ipcRenderer\.invoke\("([^"]+)"\)/gm;
  for (const match of source.matchAll(pattern)) {
    assert.equal(map.has(match[1]), false, "Duplicate preload API method: " + match[1]);
    map.set(match[1], match[2]);
  }
  return map;
}

test("preload exposes only explicit, frozen desktop APIs", () => {
  assert.match(preload, /contextBridge\.exposeInMainWorld\("shekhDesktop", Object\.freeze\(/);
  assert.doesNotMatch(preload, /^\s*ipcRenderer\s*[:,]/m);
  assert.doesNotMatch(preload, /send\s*:\s*|invoke\s*:\s*|sendSync\s*:\s*/);
  assert.match(preload, /getItem:\s*key\s*=>\s*ipcRenderer\.sendSync\("storage:get"/);
  assert.match(preload, /setItem:\s*\(key, value\)\s*=>\s*\{/);
});

test("every exposed invoke API maps to exactly one trusted main-process handler", () => {
  const exposed = exposedInvokeMap(preload);
  const handlers = new Map();
  for (const match of main.matchAll(/handleTrusted\("([^"]+)"\s*,/g)) {
    const channel = match[1];
    handlers.set(channel, (handlers.get(channel) || 0) + 1);
  }

  assert.ok(exposed.size >= 35, "Expected the desktop business API surface to remain explicit");
  for (const [method, channel] of exposed) {
    assert.equal(handlers.get(channel), 1, method + " must map to one trusted handler for " + channel);
  }
  assert.equal(new Set(exposed.values()).size, exposed.size, "Two public API methods must not silently share an IPC channel");
});

test("renderer does not gain direct Electron IPC access", () => {
  const renderer = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.doesNotMatch(renderer, /\bipcRenderer\b/);
  assert.doesNotMatch(renderer, /require\(["']electron["']\)/);
});
