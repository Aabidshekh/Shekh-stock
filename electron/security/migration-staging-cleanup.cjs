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
  const sidecars = ["-journal", "-wal", "-shm"];
  let entries;
  try { entries = await fileSystem.readdir(directory, { withFileTypes:true }); }
  catch (error) {
    if (error.code === "ENOENT") return 0;
    throw error;
  }
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const matched = prefixes.map(prefix => {
      let fileName = entry.name;
      for (const suffix of sidecars) {
        if (fileName.endsWith(suffix)) {
          fileName = fileName.slice(0, -suffix.length);
          break;
        }
      }
      if (!fileName.startsWith(prefix)) return null;
      const uuid = fileName.slice(prefix.length);
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid)
        ? fileName : null;
    }).find(Boolean);
    if (!matched) continue;

    // Legacy staging names may be plaintext. New candidates are encrypted
    // before their first write. Also remove orphan sidecars if the main file
    // was already removed by an earlier interrupted cleanup.
    for (const candidate of [matched, ...sidecars.map(suffix => matched + suffix)]) {
      try {
        const candidatePath = path.join(directory, candidate);
        const stat = await fileSystem.lstat(candidatePath);
        if (!stat.isFile() || stat.isSymbolicLink()) continue;
        await fileSystem.unlink(candidatePath);
        if (candidate === matched) removed += 1;
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  }
  return removed;
}

async function cleanupOrphanedMigrationCandidatesInDirectory(directoryPath, fileSystem = fs) {
  if (typeof directoryPath !== "string" || !path.isAbsolute(directoryPath)) {
    throw new Error("An absolute migration candidate directory is required.");
  }
  let entries;
  try { entries = await fileSystem.readdir(directoryPath, { withFileTypes:true }); }
  catch (error) { if (error.code === "ENOENT") return 0; throw error; }
  const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
  const candidatePattern = new RegExp("^.+\\.sqlite\\.migration-(?:staging|candidate)-" + uuid + "$", "i");
  const sidecars = ["-journal","-wal","-shm"];
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    let baseName = entry.name;
    for (const suffix of sidecars) {
      if (baseName.endsWith(suffix)) { baseName = baseName.slice(0,-suffix.length); break; }
    }
    if (!candidatePattern.test(baseName)) continue;
    for (const candidate of [baseName,...sidecars.map(suffix=>baseName+suffix)]) {
      try {
        const candidatePath = path.join(directoryPath,candidate);
        const stat = await fileSystem.lstat(candidatePath);
        if (!stat.isFile() || stat.isSymbolicLink()) continue;
        await fileSystem.unlink(candidatePath);
        if(candidate===baseName)removed+=1;
      } catch(error) { if(error.code!=="ENOENT")throw error; }
    }
  }
  return removed;
}

module.exports = { cleanupOrphanedMigrationStaging, cleanupOrphanedMigrationCandidatesInDirectory };
