const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const CipherDatabase = require("better-sqlite3-multiple-ciphers");
const { CIPHER, verifyEncryptedDatabase } = require("./encrypted-sqlite.cjs");

function quoteSqlString(value) {
  if (typeof value !== "string" || value.includes("\0")) throw new Error("Invalid SQLite file path.");
  return "'" + value.replace(/'/g, "''") + "'";
}

function quoteIdentifier(value) {
  if (typeof value !== "string" || value.includes("\0")) throw new Error("Invalid SQLite identifier.");
  return '"' + value.replace(/"/g, '""') + '"';
}

function digestTableRows(db, schema, tableName, columnNames, tableSql) {
  const hash = crypto.createHash("sha256");
  const columns = columnNames.map(quoteIdentifier);
  if (columns.length === 0) return hash.digest("hex");
  const withoutRowid = /\bWITHOUT\s+ROWID\b/i.test(tableSql);
  const rowidAlias = withoutRowid
    ? null
    : ["_rowid_","rowid","oid"].find(alias => !columnNames.some(name => name.toLowerCase() === alias));
  let rowidResultName = "__shekh_migration_rowid__";
  while (columnNames.some(name => name.toLowerCase() === rowidResultName.toLowerCase())) rowidResultName += "_";
  const selected = rowidAlias
    ? [rowidAlias + " AS " + quoteIdentifier(rowidResultName), ...columns]
    : columns;
  const orderColumns = withoutRowid
    ? db.pragma(schema + ".table_info(" + quoteSqlString(tableName) + ")")
        .filter(column => Number(column.pk) > 0)
        .sort((a,b) => Number(a.pk)-Number(b.pk))
        .map(column => quoteIdentifier(column.name))
    : rowidAlias ? [rowidAlias] : columns;
  const sql = "SELECT " + selected.join(", ") + " FROM " + schema + "." + quoteIdentifier(tableName) +
    (orderColumns.length ? " ORDER BY " + orderColumns.join(", ") : "");
  const statement = db.prepare(sql);
  statement.safeIntegers(true);
  for (const row of statement.iterate()) {
    const values = rowidAlias
      ? [row[rowidResultName], ...columnNames.map(name => row[name])]
      : columnNames.map(name => row[name]);
    for (const value of values) {
      if (value === null) {
        hash.update("N;");
      } else if (typeof value === "bigint") {
        const encoded = Buffer.from(value.toString(), "utf8");
        hash.update("I" + encoded.length + ":");
        hash.update(encoded);
      } else if (typeof value === "number") {
        const encoded = Buffer.allocUnsafe(8);
        encoded.writeDoubleBE(value, 0);
        hash.update("R");
        hash.update(encoded);
      } else if (typeof value === "string") {
        const encoded = Buffer.from(value, "utf8");
        hash.update("T" + encoded.length + ":");
        hash.update(encoded);
      } else if (Buffer.isBuffer(value)) {
        hash.update("B" + value.length + ":");
        hash.update(value);
      } else {
        throw new Error("Encrypted migration encountered an unsupported SQLite value type.");
      }
      hash.update("|");
    }
    hash.update("\n");
  }
  return hash.digest("hex");
}

async function pathExists(filePath, fileSystem = fs) {
  try { await fileSystem.access(filePath); return true; }
  catch (error) { if (error.code === "ENOENT") return false; throw error; }
}

async function checkpointPlaintextDatabase(filePath, { fileSystem = fs, timeoutMs = 5000 } = {}) {
  if (typeof filePath !== "string" || !path.isAbsolute(filePath)) {
    throw new Error("An absolute plaintext database path is required for WAL recovery.");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 0 || timeoutMs > 60000) {
    throw new Error("Invalid SQLite checkpoint timeout.");
  }

  let database;
  try {
    // Opening a writable SQLite connection lets SQLite recover a WAL left by
    // an interrupted previous session. The database is never deleted or copied
    // while its committed WAL pages are still outstanding.
    database = new CipherDatabase(filePath, { fileMustExist:true, timeout:timeoutMs });
    database.pragma("busy_timeout = " + timeoutMs);
    const checkpoint = database.pragma("wal_checkpoint(TRUNCATE)");
    const result = Array.isArray(checkpoint) ? checkpoint[0] : checkpoint;
    if (!result || Number(result.busy) !== 0 ||
        Number(result.log) !== Number(result.checkpointed)) {
      throw new Error("SQLite could not fully checkpoint the existing database WAL. Close other Shekh Stock instances and retry.");
    }
    const journalMode = database.pragma("journal_mode = DELETE", { simple:true });
    if (String(journalMode).toLowerCase() !== "delete") {
      throw new Error("SQLite could not safely close the legacy database journal before encryption.");
    }
  } catch (error) {
    if (/checkpoint|journal|other Shekh Stock/i.test(error.message)) throw error;
    throw new Error("Shekh Stock could not safely prepare the existing database for encryption: " + error.message);
  } finally {
    if (database) {
      try { database.close(); } catch {}
    }
  }

  await assertNoMigrationSidecars(filePath, fileSystem);
  return { checkpointed:true, journalMode:"delete" };
}

async function assertNoMigrationSidecars(filePath, fileSystem) {
  for (const suffix of ["-journal", "-wal", "-shm"]) {
    try {
      await fileSystem.lstat(filePath + suffix);
      throw new Error("Migration source has an SQLite " + suffix.slice(1) + " sidecar; close and checkpoint it before migration.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

function copyLogicalDatabase(sourceDb, targetDb) {
  const tableList = sourceDb.pragma("table_list");
  const shadowTables = new Set(tableList.filter(row => row.type === "shadow").map(row => row.name));
  const objects = sourceDb.prepare(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type, name"
  ).all();
  const tables = objects.filter(row => row.type === "table" && !shadowTables.has(row.name));
  const indexes = objects.filter(row => row.type === "index");
  const views = objects.filter(row => row.type === "view");
  const triggers = objects.filter(row => row.type === "trigger");
  const autoIncrementTables = new Set(tables.filter(table => /\bAUTOINCREMENT\b/i.test(table.sql)).map(table => table.name));
  const sourceSchema = objects.map(row => ({ type:row.type, name:row.name, sql:row.sql }));
  const sourceCounts = tables.map(table => ({
    name:table.name,
    count:sourceDb.prepare("SELECT COUNT(*) AS count FROM " + quoteIdentifier(table.name)).get().count
  }));
  const sourceDigests = new Map();
  for (const table of tables) {
    const info = sourceDb.pragma("table_info(" + quoteSqlString(table.name) + ")");
    const columns = info.map(column => column.name);
    sourceDigests.set(table.name,digestTableRows(sourceDb,"main",table.name,columns,table.sql));
  }
  const sourceVersion = sourceDb.prepare(
    "SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations"
  ).get().version;
  const sourceUserVersion = sourceDb.pragma("user_version", { simple:true });
  const sourceApplicationId = sourceDb.pragma("application_id", { simple:true });

  for (const table of tables) targetDb.exec(table.sql);

  for (const table of tables) {
    const info = sourceDb.pragma("table_info(" + quoteSqlString(table.name) + ")");
    const columns = info.map(column => column.name);
    if (columns.length === 0) continue;
    const withoutRowid = /\bWITHOUT\s+ROWID\b/i.test(table.sql);
    const primaryKeys = info.filter(column => Number(column.pk) > 0);
    const primaryKeyIndexes = sourceDb.pragma("index_list(" + quoteSqlString(table.name) + ")")
      .filter(index => index.origin === "pk");
    const integerPrimaryKeyAlias = !withoutRowid &&
      primaryKeys.length === 1 &&
      String(primaryKeys[0].type).trim().toUpperCase() === "INTEGER" &&
      primaryKeyIndexes.length === 0;
    const rowidAlias = withoutRowid || integerPrimaryKeyAlias
      ? null
      : ["_rowid_","rowid","oid"].find(alias => !columns.some(name => name.toLowerCase() === alias));
    const targetColumns = columns.map(quoteIdentifier);
    const selectedColumns = columns.map(quoteIdentifier);
    if (rowidAlias) {
      targetColumns.unshift(quoteIdentifier(rowidAlias));
      selectedColumns.unshift(rowidAlias);
    }
    const insert = targetDb.prepare(
      "INSERT INTO " + quoteIdentifier(table.name) +
      " (" + targetColumns.join(", ") + ") VALUES (" +
      targetColumns.map(() => "?").join(", ") + ")"
    );
    const select = sourceDb.prepare(
      "SELECT " + selectedColumns.join(", ") + " FROM " + quoteIdentifier(table.name) +
      (rowidAlias ? " ORDER BY " + rowidAlias : "")
    );
    select.safeIntegers(true);
    const copyRows = targetDb.transaction(() => {
      for (const row of select.iterate()) {
        const values = rowidAlias
          ? [row[rowidAlias], ...columns.map(name => row[name])]
          : columns.map(name => row[name]);
        insert.run(...values);
      }
    });
    copyRows();
  }

  const hasSequence = sourceDb.prepare(
    "SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'"
  ).get();
  const sourceSequenceStatement = hasSequence
    ? sourceDb.prepare("SELECT name, seq FROM sqlite_sequence ORDER BY name")
    : null;
  if (sourceSequenceStatement) sourceSequenceStatement.safeIntegers(true);
  const sourceSequence = sourceSequenceStatement ? sourceSequenceStatement.all() : [];
  if (hasSequence) {
    const insertSequence = targetDb.prepare("INSERT INTO sqlite_sequence(name, seq) VALUES (?, ?)");
    for (const row of sourceSequence) {
      const existingStatement = targetDb.prepare("SELECT seq FROM sqlite_sequence WHERE name = ?");
      existingStatement.safeIntegers(true);
      const existing = existingStatement.get(row.name);
      if (existing) {
        targetDb.prepare("UPDATE sqlite_sequence SET seq = MAX(seq, ?) WHERE name = ?").run(row.seq, row.name);
      } else {
        insertSequence.run(row.name, row.seq);
      }
    }
  }

  for (const object of indexes) targetDb.exec(object.sql);
  for (const object of views) targetDb.exec(object.sql);
  for (const object of triggers) targetDb.exec(object.sql);
  targetDb.pragma("user_version = " + Number(sourceUserVersion));
  targetDb.pragma("application_id = " + Number(sourceApplicationId));

  const targetSchema = targetDb.prepare(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type, name"
  ).all();
  if (JSON.stringify(targetSchema) !== JSON.stringify(sourceSchema)) {
    throw new Error("Encrypted migration schema does not match the original database.");
  }
  const targetCounts = tables.map(table => ({
    name:table.name,
    count:targetDb.prepare("SELECT COUNT(*) AS count FROM " + quoteIdentifier(table.name)).get().count
  }));
  if (JSON.stringify(targetCounts) !== JSON.stringify(sourceCounts)) {
    throw new Error("Encrypted migration row counts do not match the original database.");
  }
  for (const table of tables) {
    const info = targetDb.pragma("table_info(" + quoteSqlString(table.name) + ")");
    const columns = info.map(column => column.name);
    const targetDigest = digestTableRows(targetDb,"main",table.name,columns,table.sql);
    if (targetDigest !== sourceDigests.get(table.name)) {
      throw new Error("Encrypted migration row data or counts do not exactly match the original database.");
    }
  }
  const targetSequenceStatement = hasSequence
    ? targetDb.prepare("SELECT name, seq FROM sqlite_sequence ORDER BY name")
    : null;
  if (targetSequenceStatement) targetSequenceStatement.safeIntegers(true);
  const targetSequence = targetSequenceStatement ? targetSequenceStatement.all() : [];
  const targetSequenceByName = new Map(targetSequence.map(row => [row.name, BigInt(row.seq)]));
  for (const row of sourceSequence) {
    const targetSeq = targetSequenceByName.get(row.name);
    if (targetSeq === undefined || targetSeq < BigInt(row.seq)) {
      throw new Error("Encrypted migration did not preserve an AUTOINCREMENT high-water mark.");
    }
  }
  for (const row of targetSequence) {
    if (!autoIncrementTables.has(row.name)) {
      throw new Error("Encrypted migration produced an unexpected AUTOINCREMENT sequence entry.");
    }
    const primaryKey = targetDb.pragma("table_info(" + quoteSqlString(row.name) + ")")
      .find(column => Number(column.pk) > 0);
    if (!primaryKey) throw new Error("Encrypted migration could not verify an AUTOINCREMENT primary key.");
    const maxRowidStatement = targetDb.prepare(
      "SELECT COALESCE(MAX(" + quoteIdentifier(primaryKey.name) + "),0) AS maxId FROM " + quoteIdentifier(row.name)
    );
    maxRowidStatement.safeIntegers(true);
    const maxRowid = maxRowidStatement.get().maxId;
    if (BigInt(row.seq) < BigInt(maxRowid)) {
      throw new Error("Encrypted migration AUTOINCREMENT sequence is below an existing row ID.");
    }
  }
  const targetVersion = targetDb.prepare(
    "SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations"
  ).get().version;
  if (targetVersion !== sourceVersion) {
    throw new Error("Encrypted migration schema version does not match the original database.");
  }
  if (targetDb.pragma("user_version", { simple:true }) !== sourceUserVersion ||
      targetDb.pragma("application_id", { simple:true }) !== sourceApplicationId) {
    throw new Error("Encrypted migration database metadata does not match the original database.");
  }
}

function databaseContentSignature(db) {
  const tableList = db.pragma("table_list");
  const shadowTables = new Set(tableList.filter(row => row.type === "shadow").map(row => row.name));
  const objects = db.prepare(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type, name"
  ).all();
  const tables = objects.filter(row => row.type === "table" && !shadowTables.has(row.name));
  const tableData = tables.map(table => {
    const info = db.pragma("table_info(" + quoteSqlString(table.name) + ")");
    const columns = info.map(column => column.name);
    return {
      name:table.name,
      count:db.prepare("SELECT COUNT(*) AS count FROM " + quoteIdentifier(table.name)).get().count,
      digest:digestTableRows(db,"main",table.name,columns,table.sql)
    };
  });
  const hasSequence = db.prepare(
    "SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'"
  ).get();
  const sequenceStatement = hasSequence
    ? db.prepare("SELECT name, seq FROM sqlite_sequence ORDER BY name")
    : null;
  if (sequenceStatement) sequenceStatement.safeIntegers(true);
  const sequence = sequenceStatement
    ? sequenceStatement.all().map(row => ({ name:row.name, seq:String(row.seq) }))
    : [];
  const schemaVersion = db.prepare(
    "SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations"
  ).get().version;
  return {
    schema:objects,
    tableData,
    sequence,
    schemaVersion,
    userVersion:db.pragma("user_version",{simple:true}),
    applicationId:db.pragma("application_id",{simple:true})
  };
}

async function verifyDatabaseContentsMatch({ plaintextPath, encryptedPath, key }) {
  if (typeof plaintextPath !== "string" || !path.isAbsolute(plaintextPath) ||
      typeof encryptedPath !== "string" || !path.isAbsolute(encryptedPath) ||
      !Buffer.isBuffer(key) || key.length !== 32) return false;
  let plaintext;
  let encrypted;
  let plaintextTransaction = false;
  let encryptedTransaction = false;
  try {
    plaintext = new CipherDatabase(plaintextPath,{readonly:true,fileMustExist:true});
    encrypted = new CipherDatabase(encryptedPath,{readonly:true,fileMustExist:true});
    encrypted.pragma("cipher = '" + CIPHER + "'");
    encrypted.key(key);
    encrypted.prepare("SELECT name FROM sqlite_master LIMIT 1").all();
    plaintext.pragma("temp_store = MEMORY");
    encrypted.pragma("temp_store = MEMORY");
    if (plaintext.pragma("temp_store",{simple:true}) !== 2 ||
        encrypted.pragma("temp_store",{simple:true}) !== 2) return false;
    plaintext.exec("BEGIN");
    plaintextTransaction = true;
    encrypted.exec("BEGIN");
    encryptedTransaction = true;
    for (const db of [plaintext,encrypted]) {
      const integrity = db.pragma("quick_check");
      const foreignKeys = db.pragma("foreign_key_check");
      if (!Array.isArray(integrity) || integrity.length !== 1 || integrity[0].quick_check !== "ok" ||
          !Array.isArray(foreignKeys) || foreignKeys.length !== 0) return false;
    }
    const plainSignature = databaseContentSignature(plaintext);
    const encryptedSignature = databaseContentSignature(encrypted);
    return JSON.stringify(plainSignature) === JSON.stringify(encryptedSignature);
  } catch {
    return false;
  } finally {
    if (encrypted) {
      if (encryptedTransaction) { try { encrypted.exec("ROLLBACK"); } catch {} }
      try { encrypted.close(); } catch {}
    }
    if (plaintext) {
      if (plaintextTransaction) { try { plaintext.exec("ROLLBACK"); } catch {} }
      try { plaintext.close(); } catch {}
    }
  }
}

async function encryptPlaintextDatabaseCopy({ sourcePath, destinationPath, key, fileSystem = fs, onEncryptedCandidateReady, onPlaintextSourceOpened }) {
  if (typeof sourcePath !== "string" || !path.isAbsolute(sourcePath)) throw new Error("An absolute plaintext source path is required.");
  if (typeof destinationPath !== "string" || !path.isAbsolute(destinationPath)) throw new Error("An absolute encrypted destination path is required.");
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("A 256-bit database key is required.");
  const source = path.resolve(sourcePath);
  const destination = path.resolve(destinationPath);
  if (source === destination) throw new Error("Encryption migration must never modify the original database in place.");

  await assertNoMigrationSidecars(source, fileSystem);
  await fileSystem.mkdir(path.dirname(destination), { recursive:true });
  try {
    await fileSystem.access(destination);
    throw new Error("Encrypted migration destination already exists; refusing to overwrite it.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  // The encrypted candidate and legacy source use separate connections.
  // The source connection is opened by the OS in read-only mode; no plaintext
  // staging database or attached writable source is created.
  const candidate = destination + ".migration-candidate-" + crypto.randomUUID();
  let encrypted;
  let plaintextSource;
  let sourceTransactionOpen = false;
  try {
    encrypted = new CipherDatabase(candidate);
    encrypted.pragma(`cipher = '${CIPHER}'`);
    encrypted.key(key);
    encrypted.pragma("journal_mode = DELETE");
    encrypted.pragma("temp_store = MEMORY");
    if (encrypted.pragma("temp_store", { simple:true }) !== 2) {
      throw new Error("SQLite cannot guarantee in-memory temporary storage for the encrypted migration candidate.");
    }
    encrypted.pragma("foreign_keys = OFF");

    // Force the first write only after the encryption key has been installed.
    encrypted.exec("CREATE TABLE __shekh_migration_key_probe (id INTEGER); DROP TABLE __shekh_migration_key_probe;");
    if (onEncryptedCandidateReady !== undefined) {
      if (typeof onEncryptedCandidateReady !== "function") throw new Error("Invalid encrypted-candidate test hook.");
      await onEncryptedCandidateReady({ candidatePath:candidate });
    }

    plaintextSource = new CipherDatabase(source, { readonly:true, fileMustExist:true });
    // Prevent SQLite sorts or temporary indexes from spilling plaintext rows
    // into OS temp files during a large logical migration.
    plaintextSource.pragma("temp_store = MEMORY");
    if (plaintextSource.pragma("temp_store", { simple:true }) !== 2) {
      throw new Error("SQLite cannot guarantee in-memory temporary storage for the plaintext migration source.");
    }
    if (onPlaintextSourceOpened !== undefined) {
      if (typeof onPlaintextSourceOpened !== "function") throw new Error("Invalid read-only source test hook.");
      await onPlaintextSourceOpened({ database:plaintextSource, sourcePath:source, candidatePath:candidate });
    }
    plaintextSource.exec("BEGIN");
    sourceTransactionOpen = true;
    const sourceIntegrity = plaintextSource.pragma("quick_check");
    if (!Array.isArray(sourceIntegrity) || sourceIntegrity.length !== 1 || sourceIntegrity[0].quick_check !== "ok") {
      throw new Error("Original plaintext database failed integrity verification.");
    }
    const sourceForeignKeys = plaintextSource.pragma("foreign_key_check");
    if (!Array.isArray(sourceForeignKeys) || sourceForeignKeys.length !== 0) {
      throw new Error("Original plaintext database has foreign-key violations.");
    }

    copyLogicalDatabase(plaintextSource, encrypted);
    encrypted.pragma("foreign_keys = ON");
    const integrity = encrypted.pragma("quick_check");
    if (!Array.isArray(integrity) || integrity.length !== 1 || integrity[0].quick_check !== "ok") {
      throw new Error("Encrypted migration candidate failed integrity verification.");
    }
    const foreignKeys = encrypted.pragma("foreign_key_check");
    if (!Array.isArray(foreignKeys) || foreignKeys.length !== 0) {
      throw new Error("Encrypted migration candidate has foreign-key violations.");
    }
    encrypted.close();
    encrypted = null;

    if (await verifyEncryptedDatabase(candidate, key) !== true) {
      throw new Error("Encrypted migration candidate failed key or integrity verification.");
    }
    const handle = await fileSystem.open(candidate, "r");
    const header = Buffer.alloc(16);
    try { await handle.read(header, 0, 16, 0); }
    finally { await handle.close(); }
    if (header.toString("binary") === "SQLite format 3\0") {
      throw new Error("Migration candidate is still plaintext; refusing to publish it.");
    }
    await assertNoMigrationSidecars(candidate, fileSystem);
    await fileSystem.rename(candidate, destination);
    return { success:true, sourcePath:source, destinationPath:destination };
  } finally {
    if (plaintextSource) {
      if (sourceTransactionOpen) { try { plaintextSource.exec("ROLLBACK"); } catch {} }
      try { plaintextSource.close(); } catch {}
    }
    if (encrypted) { try { encrypted.close(); } catch {} }
    // A crash may leave only an encrypted candidate, never a plaintext copy.
    for (const suffix of ["", "-journal", "-wal", "-shm"]) {
      try { await fileSystem.unlink(candidate + suffix); } catch {}
    }
  }
}

const { cleanupOrphanedMigrationStaging, cleanupOrphanedMigrationCandidatesInDirectory } = require("./migration-staging-cleanup.cjs");

async function copyEncryptedDatabaseAtomically({ sourcePath, destinationPath, key, fileSystem = fs }) {
  if (typeof sourcePath !== "string" || !path.isAbsolute(sourcePath)) throw new Error("An absolute encrypted source path is required.");
  if (typeof destinationPath !== "string" || !path.isAbsolute(destinationPath)) throw new Error("An absolute encrypted destination path is required.");
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("A 256-bit database key is required.");
  if (path.resolve(sourcePath) === path.resolve(destinationPath)) throw new Error("Encrypted source and destination paths must differ.");
  if (await pathExists(destinationPath, fileSystem)) throw new Error("Encrypted destination already exists; refusing to overwrite it.");
  if (await verifyEncryptedDatabase(sourcePath, key) !== true) throw new Error("Encrypted source database failed verification.");
  await assertNoMigrationSidecars(sourcePath, fileSystem);

  const candidatePath = destinationPath + ".migration-candidate-" + crypto.randomUUID();
  try {
    await fileSystem.mkdir(path.dirname(destinationPath), { recursive:true });
    await fileSystem.copyFile(sourcePath, candidatePath);
    if (await verifyEncryptedDatabase(candidatePath, key) !== true) {
      throw new Error("Copied encrypted candidate failed verification.");
    }
    await assertNoMigrationSidecars(candidatePath, fileSystem);
    await fileSystem.rename(candidatePath, destinationPath);
    return { destinationPath, encrypted:true };
  } catch (error) {
    try { await fileSystem.unlink(candidatePath); } catch {}
    for (const suffix of ["-journal","-wal","-shm"]) {
      try { await fileSystem.unlink(candidatePath + suffix); } catch {}
    }
    throw error;
  }
}



module.exports = { encryptPlaintextDatabaseCopy, copyEncryptedDatabaseAtomically, verifyDatabaseContentsMatch, checkpointPlaintextDatabase, cleanupOrphanedMigrationStaging, cleanupOrphanedMigrationCandidatesInDirectory };
