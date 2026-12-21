const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

function isIncludedByBuildPattern(resource, pattern) {
  if (pattern === "**/*") return true;
  if (pattern === resource) return true;
  if (pattern.endsWith("/**/*")) return resource.startsWith(pattern.slice(0, -3));
  if (pattern.endsWith("/**")) return resource.startsWith(pattern.slice(0, -2));
  return false;
}

test("Windows package includes every local script and link referenced by packaged HTML", () => {
  const htmlFiles = ["index.html", "client-setup.html"];
  const patterns = packageJson.build?.files;

  assert.ok(Array.isArray(patterns), "electron-builder files allowlist must be configured");

  for (const htmlFile of htmlFiles) {
    const htmlPath = path.join(root, htmlFile);
    assert.ok(fs.existsSync(htmlPath), "packaged HTML file is missing: " + htmlFile);
    const html = fs.readFileSync(htmlPath, "utf8");
    const references = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)]
      .map(match => match[1].split(/[?#]/, 1)[0])
      .filter(resource => resource && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(resource));

    for (const resource of references) {
      assert.ok(!resource.split(/[\\/]/).includes(".."), "unsafe relative resource path in " + htmlFile + ": " + resource);
      assert.ok(
        fs.existsSync(path.join(root, resource)),
        htmlFile + " references a missing local resource: " + resource
      );
      assert.ok(
        patterns.some(pattern => isIncludedByBuildPattern(resource, pattern)),
        "Windows installer file allowlist omits " + resource + ", referenced by " + htmlFile
      );
    }
  }
});

test("Windows installer explicitly includes the renderer asset directory", () => {
  assert.ok(
    packageJson.build.files.includes("renderer/**/*"),
    "renderer scripts must be packaged because index.html loads them at runtime"
  );
});
