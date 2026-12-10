const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "demo-mode.js"), "utf8");

function createEnvironment({ search = "?demo=1", desktop = false, initial = {} } = {}) {
  const values = new Map(Object.entries(initial));
  const nativeStorage = {
    get length() { return values.size; },
    getItem(key) { return values.has(String(key)) ? values.get(String(key)) : null; },
    setItem(key, value) { values.set(String(key), String(value)); },
    removeItem(key) { values.delete(String(key)); },
    key(index) { return [...values.keys()][index] ?? null; }
  };
  const elements = [];
  const document = {
    readyState: "complete",
    documentElement: { dataset: {} },
    body: { firstChild: null, insertBefore(node) { elements.unshift(node); } },
    createElement(tag) {
      return {
        tagName: tag,
        style: {},
        attributes: {},
        children: [],
        setAttribute(key, value) { this.attributes[key] = value; },
        addEventListener(name, callback) { this.listeners = this.listeners || {}; this.listeners[name] = callback; },
        append(...nodes) { this.children.push(...nodes); }
      };
    },
    querySelector(selector) { return selector === "[data-shekh-stock-demo-banner]" ? elements[0] || null : null; },
    addEventListener() {}
  };
  const window = { location: { search, reload() { this.reloaded = true; } }, localStorage: nativeStorage };
  if (desktop) window.shekhDesktop = { storage: {} };
  const context = { window, document, URLSearchParams, Date, Object, String, Number, JSON, globalThis: null };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "demo-mode.js" });
  return { window, document, nativeStorage, values, elements };
}

test("demo mode uses an isolated storage namespace and seeds sample shop data", () => {
  const env = createEnvironment({ initial: { "shekh-stock-v3": "REAL-SHOP-DATA", "other-app-key": "keep-me" } });
  assert.equal(env.window.__SHEKH_STOCK_DEMO__.enabled, true);
  assert.equal(env.window.localStorage.getItem("shekh-stock-v3").includes("REAL-SHOP-DATA"), false);
  const sample = JSON.parse(env.window.localStorage.getItem("shekh-stock-v3"));
  assert.equal(sample.products.length, 3);
  assert.equal(sample.locations.includes("Shop 2"), true);
  assert.equal(sample.sales.length, 2);
  env.window.localStorage.setItem("shekh-stock-v3", JSON.stringify({ products: [{ id: "demo-edit" }] }));
  assert.equal(env.nativeStorage.getItem("shekh-stock-demo-v1:shekh-stock-v3").includes("demo-edit"), true);
  assert.equal(env.nativeStorage.getItem("shekh-stock-v3"), "REAL-SHOP-DATA");
  assert.equal(env.nativeStorage.getItem("other-app-key"), "keep-me");
  assert.equal(env.window.localStorage.getItem("other-app-key"), null);
});

test("demo reset clears only demo keys and requests a reload", () => {
  const env = createEnvironment({ initial: { "shekh-stock-v3": "REAL-SHOP-DATA", "other-app-key": "keep-me" } });
  env.window.localStorage.setItem("custom-demo-setting", "yes");
  env.window.__SHEKH_STOCK_DEMO__.reset();
  assert.equal(env.window.location.reloaded, true);
  assert.equal(env.nativeStorage.getItem("shekh-stock-demo-v1:custom-demo-setting"), null);
  assert.equal(env.nativeStorage.getItem("shekh-stock-v3"), "REAL-SHOP-DATA");
  assert.equal(env.nativeStorage.getItem("other-app-key"), "keep-me");
});

test("demo banner is labelled and provides a reset control", () => {
  const env = createEnvironment();
  assert.equal(env.document.documentElement.dataset.shekhStockDemo, "true");
  assert.equal(env.elements.length, 1);
  assert.equal(env.elements[0].attributes["data-shekh-stock-demo-banner"], "true");
  assert.equal(env.elements[0].children[0].textContent.includes("Sample data only"), true);
  assert.equal(env.elements[0].children[1].attributes["data-demo-reset"], "true");
});

test("demo mode does not activate in Electron or without the demo query flag", () => {
  const electron = createEnvironment({ desktop: true });
  assert.equal(electron.window.__SHEKH_STOCK_DEMO__, undefined);
  assert.equal(electron.window.localStorage.getItem("shekh-stock-v3"), null);
  const normalBrowser = createEnvironment({ search: "" });
  assert.equal(normalBrowser.window.__SHEKH_STOCK_DEMO__, undefined);
  assert.equal(normalBrowser.document.documentElement.dataset.shekhStockDemo, undefined);
});
