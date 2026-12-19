const fs = require("node:fs");
const path = require("node:path");

const impactMap = JSON.parse(fs.readFileSync(path.join(__dirname, "test-impact-map.json"), "utf8"));

function matches(pattern, file) {
  if (pattern.endsWith("/**")) return file.startsWith(pattern.slice(0, -2));
  return pattern === file;
}

function selectTests(changedFiles) {
  const files = [...new Set((changedFiles || []).map(file => String(file).replace(/\\/g, "/").replace(/^\.\//, "")))].filter(Boolean);
  if (!files.length) return { mode: "full", reason: "No changed-file list supplied; fail safe to the full suite.", tests: [], workflows: [], changedFiles: files };

  const highRisk = files.filter(file => impactMap.fullRunOn.some(pattern => matches(pattern, file)));
  if (highRisk.length) return { mode: "full", reason: "High-risk shared, security, database, backup, IPC, startup, or dependency change.", matchedFiles: highRisk, tests: [], workflows: [], changedFiles: files };

  const matchedRules = impactMap.rules.filter(rule => files.some(file => rule.paths.some(pattern => matches(pattern, file))));
  if (!matchedRules.length) return { mode: "full", reason: "At least one changed file has no explicit impact mapping.", tests: [], workflows: [], changedFiles: files };

  const tests = [...new Set(matchedRules.flatMap(rule => rule.tests || []))].sort();
  const workflows = [...new Set(matchedRules.flatMap(rule => rule.workflows || []))].sort();
  return { mode: "focused", reason: "All changed files have explicit impact mappings.", matchedRules: matchedRules.map(rule => rule.name), tests, workflows, changedFiles: files };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const index = args.indexOf("--files");
  const files = index < 0 ? [] : args.slice(index + 1).filter(value => !value.startsWith("--"));
  const result = selectTests(files);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  if (result.mode === "full") process.stdout.write("Run: npm test\n");
  else process.stdout.write("Focused test command: node --test " + result.tests.join(" ") + "\n");
}

module.exports = { selectTests };
