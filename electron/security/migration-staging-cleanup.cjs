const fs = require("node:fs/promises");
const path = require("node:path");

async function cleanupOrphanedMigrationStaging({ destinationPath, fileSystem = fs }) {
  if (typeof destinationPath !== "string" || !path.isAbsolute(destinationPath)) {
    throw new Error("An absolute database destination path is required.");
  }
  const directory = path.dirname(path.resolve(destinationPath));
  const base = path.basename(destinationPath);
  const prefixes = [
    base + ".migration-staging-",
    base + ".migration-candidate-"
  ];
  let entries;
  try { entries = await fileSystem.readdir(directory, { withFileTypes:true }); }
  catch (error) {
    if (error.code === "ENOENT") return 0;
    throw error;
  }
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const prefix = prefixes.find(value => entry.name.startsWith(value));
    if (!prefix) continue;
    const suffix = entry.name.slice(prefix.length);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(suffix)) continue;
    // Legacy staging names may be plaintext. New migration candidates are
    // encrypted from their first database write. Remove only owned UUID files.
    for (const candidate of [entry.name, entry.name + "-journal", entry.name + "-wal", entry.name + "-shm"]) {
      try {
        const candidatePath = path.join(directory, candidate);
        const stat = await fileSystem.lstat(candidatePath);
        if (!stat.isFile() || stat.isSymbolicLink()) continue;
        await fileSystem.unlink(candidatePath);
        if (candidate === entry.name) removed += 1;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  }
  return removed;
}

module.exports = { cleanupOrphanedMigrationStaging };
