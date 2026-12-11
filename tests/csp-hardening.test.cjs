const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

test("renderer scripts are external and protected by a non-inline script policy", () => {
  const cspTag = html.match(/<meta\\s+http-equiv=["']Content-Security-Policy["']\\s+content=["']([^"']+)["']/i);
  assert.ok(cspTag, "Content-Security-Policy meta tag must exist");
  const directives = Object.fromEntries(cspTag[1].split(";").map(part => {
    const [name, ...values] = part.trim().split(/\\s+/);
    return [name, values];
  }));

  assert.deepEqual(directives["script-src"], ["'self'"]);
  assert.deepEqual(directives["script-src-attr"], ["'unsafe-inline'"]);
  assert.equal((html.match(/<script\\b(?![^>]*\\bsrc=)[^>]*>/gi) || []).length, 0,
    "no executable inline script blocks may remain");

  const scriptSources = [...html.matchAll(/<script\\b[^>]*\\bsrc=["']([^"']+)["'][^>]*>/gi)].map(match => match[1]);
  assert.deepEqual(scriptSources, [
    "demo-mode.js",
    "renderer/storage-bridge.js",
    "renderer/auth-ui.js",
    "renderer/app-ui.js"
  ]);
});

test("external renderer scripts parse without syntax errors", () => {
  for (const relativePath of [
    "demo-mode.js",
    "renderer/storage-bridge.js",
    "renderer/auth-ui.js",
    "renderer/app-ui.js"
  ]) {
    const source = fs.readFileSync(path.join(root, relativePath), "utf8");
    assert.doesNotThrow(() => new vm.Script(source, { filename: relativePath }), relativePath);
  }
});
