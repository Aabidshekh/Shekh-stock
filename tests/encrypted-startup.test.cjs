const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { prepareEncryptedDatabase, ensureRecoveryCode, verifyMigrationReceipt, recoverDatabaseKey } = require("../electron/security/encrypted-startup.cjs");
const { openEncryptedDatabase, openDatabase } = require("../electron/database/database.cjs");
const { verifyEncryptedDatabase } = require("../electron/security/encrypted-sqlite.cjs");
const { wrapDatabaseKey } = require("../electron/security/recovery-key.cjs");
const { createDatabaseKeyStore } = require("../electron/security/database-key-store.cjs");
const { encryptPlaintextDatabaseCopy, copyEncryptedDatabaseAtomically } = require("../electron/security/plaintext-migration.cjs");
const { writeRestoreJournal } = require("../electron/security/restore-recovery.cjs");
const { cleanupOrphanedMigrationCandidatesInDirectory } = require("../electron/security/migration-staging-cleanup.cjs");

async function withTempDirectory(fn) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "shekh-stock-encrypted-startup-"));
  try { return await fn(directory); }
  finally { await fs.rm(directory, { recursive:true, force:true, maxRetries:10, retryDelay:100 }); }
}

function fakeSafeStorage() {
  return {
    async isAsyncEncryptionAvailable() { return true; },
    async encryptStringAsync(value) { return Buffer.from("windows-protected-test:" + value, "utf8"); },
    async decryptStringAsync(value) {
      const text = value.toString("utf8");
      if (!text.startsWith("windows-protected-test:")) throw new Error("protected key cannot be decrypted");
      return { result:text.slice("windows-protected-test:".length), shouldReEncrypt:false };
    }
  };
}

function fakeDialog({ responses = [], recoveryFilePath = null } = {}) {
  const messages = [];
  return {
    messages,
    async showMessageBox(options) {
      messages.push(options);
      return { response:responses.length ? responses.shift() : 0 };
    },
    async showOpenDialog() {
      return recoveryFilePath
        ? { canceled:false, filePaths:[recoveryFilePath] }
        : { canceled:true, filePaths:[] };
    }
  };
}

test("startup automatically recovers and checkpoints a legacy WAL before encrypted migration", async () => {
  await withTempDirectory(async userDataPath => {
    const livePath = path.join(userDataPath,"live-source.sqlite");
    const legacyPath = path.join(userDataPath,"shekh-stock.sqlite");
    const live = openDatabase(userDataPath,{databasePath:livePath});
    live.db.pragma("journal_mode = WAL");
    live.db.pragma("wal_autocheckpoint = 0");
    live.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("wal-migration-proof","committed-in-wal");
    await fs.copyFile(livePath,legacyPath);
    await fs.copyFile(livePath+"-wal",legacyPath+"-wal");
    try { await fs.copyFile(livePath+"-shm",legacyPath+"-shm"); }
    catch(error) { if(error.code!=="ENOENT") throw error; }
    live.close();

    assert.equal(await fs.stat(legacyPath+"-wal").then(info=>info.isFile()),true);
    const prepared = await prepareEncryptedDatabase({
      userDataPath,
      legacyDatabasePath:legacyPath,
      safeStorage:fakeSafeStorage(),
      dialog:fakeDialog({responses:[0,0]})
    });

    assert.equal(prepared.migrationPreview.schemaVersion,38);
    assert.equal(await verifyEncryptedDatabase(prepared.databasePath,prepared.key),true);
    const encrypted = openEncryptedDatabase(userDataPath,{key:prepared.key,databasePath:prepared.databasePath});
    assert.equal(encrypted.db.prepare("SELECT value FROM app_kv WHERE key='wal-migration-proof'").get().value,"committed-in-wal");
    encrypted.close();
    for(const suffix of ["-wal","-shm","-journal"]) {
      await assert.rejects(fs.access(legacyPath+suffix),{code:"ENOENT"});
    }
    assert.equal(await fs.stat(legacyPath).then(info=>info.isFile()),true,
      "the original plaintext database remains available for rollback");
    prepared.key.fill(0);
  });
});

test("fresh installation requires recovery-code confirmation before creating an encrypted database", async () => {
  await withTempDirectory(async userDataPath => {
    const dialog = fakeDialog({ responses:[0] });
    const prepared = await prepareEncryptedDatabase({
      userDataPath,
      safeStorage:fakeSafeStorage(),
      dialog
    });
    assert.equal(prepared.databasePath, path.join(userDataPath, "shekh-stock.encrypted.sqlite"));
    assert.equal(prepared.legacyPlaintextPath, null);
    assert.equal(await fs.stat(path.join(userDataPath, "security", "database-key.json")).then(s=>s.isFile()), true);
    assert.equal(await fs.stat(path.join(userDataPath, "security", "database-key-recovery.json")).then(s=>s.isFile()), true);
    assert.equal(await fs.stat(path.join(userDataPath, "security", "recovery-code-confirmed.json")).then(s=>s.isFile()), true);
    assert.equal(dialog.messages.length, 1);
    const shownCode = dialog.messages[0].detail.match(/[A-Za-z0-9_-]{43}/)?.[0];
    assert.ok(shownCode, "a 256-bit recovery code must be shown to the owner");
    const recordText = await fs.readFile(path.join(userDataPath, "security", "database-key-recovery.json"), "utf8");
    assert.equal(recordText.includes(shownCode), false);
    assert.equal(await verifyEncryptedDatabase(prepared.databasePath, prepared.key), false,
      "startup preparation must not silently create an empty database before the owner opens it");
    const opened = openEncryptedDatabase(userDataPath, { key:prepared.key, databasePath:prepared.databasePath });
    assert.equal(opened.schemaVersion,38);
    opened.close();
    prepared.key.fill(0);
  });
});

test("legacy plaintext migration creates encrypted backup and active DB while preserving original bytes", async () => {
  await withTempDirectory(async userDataPath => {
    const legacyPath = path.join(userDataPath, "shekh-stock.sqlite");
    const legacy = openDatabase(userDataPath);
    legacy.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("legacy-proof", "keep-this");
    legacy.db.exec(
      "CREATE TABLE migration_digest_probe (id INTEGER PRIMARY KEY AUTOINCREMENT, text_value TEXT, blob_value BLOB, integer_value INTEGER, real_value REAL, nullable_value TEXT);" +
      "INSERT INTO migration_digest_probe(text_value,blob_value,integer_value,real_value,nullable_value) VALUES ('हिंदी',X'0001FF',9223372036854770000,1.25,NULL);" +
      "CREATE TABLE migration_without_rowid_probe (key_a TEXT, key_b INTEGER, payload BLOB, PRIMARY KEY(key_a,key_b)) WITHOUT ROWID;" +
      "INSERT INTO migration_without_rowid_probe VALUES ('alpha',7,X'00FF');" +
      "CREATE TABLE migration_generated_probe (base_value INTEGER, doubled_value INTEGER GENERATED ALWAYS AS (base_value * 2) STORED);" +
      "INSERT INTO migration_generated_probe(base_value) VALUES (21);"
    );
    legacy.db.prepare("UPDATE sqlite_sequence SET seq=? WHERE name=?").run(9223372036854770000n,"migration_digest_probe");
    legacy.db.pragma("wal_checkpoint(TRUNCATE)");
    legacy.db.pragma("journal_mode = DELETE");
    legacy.close();
    const originalBytes = await fs.readFile(legacyPath);
    const dialog = fakeDialog({ responses:[0,0] });

    const prepared = await prepareEncryptedDatabase({
      userDataPath,
      safeStorage:fakeSafeStorage(),
      dialog
    });
    assert.equal(prepared.legacyPlaintextPath, legacyPath);
    assert.equal(prepared.migrationPreview.schemaVersion,38);
    assert.ok(prepared.preMigrationBackupPath);
    assert.equal(verifyMigrationReceipt(prepared.migrationReceipt,prepared.key),true);
    assert.equal(verifyMigrationReceipt({...prepared.migrationReceipt,sourceSha256:"f".repeat(64)},prepared.key),false);
    assert.equal(prepared.migrationReceipt.preMigrationBackupPath,prepared.preMigrationBackupPath);
    assert.match(prepared.migrationReceipt.preMigrationBackupSha256,/^[a-f0-9]{64}$/i);
    assert.equal(await verifyEncryptedDatabase(prepared.databasePath, prepared.key), true);
    assert.equal(await verifyEncryptedDatabase(prepared.preMigrationBackupPath, prepared.key), true);
    assert.deepEqual(await fs.readFile(legacyPath), originalBytes);

    const opened = openEncryptedDatabase(userDataPath, { key:prepared.key, databasePath:prepared.databasePath });
    assert.equal(opened.db.prepare("SELECT value FROM app_kv WHERE key='legacy-proof'").get().value, "keep-this");
    assert.deepEqual(opened.db.prepare("SELECT text_value,blob_value,real_value,nullable_value FROM migration_digest_probe").get(), {
      text_value:"हिंदी",
      blob_value:Buffer.from([0,1,255]),
      real_value:1.25,
      nullable_value:null
    });
    assert.equal(
      opened.db.prepare("SELECT integer_value FROM migration_digest_probe").safeIntegers(true).get().integer_value,
      9223372036854770000n
    );
    assert.equal(opened.db.prepare("SELECT key_a,key_b,hex(payload) AS payload FROM migration_without_rowid_probe").get().payload,"00FF");
    assert.equal(opened.db.prepare("SELECT base_value,doubled_value FROM migration_generated_probe").get().doubled_value,42);
    assert.equal(
      opened.db.prepare("SELECT seq FROM sqlite_sequence WHERE name='migration_digest_probe'").safeIntegers(true).get().seq,
      9223372036854770000n
    );
    opened.close();
    prepared.key.fill(0);
  });
});


test("plaintext migration opens the original database read-only and preserves its bytes", async () => {
  await withTempDirectory(async userDataPath => {
    const sourcePath = path.join(userDataPath,"legacy.sqlite");
    const destinationPath = path.join(userDataPath,"candidate.encrypted.sqlite");
    const source = openDatabase(userDataPath,{databasePath:sourcePath});
    source.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("read-only-proof","original");
    source.db.pragma("wal_checkpoint(TRUNCATE)");
    source.db.pragma("journal_mode = DELETE");
    source.close();
    const originalBytes = await fs.readFile(sourcePath);
    const key = crypto.randomBytes(32);
    let writeRejected = false;
    const result = await encryptPlaintextDatabaseCopy({
      sourcePath,destinationPath,key,
      onPlaintextSourceOpened:({database})=>{
        assert.throws(
          ()=>database.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("tamper","blocked"),
          error=>error.code==="SQLITE_READONLY"
        );
        writeRejected = true;
      }
    });
    assert.equal(writeRejected,true);
    assert.equal(result.success,true);
    assert.deepEqual(await fs.readFile(sourcePath),originalBytes);
    assert.equal(await verifyEncryptedDatabase(destinationPath,key),true);
    const opened = openEncryptedDatabase(userDataPath,{key,databasePath:destinationPath});
    assert.equal(opened.db.prepare("SELECT value FROM app_kv WHERE key='read-only-proof'").get().value,"original");
    assert.equal(opened.db.prepare("SELECT COUNT(*) AS count FROM app_kv WHERE key='tamper'").get().count,0);
    opened.close();
    key.fill(0);
  });
});

test("startup cleanup removes only UUID-named orphan migration candidates and their sidecars", async () => {
  await withTempDirectory(async userDataPath => {
    const id = crypto.randomUUID();
    const orphan = path.join(userDataPath,"shekh-stock.encrypted.sqlite.migration-candidate-"+id);
    const malformed = path.join(userDataPath,"shekh-stock.encrypted.sqlite.migration-candidate-not-a-uuid");
    const unrelated = path.join(userDataPath,"important-user-file.sqlite");
    await fs.writeFile(orphan,Buffer.from("encrypted-candidate"));
    await fs.writeFile(orphan+"-wal",Buffer.from("orphan wal"));
    await fs.writeFile(malformed,Buffer.from("keep malformed name"));
    await fs.writeFile(unrelated,Buffer.from("keep user file"));
    const removed = await cleanupOrphanedMigrationCandidatesInDirectory(userDataPath);
    assert.equal(removed,1);
    await assert.rejects(fs.access(orphan));
    await assert.rejects(fs.access(orphan+"-wal"));
    assert.equal(await fs.readFile(malformed,"utf8"),"keep malformed name");
    assert.equal(await fs.readFile(unrelated,"utf8"),"keep user file");
  });
});

test("startup keeps the active database usable but blocks legacy removal if its encrypted backup is altered", async () => {
  await withTempDirectory(async userDataPath => {
    const legacyPath = path.join(userDataPath,"shekh-stock.sqlite");
    const legacy = openDatabase(userDataPath);
    legacy.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("backup-hash-proof","kept");
    legacy.db.pragma("wal_checkpoint(TRUNCATE)");
    legacy.db.pragma("journal_mode = DELETE");
    legacy.close();

    const first = await prepareEncryptedDatabase({userDataPath,safeStorage:fakeSafeStorage(),dialog:fakeDialog({responses:[0,0]})});
    const backupPath = first.preMigrationBackupPath;
    const backupBytes = await fs.readFile(backupPath);
    backupBytes[40] ^= 0x01;
    await fs.writeFile(backupPath,backupBytes);
    first.key.fill(0);

    const second = await prepareEncryptedDatabase({userDataPath,safeStorage:fakeSafeStorage(),dialog:fakeDialog()});
    assert.equal(verifyMigrationReceipt(second.migrationReceipt,second.key),true);
    assert.equal(second.preMigrationBackupPath,backupPath);
    assert.equal(await verifyEncryptedDatabase(second.databasePath,second.key),true);
    assert.equal(await verifyEncryptedDatabase(backupPath,second.key),false);
    assert.equal(await fs.stat(legacyPath).then(s=>s.isFile()),true);
    assert.deepEqual(await fs.readFile(backupPath),backupBytes);
    second.key.fill(0);
  });
});

test("disk-full during encrypted database copy removes the partial candidate and preserves the source", async () => {
  await withTempDirectory(async userDataPath => {
    const key = crypto.randomBytes(32);
    const sourcePath = path.join(userDataPath,"source.encrypted.sqlite");
    const destinationPath = path.join(userDataPath,"destination.encrypted.sqlite");
    const source = openEncryptedDatabase(userDataPath,{key,databasePath:sourcePath});
    source.db.prepare("INSERT OR REPLACE INTO app_kv(key,value) VALUES (?,?)").run("disk-full-proof","source");
    source.db.pragma("wal_checkpoint(TRUNCATE)");
    source.db.pragma("journal_mode = DELETE");
    source.close();

    const fileSystem = {
      ...fs,
      async copyFile(_source,_destination){
        await fs.writeFile(_destination,Buffer.from("partial encrypted candidate"));
        const error = new Error("simulated disk full");
        error.code = "ENOSPC";
        throw error;
      }
    };
    await assert.rejects(
      copyEncryptedDatabaseAtomically({sourcePath,destinationPath,key,fileSystem}),
      error=>error.code==="ENOSPC"
    );
    assert.equal(await verifyEncryptedDatabase(sourcePath,key),true);
    await assert.rejects(fs.access(destinationPath));
    const leftovers = (await fs.readdir(userDataPath)).filter(name=>name.includes("destination.encrypted.sqlite.migration-candidate-"));
    assert.deepEqual(leftovers,[]);
    key.fill(0);
  });
});

test("startup reconstructs a missing migration receipt only after matching both databases", async () => {
  await withTempDirectory(async userDataPath => {
    const legacyPath = path.join(userDataPath,"shekh-stock.sqlite");
    const legacy = openDatabase(userDataPath);
    legacy.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("receipt-proof","kept");
    legacy.db.pragma("wal_checkpoint(TRUNCATE)");
    legacy.db.pragma("journal_mode = DELETE");
    legacy.close();

    const first = await prepareEncryptedDatabase({userDataPath,safeStorage:fakeSafeStorage(),dialog:fakeDialog({responses:[0,0]})});
    const receiptPath = path.join(userDataPath,"security","database-encryption-migration.json");
    assert.equal(verifyMigrationReceipt(first.migrationReceipt,first.key),true);
    first.key.fill(0);
    await fs.unlink(receiptPath);

    const second = await prepareEncryptedDatabase({userDataPath,safeStorage:fakeSafeStorage(),dialog:fakeDialog()});
    assert.equal(verifyMigrationReceipt(second.migrationReceipt,second.key),true);
    assert.equal(second.migrationReceipt.legacyDatabasePath,legacyPath);
    assert.equal(second.preMigrationBackupPath,second.migrationReceipt.preMigrationBackupPath);
    assert.equal(await verifyEncryptedDatabase(second.databasePath,second.key),true);
    assert.equal(await verifyEncryptedDatabase(second.preMigrationBackupPath,second.key),true);
    assert.equal(await fs.stat(legacyPath).then(s=>s.isFile()),true);
    second.key.fill(0);
  });
});


test("startup stops when the migration receipt is missing and the two databases differ", async () => {
  await withTempDirectory(async userDataPath => {
    const legacyPath = path.join(userDataPath,"shekh-stock.sqlite");
    const legacy = openDatabase(userDataPath);
    legacy.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("original-proof","original");
    legacy.db.pragma("wal_checkpoint(TRUNCATE)");
    legacy.db.pragma("journal_mode = DELETE");
    legacy.close();

    const first = await prepareEncryptedDatabase({userDataPath,safeStorage:fakeSafeStorage(),dialog:fakeDialog({responses:[0,0]})});
    const encrypted = openEncryptedDatabase(userDataPath,{key:first.key,databasePath:first.databasePath});
    encrypted.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("encrypted-only-proof","newer-data");
    encrypted.db.pragma("wal_checkpoint(TRUNCATE)");
    encrypted.db.pragma("journal_mode = DELETE");
    encrypted.close();
    first.key.fill(0);
    await fs.unlink(path.join(userDataPath,"security","database-encryption-migration.json"));

    await assert.rejects(
      prepareEncryptedDatabase({userDataPath,safeStorage:fakeSafeStorage(),dialog:fakeDialog()}),
      /migration relationship could not be verified/
    );
    assert.equal(await fs.stat(legacyPath).then(s=>s.isFile()),true);
    assert.equal(await fs.stat(path.join(userDataPath,"shekh-stock.encrypted.sqlite")).then(s=>s.isFile()),true);
  });
});

test("corrupted recovery record fails closed without being overwritten", async () => {
  await withTempDirectory(async userDataPath => {
    const key = crypto.randomBytes(32);
    const encryptedPath = path.join(userDataPath,"shekh-stock.encrypted.sqlite");
    const opened = openEncryptedDatabase(userDataPath,{key,databasePath:encryptedPath});
    opened.db.pragma("journal_mode = DELETE");
    opened.close();
    const securityPath = path.join(userDataPath,"security");
    const recoveryRecordPath = path.join(securityPath,"database-key-recovery.json");
    const confirmationPath = path.join(securityPath,"recovery-code-confirmed.json");
    await fs.mkdir(securityPath,{recursive:true});
    const corruptRecord = Buffer.from("{invalid recovery record");
    await fs.writeFile(recoveryRecordPath,corruptRecord);
    await fs.writeFile(confirmationPath,JSON.stringify({version:1,confirmedAt:"2026-01-01T00:00:00.000Z"}));
    const keyStore = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage(),
      keyFilePath:path.join(securityPath,"database-key.json"),
      databaseExists:()=>true
    });
    await keyStore.save(key);

    await assert.rejects(
      prepareEncryptedDatabase({userDataPath,safeStorage:fakeSafeStorage(),dialog:fakeDialog({responses:[1]})}),
      /recovery record is unreadable or corrupt/i
    );
    assert.deepEqual(await fs.readFile(recoveryRecordPath),corruptRecord);
    assert.equal(await verifyEncryptedDatabase(encryptedPath,key),true);
    assert.equal((await fs.readdir(securityPath)).some(name=>name.includes(".pending-")),false);
    key.fill(0);
  });
});

test("startup does not treat a malformed confirmed recovery record as a valid owner recovery backup", async () => {
  await withTempDirectory(async userDataPath => {
    const key = crypto.randomBytes(32);
    const securityPath = path.join(userDataPath, "security");
    const recoveryRecordPath = path.join(securityPath, "database-key-recovery.json");
    const confirmationPath = path.join(securityPath, "recovery-code-confirmed.json");
    await fs.mkdir(securityPath, { recursive:true });
    const malformed = {
      version:1,
      algorithm:"aes-256-gcm",
      salt:"bad",
      nonce:"bad",
      ciphertext:"bad",
      tag:"bad"
    };
    await fs.writeFile(recoveryRecordPath, JSON.stringify(malformed));
    await fs.writeFile(confirmationPath, JSON.stringify({version:1,confirmedAt:"2026-01-01T00:00:00.000Z"}));
    const before = await fs.readFile(recoveryRecordPath);

    await assert.rejects(
      ensureRecoveryCode({key,recoveryRecordPath,confirmationPath,dialog:fakeDialog({responses:[1]})}),
      /was cancelled/i
    );
    assert.deepEqual(await fs.readFile(recoveryRecordPath), before);

    const dialog = fakeDialog({responses:[0]});
    const result = await ensureRecoveryCode({key,recoveryRecordPath,confirmationPath,dialog});
    assert.equal(result.shown,true);
    const repaired = JSON.parse(await fs.readFile(recoveryRecordPath,"utf8"));
    assert.equal(repaired.version,1);
    assert.equal(repaired.algorithm,"aes-256-gcm");
    assert.equal(Buffer.from(repaired.salt,"base64").length,16);
    assert.equal(Buffer.from(repaired.nonce,"base64").length,12);
    assert.equal(Buffer.from(repaired.ciphertext,"base64").length,32);
    assert.equal(Buffer.from(repaired.tag,"base64").length,16);
    assert.equal(dialog.messages.length,1);
    key.fill(0);
  });
});

test("missing DPAPI key is recovered from the separate owner recovery code and re-protected", async () => {
  await withTempDirectory(async userDataPath => {
    const encryptedPath = path.join(userDataPath, "shekh-stock.encrypted.sqlite");
    const key = crypto.randomBytes(32);
    const db = openEncryptedDatabase(userDataPath, { key, databasePath:encryptedPath });
    db.close();

    const securityPath = path.join(userDataPath, "security");
    await fs.mkdir(securityPath, { recursive:true });
    const wrapped = wrapDatabaseKey(key);
    await fs.writeFile(path.join(securityPath, "database-key-recovery.json"), JSON.stringify(wrapped.record));
    await fs.writeFile(path.join(securityPath, "recovery-code-confirmed.json"), JSON.stringify({version:1,confirmedAt:"2026-01-01T00:00:00.000Z"}));
    const recoveryFilePath = path.join(os.tmpdir(), "shekh-stock-recovery-" + crypto.randomUUID() + ".txt");
    await fs.writeFile(recoveryFilePath, wrapped.recoveryCode, "utf8");
    const dialog = fakeDialog({ recoveryFilePath });

    try {
      const prepared = await prepareEncryptedDatabase({
        userDataPath,
        safeStorage:fakeSafeStorage(),
        dialog
      });
      assert.deepEqual(prepared.key, key);
      assert.equal(await fs.stat(path.join(securityPath, "database-key.json")).then(s=>s.isFile()), true);
      assert.equal(await verifyEncryptedDatabase(encryptedPath, prepared.key), true);
      assert.equal(dialog.messages.length, 0);
      prepared.key.fill(0);
    } finally {
      await fs.rm(recoveryFilePath, { force:true });
      key.fill(0);
    }
  });
});



test("production startup recovers an interrupted restore before it can create an empty database", async () => {
  await withTempDirectory(async userDataPath => {
    const key = crypto.randomBytes(32);
    const encryptedPath = path.join(userDataPath, "shekh-stock.encrypted.sqlite");
    const original = openEncryptedDatabase(userDataPath, { key, databasePath:encryptedPath });
    original.db.prepare("INSERT OR REPLACE INTO app_kv(key,value) VALUES (?,?)").run("restore-startup-proof", "preserved");
    original.db.pragma("wal_checkpoint(TRUNCATE)");
    original.db.pragma("journal_mode = DELETE");
    original.close();

    const securityPath = path.join(userDataPath, "security");
    const keyStore = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage(),
      keyFilePath:path.join(securityPath,"database-key.json"),
      databaseExists:() => true
    });
    await keyStore.save(key);
    const wrapped = wrapDatabaseKey(key);
    await fs.mkdir(securityPath,{recursive:true});
    await fs.writeFile(path.join(securityPath,"database-key-recovery.json"),JSON.stringify(wrapped.record));
    await fs.writeFile(path.join(securityPath,"recovery-code-confirmed.json"),JSON.stringify({version:1,confirmedAt:"2026-01-01T00:00:00.000Z"}));

    const restoreId = crypto.randomUUID();
    const stagingDirectory = path.join(userDataPath,".shekh-stock-restore-"+restoreId);
    const stagedPath = path.join(stagingDirectory,path.basename(encryptedPath));
    const replacedPath = encryptedPath+".replaced-"+restoreId;
    const preRestoreBackupPath = path.join(userDataPath,"backups","before-restore-"+restoreId+".sqlite");
    const journalPath = path.join(securityPath,"restore-journal.json");
    await fs.mkdir(stagingDirectory,{recursive:true});
    await fs.rename(encryptedPath,replacedPath);
    await fs.copyFile(replacedPath,stagedPath);
    await fs.mkdir(path.dirname(preRestoreBackupPath),{recursive:true});
    await fs.copyFile(replacedPath,preRestoreBackupPath);
    await writeRestoreJournal({
      journalPath,activePath:encryptedPath,stagingDirectory,stagedPath,replacedPath,preRestoreBackupPath,restoreId,state:"original-moved"
    });

    const dialog = fakeDialog();
    const prepared = await prepareEncryptedDatabase({
      userDataPath,safeStorage:fakeSafeStorage(),dialog
    });
    assert.deepEqual(prepared.key,key);
    assert.equal(await fs.stat(encryptedPath).then(s=>s.isFile()),true);
    assert.equal(await fs.stat(replacedPath).then(s=>s.isFile()).catch(()=>false),false);
    assert.equal(await fs.stat(journalPath).then(s=>s.isFile()).catch(()=>false),false);
    const reopened = openEncryptedDatabase(userDataPath,{key:prepared.key,databasePath:encryptedPath});
    assert.equal(reopened.db.prepare("SELECT value FROM app_kv WHERE key='restore-startup-proof'").get().value,"preserved");
    reopened.close();
    assert.equal(dialog.messages.length,0);
    prepared.key.fill(0);
    key.fill(0);
  });
});

test("recovery code rotation keeps the old record unless the owner confirms the new code", async () => {
  await withTempDirectory(async userDataPath => {
    const key = crypto.randomBytes(32);
    const securityPath = path.join(userDataPath, "security");
    const recoveryRecordPath = path.join(securityPath, "database-key-recovery.json");
    const confirmationPath = path.join(securityPath, "recovery-code-confirmed.json");
    await fs.mkdir(securityPath, { recursive:true });
    const oldWrapped = wrapDatabaseKey(key);
    await fs.writeFile(recoveryRecordPath, JSON.stringify(oldWrapped.record));
    await fs.writeFile(confirmationPath, JSON.stringify({version:1,confirmedAt:"2026-01-01T00:00:00.000Z"}));
    const before = await fs.readFile(recoveryRecordPath);
    await assert.rejects(
      ensureRecoveryCode({
        key,recoveryRecordPath,confirmationPath,dialog:fakeDialog({responses:[1]}),force:true
      }),
      /was cancelled/i
    );
    assert.deepEqual(await fs.readFile(recoveryRecordPath), before);

    const dialog = fakeDialog({responses:[0]});
    const result = await ensureRecoveryCode({key,recoveryRecordPath,confirmationPath,dialog,force:true});
    assert.equal(result.shown, true);
    assert.notDeepEqual(await fs.readFile(recoveryRecordPath), before);
    assert.ok(dialog.messages[0].detail.match(/[A-Za-z0-9_-]{43}/)?.[0]);
    key.fill(0);
  });
});

test("migration cancellation and unknown legacy formats never alter the original database", async () => {
  await withTempDirectory(async userDataPath => {
    const legacyPath = path.join(userDataPath, "shekh-stock.sqlite");
    const legacy = openDatabase(userDataPath);
    legacy.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("legacy-proof", "preserve");
    legacy.close();
    const originalBytes = await fs.readFile(legacyPath);
    const dialog = fakeDialog({ responses:[1] });
    await assert.rejects(
      prepareEncryptedDatabase({ userDataPath, safeStorage:fakeSafeStorage(), dialog }),
      /migration was cancelled/i
    );
    assert.deepEqual(await fs.readFile(legacyPath), originalBytes);
    await assert.rejects(fs.access(path.join(userDataPath, "shekh-stock.encrypted.sqlite")));

    const unknownPath = path.join(userDataPath, "unknown.sqlite");
    await fs.writeFile(unknownPath, "not a database");
    await assert.rejects(
      prepareEncryptedDatabase({
        userDataPath:path.join(userDataPath, "unknown-profile"),
        legacyDatabasePath:unknownPath,
        safeStorage:fakeSafeStorage(),
        dialog:fakeDialog({ responses:[0] })
      }),
      /not a recognized plaintext SQLite file/i
    );
    assert.equal(await fs.readFile(unknownPath, "utf8"), "not a database");
  });
});

test("database key store refuses a symlinked protected-key file", async () => {
  await withTempDirectory(async userDataPath => {
    const keyFilePath = path.join(userDataPath,"security","database-key.json");
    const keyStore = createDatabaseKeyStore({
      safeStorage:fakeSafeStorage(),
      keyFilePath,
      databaseExists:()=>true,
      fileSystem:{
        ...fs,
        async lstat(){ return {isSymbolicLink:()=>true,isFile:()=>false,size:100}; },
        async readFile(){ throw new Error("must not follow a key-file symlink"); }
      }
    });
    await assert.rejects(keyStore.loadOrCreate(),/invalid, linked, or too large/i);
  });
});


test("startup refuses a symlinked pre-migration backup while reconstructing a missing receipt", async () => {
  await withTempDirectory(async userDataPath => {
    const legacyPath = path.join(userDataPath,"shekh-stock.sqlite");
    const legacy = openDatabase(userDataPath);
    legacy.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("startup-backup-link-proof","preserve");
    legacy.db.pragma("wal_checkpoint(TRUNCATE)");
    legacy.db.pragma("journal_mode = DELETE");
    legacy.close();

    const first = await prepareEncryptedDatabase({
      userDataPath,
      safeStorage:fakeSafeStorage(),
      dialog:fakeDialog({responses:[0,0]})
    });
    const backupPath = first.preMigrationBackupPath;
    const externalPath = path.join(userDataPath,"external-encrypted.sqlite");
    const external = openEncryptedDatabase(userDataPath,{key:first.key,databasePath:externalPath});
    external.db.prepare("INSERT INTO app_kv(key,value) VALUES (?,?)").run("external-target","do-not-follow");
    external.db.pragma("wal_checkpoint(TRUNCATE)");
    external.db.pragma("journal_mode = DELETE");
    external.close();
    const externalBytes = await fs.readFile(externalPath);
    first.key.fill(0);

    await fs.unlink(backupPath);
    try {
      await fs.symlink(externalPath,backupPath);
    } catch(error) {
      if(error.code==="EPERM"||error.code==="ENOTSUP") return;
      throw error;
    }
    await fs.unlink(path.join(userDataPath,"security","database-encryption-migration.json"));

    await assert.rejects(
      prepareEncryptedDatabase({userDataPath,safeStorage:fakeSafeStorage(),dialog:fakeDialog()}),
      /regular file.*symbolic link/i
    );
    assert.deepEqual(await fs.readFile(externalPath),externalBytes);
    assert.equal(await fs.lstat(backupPath).then(info=>info.isSymbolicLink()),true);
  });
});


test("database-key recovery refuses a symlinked recovery record before opening the recovery-code picker", async () => {
  await withTempDirectory(async userDataPath => {
    const securityPath = path.join(userDataPath,"security");
    await fs.mkdir(securityPath,{recursive:true});
    const targetPath = path.join(userDataPath,"external-recovery-record.json");
    await fs.writeFile(targetPath,JSON.stringify({version:1,algorithm:"aes-256-gcm"}));
    const recoveryRecordPath = path.join(securityPath,"database-key-recovery.json");
    try { await fs.symlink(targetPath,recoveryRecordPath); }
    catch(error) {
      if(error.code==="EPERM"||error.code==="ENOTSUP") return;
      throw error;
    }
    let pickerOpened = false;
    await assert.rejects(
      recoverDatabaseKey({
        encryptedDatabasePath:path.join(userDataPath,"shekh-stock.encrypted.sqlite"),
        recoveryRecordPath,
        keyStore:{async save(){throw new Error("must not save a key");}},
        dialog:{async showOpenDialog(){pickerOpened=true;return {canceled:true,filePaths:[]};}}
      }),
      /recovery record is unreadable.*symbolic link/i
    );
    assert.equal(pickerOpened,false);
    assert.equal(await fs.readFile(targetPath,"utf8"),JSON.stringify({version:1,algorithm:"aes-256-gcm"}));
    assert.equal(await fs.lstat(recoveryRecordPath).then(info=>info.isSymbolicLink()),true);
  });
});


test("recovery-code setup refuses a symlinked recovery record instead of replacing it", async () => {
  await withTempDirectory(async userDataPath => {
    const securityPath = path.join(userDataPath,"security");
    await fs.mkdir(securityPath,{recursive:true});
    const targetPath = path.join(userDataPath,"external-record.json");
    const targetBytes = Buffer.from(JSON.stringify({version:1,algorithm:"external"}));
    await fs.writeFile(targetPath,targetBytes);
    const recoveryRecordPath = path.join(securityPath,"database-key-recovery.json");
    try { await fs.symlink(targetPath,recoveryRecordPath); }
    catch(error) {
      if(error.code==="EPERM"||error.code==="ENOTSUP") return;
      throw error;
    }
    const dialog = fakeDialog();
    await assert.rejects(
      ensureRecoveryCode({
        key:crypto.randomBytes(32),
        recoveryRecordPath,
        confirmationPath:path.join(securityPath,"recovery-code-confirmed.json"),
        dialog
      }),
      /Security recovery record is unreadable.*symbolic link/i
    );
    assert.equal(dialog.messages.length,0);
    assert.deepEqual(await fs.readFile(targetPath),targetBytes);
    assert.equal(await fs.lstat(recoveryRecordPath).then(info=>info.isSymbolicLink()),true);
    assert.equal((await fs.readdir(securityPath)).some(name=>name.includes(".pending-")),false);
  });
});
