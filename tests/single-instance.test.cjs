const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const EventEmitter = require("node:events");
const test = require("node:test");
const { acquireSingleInstanceLock } = require("../electron/security/single-instance.cjs");

function fakeApp(hasLock) {
  const app = new EventEmitter();
  app.quitCalls = 0;
  app.requestSingleInstanceLock = () => hasLock;
  app.quit = () => { app.quitCalls += 1; };
  return app;
}

test("first app instance acquires lock and focuses/restores the existing window", () => {
  const app = fakeApp(true);
  const calls = [];
  const window = {
    isDestroyed:() => false,
    isMinimized:() => true,
    isVisible:() => false,
    restore:() => calls.push("restore"),
    show:() => calls.push("show"),
    focus:() => calls.push("focus")
  };
  assert.equal(acquireSingleInstanceLock({ app, getMainWindow:() => window }), true);
  app.emit("second-instance");
  assert.deepEqual(calls, ["restore","show","focus"]);
  assert.equal(app.quitCalls, 0);
});

test("second app instance quits without registering a second-instance handler", () => {
  const app = fakeApp(false);
  assert.equal(acquireSingleInstanceLock({ app, getMainWindow:() => null }), false);
  assert.equal(app.quitCalls, 1);
  assert.equal(app.listenerCount("second-instance"), 0);
});

test("second-instance event safely ignores missing or destroyed windows", () => {
  const app = fakeApp(true);
  assert.equal(acquireSingleInstanceLock({ app, getMainWindow:() => null }), true);
  assert.doesNotThrow(() => app.emit("second-instance"));

  const destroyed = { isDestroyed:() => true, focus:() => { throw new Error("must not focus destroyed window"); } };
  const otherApp = fakeApp(true);
  acquireSingleInstanceLock({ app:otherApp, getMainWindow:() => destroyed });
  assert.doesNotThrow(() => otherApp.emit("second-instance"));
});

test("single-instance helper rejects incomplete Electron dependencies", () => {
  assert.throws(
    () => acquireSingleInstanceLock({ app:{}, getMainWindow:() => null }),
    /single-instance APIs are required/i
  );
  assert.throws(
    () => acquireSingleInstanceLock({ app:fakeApp(true), getMainWindow:null }),
    /main-window getter is required/i
  );
});


test("Electron main process acquires the single-instance lock before opening SQLite", () => {
  const source = fs.readFileSync(path.join(__dirname, "../electron/main.cjs"), "utf8");
  const lockIndex = source.indexOf("const hasSingleInstanceLock = acquireSingleInstanceLock");
  const readyIndex = source.indexOf("app.whenReady().then(async () => {");
  const guardIndex = source.indexOf("if (!hasSingleInstanceLock) return;", readyIndex);
  const openIndexes = [
    source.indexOf("database = openDatabase(", readyIndex),
    source.indexOf("database = openEncryptedDatabase(", readyIndex)
  ].filter(index => index >= 0);
  const openIndex = Math.min(...openIndexes);
  assert.ok(lockIndex >= 0, "main process must acquire the Electron single-instance lock");
  assert.ok(readyIndex > lockIndex, "lock must be acquired before app startup");
  assert.ok(openIndexes.length > 0 && guardIndex > readyIndex && guardIndex < openIndex,
    "a process without the lock must return before opening SQLite");
});
