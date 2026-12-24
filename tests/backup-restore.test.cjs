const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const fsSync=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {openDatabase,openEncryptedDatabase}=require("../electron/database/database.cjs");
const {verifyEncryptedDatabase}=require("../electron/security/encrypted-sqlite.cjs");
const crypto=require("node:crypto");
const {restoreDatabaseFromBackup,inspectBackup}=require("../electron/backup/restore.cjs");
const {verifySQLiteBackup,createAutomaticBackupService,cleanupOrphanedBackupTemporaries,quarantineLegacyPlaintextBackups}=require("../electron/backup/automatic.cjs");
async function temp(){return fs.mkdtemp(path.join(os.tmpdir(),"shekh-stock-restore-"))}
test("restore verifies, backs up and atomically replaces the active database",async()=>{
 const root=await temp(),activeDir=path.join(root,"active"),backupDir=path.join(root,"backups"),sourceDir=path.join(root,"source");
 const active=openDatabase(activeDir),source=openDatabase(sourceDir);
 active.db.prepare("INSERT INTO app_kv(key,value) VALUES ('restore-check','old')").run();
 source.db.prepare("INSERT INTO app_kv(key,value) VALUES ('restore-check','new')").run();
 const sourcePath=path.join(root,"selected.sqlite");await source.backup(sourcePath);source.close();
 assert.equal(inspectBackup(sourcePath),40);
 const result=await restoreDatabaseFromBackup({sourcePath,database:active,backupDirectory:backupDir});
 assert.equal(result.success,true);assert.equal(result.restartRequired,true);assert.equal(verifySQLiteBackup(result.preRestoreBackup),true);
 const restored=openDatabase(activeDir);
 assert.equal(restored.db.prepare("SELECT value FROM app_kv WHERE key='restore-check'").get().value,"new");
 restored.close();await fs.rm(root,{recursive:true,force:true});
});
test("invalid restore source leaves active database open and unchanged",async()=>{
 const root=await temp(),activeDir=path.join(root,"active"),backupDir=path.join(root,"backups"),active=openDatabase(activeDir);
 active.db.prepare("INSERT INTO app_kv(key,value) VALUES ('restore-check','keep')").run();
 const bad=path.join(root,"bad.sqlite");await fs.writeFile(bad,"not sqlite");
 await assert.rejects(restoreDatabaseFromBackup({sourcePath:bad,database:active,backupDirectory:backupDir}),/integrity verification/);
 assert.equal(active.db.open,true);assert.equal(active.db.prepare("SELECT value FROM app_kv WHERE key='restore-check'").get().value,"keep");
 active.close();await fs.rm(root,{recursive:true,force:true});
});
test("newer backup schema is rejected before closing active database",async()=>{
 const root=await temp(),activeDir=path.join(root,"active"),sourceDir=path.join(root,"source"),backupDir=path.join(root,"backups");
 const active=openDatabase(activeDir),source=openDatabase(sourceDir);
 source.db.prepare("INSERT INTO schema_migrations(version) VALUES (99)").run();
 const newer=path.join(root,"newer.sqlite");await source.backup(newer);source.close();
 await assert.rejects(restoreDatabaseFromBackup({sourcePath:newer,database:active,backupDirectory:backupDir}),/newer Shekh Stock version/);
 assert.equal(active.db.open,true);active.close();await fs.rm(root,{recursive:true,force:true});
});
test("restore upgrades an older supported backup schema through the current version before activation",async()=>{
 const root=await temp(),activeDir=path.join(root,"active"),sourceDir=path.join(root,"old-source"),backupDir=path.join(root,"backups");
 const active=openDatabase(activeDir),legacyDir=await fs.mkdir(sourceDir,{recursive:true}).then(()=>sourceDir);
 const legacyFile=path.join(legacyDir,"shekh-stock.sqlite"),legacy=new (require("better-sqlite3-multiple-ciphers"))(legacyFile);
 legacy.pragma("foreign_keys = ON");
 legacy.exec("CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
 legacy.exec(fsSync.readFileSync(path.join(__dirname,"../electron/database/schema.sql"),"utf8"));
 legacy.prepare("INSERT INTO schema_migrations(version) VALUES (1)").run();
 const names={2:"batches_and_immutability",3:"persistent_app_storage",4:"returns_and_damage",5:"transfer_batch_cost"};
 for(const version of [2,3,4,5]){
  legacy.exec(fsSync.readFileSync(path.join(__dirname,"../electron/database/migrations/00"+version+"_"+names[version]+".sql"),"utf8"));
  legacy.prepare("INSERT INTO schema_migrations(version) VALUES (?)").run(version);
 }
 legacy.prepare("INSERT INTO app_kv(key,value) VALUES ('old-backup-value','preserved')").run();legacy.close();
 const result=await restoreDatabaseFromBackup({sourcePath:legacyFile,database:active,backupDirectory:backupDir});
 assert.equal(result.sourceVersion,5);assert.equal(result.restoredSchemaVersion,40);
 const restored=openDatabase(activeDir);
 assert.equal(restored.db.prepare("SELECT value FROM app_kv WHERE key='old-backup-value'").get().value,"preserved");
 restored.close();await fs.rm(root,{recursive:true,force:true});
});

test("restore rolls back to the original database if activation of the verified backup fails",async()=>{
 const root=await temp(),activeDir=path.join(root,"active"),sourceDir=path.join(root,"source"),backupDir=path.join(root,"backups");
 const active=openDatabase(activeDir),source=openDatabase(sourceDir);
 active.db.prepare("INSERT INTO app_kv(key,value) VALUES ('restore-check','original')").run();
 source.db.prepare("INSERT INTO app_kv(key,value) VALUES ('restore-check','replacement')").run();
 const sourcePath=path.join(root,"selected.sqlite");await source.backup(sourcePath);source.close();
 let failed=false;
 const injectedFs={...fs,rename:async(from,to)=>{
  if(path.resolve(to)===active.databasePath&&!String(from).includes(".replaced-")&&!failed){failed=true;throw new Error("simulated activation failure");}
  return fs.rename(from,to);
 }};
 await assert.rejects(restoreDatabaseFromBackup({sourcePath,database:active,backupDirectory:backupDir,fileSystem:injectedFs}),/simulated activation failure.*reopen the preserved database/i);
 assert.equal(failed,true);
 const reopened=openDatabase(activeDir);
 assert.equal(reopened.db.prepare("SELECT value FROM app_kv WHERE key='restore-check'").get().value,"original");
 assert.equal(verifySQLiteBackup(path.join(backupDir,(await fs.readdir(backupDir)).find(name=>name.startsWith("before-restore-")))),true);
 reopened.close();await fs.rm(root,{recursive:true,force:true});
});


test("restore stops before closing the active database when its safety backup cannot be verified",async()=>{
 const root=await temp(),activeDir=path.join(root,"active"),sourceDir=path.join(root,"source"),backupDir=path.join(root,"backups");
 const active=openDatabase(activeDir),source=openDatabase(sourceDir);
 active.db.prepare("INSERT INTO app_kv(key,value) VALUES ('restore-check','keep-active')").run();
 source.db.prepare("INSERT INTO app_kv(key,value) VALUES ('restore-check','replacement')").run();
 const sourcePath=path.join(root,"selected.sqlite");await source.backup(sourcePath);source.close();
 let verification=0;
 const verifyBackup=filePath=>++verification===4?false:verifySQLiteBackup(filePath);
 await assert.rejects(restoreDatabaseFromBackup({sourcePath,database:active,backupDirectory:backupDir,verifyBackup}),/Safety backup.*failed verification/);
 assert.equal(verification,4);
 assert.equal(active.db.open,true);
 assert.equal(active.db.prepare("SELECT value FROM app_kv WHERE key='restore-check'").get().value,"keep-active");
 active.close();await fs.rm(root,{recursive:true,force:true});
});

test("SQLite backup verification rejects foreign-key violations even when quick_check passes",async()=>{
 const root=await temp(),filePath=path.join(root,"orphaned.sqlite");
 const Database=require("better-sqlite3-multiple-ciphers"),db=new Database(filePath);
 db.pragma("foreign_keys = OFF");
 db.exec("CREATE TABLE parent(id INTEGER PRIMARY KEY); CREATE TABLE child(parent_id INTEGER REFERENCES parent(id)); INSERT INTO child(parent_id) VALUES (404);");
 db.close();
 const check=new Database(filePath,{readonly:true,fileMustExist:true});
 assert.deepEqual(check.pragma("quick_check"),[{quick_check:"ok"}]);
 assert.equal(check.pragma("foreign_key_check").length,1);
 check.close();
 assert.equal(verifySQLiteBackup(filePath),false);
 await fs.rm(root,{recursive:true,force:true});
});

test("automatic backup filenames follow the Asia/Kolkata calendar day",async()=>{
 const root=await temp(),backupDir=path.join(root,"automatic");
 const service=createAutomaticBackupService({
  database:{backup:async filePath=>fs.writeFile(filePath,"verified snapshot")},
  backupDirectory:backupDir,
  clock:()=>new Date("2026-12-08T20:00:00.000Z"),
  verifyBackup:async()=>true
 });
 const result=await service.runIfDue();
 assert.equal(path.basename(result.filePath),"automatic-2026-12-09.sqlite");
 assert.equal(result.retained,1);
 const status=await service.getStatus();
 assert.equal(status.latestBackup.date,"2026-12-09");
 const second=await service.runIfDue();
 assert.equal(second.skipped,true);
 await fs.rm(root,{recursive:true,force:true});
});


test("automatic backup failure removes partial files and never publishes an unverified snapshot",async()=>{
 const root=await temp(),backupDir=path.join(root,"backups");
 const service=createAutomaticBackupService({
  database:{backup:async filePath=>fs.writeFile(filePath,"broken snapshot")},
  backupDirectory:backupDir,
  clock:()=>new Date("2026-12-18T06:00:00.000Z"),
  verifyBackup:async()=>false
 });
 await assert.rejects(service.runIfDue(),/integrity verification/i);
 const names=await fs.readdir(backupDir);
 assert.deepEqual(names,[]);
 const status=await service.getStatus();
 assert.equal(status.latestBackup,null);
 assert.match(status.lastError,/integrity verification/i);
 await fs.rm(root,{recursive:true,force:true});
});

test("automatic backup quarantines a corrupt same-day snapshot before publishing a verified replacement",async()=>{
 const root=await temp(),backupDir=path.join(root,"backups");
 await fs.mkdir(backupDir);
 const today=path.join(backupDir,"automatic-2026-12-18.sqlite");
 await fs.writeFile(today,"corrupt snapshot");
 const service=createAutomaticBackupService({
  database:{backup:async filePath=>fs.writeFile(filePath,"verified snapshot")},
  backupDirectory:backupDir,
  clock:()=>new Date("2026-12-18T06:00:00.000Z"),
  verifyBackup:async filePath=>(await fs.readFile(filePath,"utf8"))==="verified snapshot"
 });
 const result=await service.runIfDue();
 assert.equal(result.skipped,false);
 assert.equal(await fs.readFile(today,"utf8"),"verified snapshot");
 const names=await fs.readdir(backupDir);
 assert.equal(names.filter(name=>name.includes(".corrupt-")).length,1);
 assert.equal(names.filter(name=>name==="automatic-2026-12-18.sqlite").length,1);
 await fs.rm(root,{recursive:true,force:true});
});

test("automatic backup retains older snapshots when Windows directory flush is unsupported",async()=>{
 const root=await temp(),backupDir=path.join(root,"backups");
 await fs.mkdir(backupDir);
 const older=path.join(backupDir,"automatic-2026-12-01.sqlite");
 await fs.writeFile(older,"older verified snapshot");
 const injectedFs={...fs,open:async(filePath,...args)=>{
  if(path.resolve(String(filePath))===path.resolve(backupDir)){
   const error=new Error("Directory handle flush is unsupported");
   error.code="EINVAL";
   throw error;
  }
  return fs.open(filePath,...args);
 }};
 const service=createAutomaticBackupService({
  database:{backup:async filePath=>fs.writeFile(filePath,"new verified snapshot")},
  backupDirectory:backupDir,
  retentionDays:1,
  fileSystem:injectedFs,
  clock:()=>new Date("2026-12-18T06:00:00.000Z"),
  verifyBackup:async()=>true
 });
 const result=await service.runIfDue();
 assert.match(result.durabilityWarning,/power-loss durability/i);
 assert.equal(await fs.readFile(older,"utf8"),"older verified snapshot");
 assert.equal(await fs.readFile(path.join(backupDir,"automatic-2026-12-18.sqlite"),"utf8"),"new verified snapshot");
 assert.equal(result.retained,2);
 await fs.rm(root,{recursive:true,force:true});
});


test("startup cleanup removes only interrupted encrypted backup temporary files",async()=>{
 const root=await temp();
 const names=[
  "automatic-2026-12-14.sqlite.partial",
  "automatic-2026-12-14.sqlite.partial.partial-550e8400-e29b-41d4-a716-446655440000",
  "before-import-2026-12-14.sqlite.partial-550e8400-e29b-41d4-a716-446655440001",
  "keep-this.sqlite",
  "automatic-2026-12-14.sqlite"
 ];
 for(const name of names)await fs.writeFile(path.join(root,name),"fixture");
 const removed=await cleanupOrphanedBackupTemporaries(root);
 assert.equal(removed,3);
 for(const name of names.slice(0,3))await assert.rejects(fs.access(path.join(root,name)));
 for(const name of names.slice(3))assert.equal(await fs.readFile(path.join(root,name),"utf8"),"fixture");
 await fs.rm(root,{recursive:true,force:true});
});



test("encrypted production restore verifies the key, stages the encrypted file and preserves rollback safety",async()=>{
 const root=await temp(),activeDir=path.join(root,"active"),sourceDir=path.join(root,"source"),backupDir=path.join(root,"backups");
 const key=crypto.randomBytes(32);
 const active=openEncryptedDatabase(activeDir,{key});
 const source=openEncryptedDatabase(sourceDir,{key});
 active.db.prepare("INSERT INTO app_kv(key,value) VALUES ('encrypted-restore-proof','before')").run();
 source.db.prepare("INSERT INTO app_kv(key,value) VALUES ('encrypted-restore-proof','restored')").run();
 const sourcePath=path.join(root,"encrypted-selected.sqlite");
 await source.backup(sourcePath);
 source.close();
 const verifyBackup=filePath=>verifyEncryptedDatabase(filePath,key);
 assert.equal(verifyBackup(sourcePath),true);
 const wrongKey=crypto.randomBytes(32);
 assert.equal(verifyEncryptedDatabase(sourcePath,wrongKey),false);
 wrongKey.fill(0);
 const result=await restoreDatabaseFromBackup({
  sourcePath,
  database:active,
  backupDirectory:backupDir,
  key,
  verifyBackup,
  open:directory=>openEncryptedDatabase(directory,{key,databasePath:path.join(directory,path.basename(active.databasePath))})
 });
 assert.equal(result.success,true);
 assert.equal(result.restartRequired,true);
 assert.equal(result.restoredSchemaVersion,40);
 assert.equal(verifyBackup(result.preRestoreBackup),true);
 const restored=openEncryptedDatabase(activeDir,{key});
 assert.equal(restored.db.prepare("SELECT value FROM app_kv WHERE key='encrypted-restore-proof'").get().value,"restored");
 restored.close();
 key.fill(0);
 await fs.rm(root,{recursive:true,force:true});
});


test("automatic backup refuses a symbolic-link backup directory before writing",async()=>{
 const root=await temp(),backupDir=path.join(root,"linked-backups");
 await fs.mkdir(backupDir);
 const linkedInfo={isSymbolicLink:()=>true,isDirectory:()=>false,isFile:()=>false};
 const injectedFs={...fs,lstat:async filePath=>{
  if(path.resolve(filePath)===path.resolve(backupDir))return linkedInfo;
  return fs.lstat(filePath);
 }};
 let writes=0;
 const service=createAutomaticBackupService({
  database:{backup:async()=>{writes++;}},
  backupDirectory:path.join(root,"initial"),
  fileSystem:injectedFs,
  verifyBackup:async()=>true
 });
 await assert.rejects(service.configure({directory:backupDir,retentionDays:30}),/symbolic link|directory path contains|real directory/i);
 assert.equal(writes,0);
 assert.notEqual((await service.getStatus()).backupDirectory,path.resolve(backupDir));
 await fs.rm(root,{recursive:true,force:true});
});

test("automatic backup status retains preflight cleanup errors",async()=>{
 const root=await temp(),backupDir=path.join(root,"backups");
 await fs.mkdir(backupDir);
 const orphan=path.join(backupDir,"automatic-2026-12-18.sqlite.partial");
 await fs.writeFile(orphan,"interrupted backup");
 const injectedFs={
  ...fs,
  async unlink(filePath){
   if(path.resolve(filePath)===path.resolve(orphan)){const error=new Error("Backup cleanup permission denied");error.code="EACCES";throw error;}
   return fs.unlink(filePath);
  }
 };
 const service=createAutomaticBackupService({
  database:{backup:async()=>{throw new Error("SQLite backup should not start");}},
  backupDirectory:backupDir,
  fileSystem:injectedFs,
  verifyBackup:async()=>true
 });
 await assert.rejects(service.runIfDue(),/cleanup permission denied/i);
 const status=await service.getStatus();
 assert.match(status.lastError,/cleanup permission denied/i);
 await fs.rm(root,{recursive:true,force:true});
});

test("automatic backup refuses a pre-existing temporary symlink before invoking SQLite backup",async()=>{
 const root=await temp(),backupDir=path.join(root,"backups");
 await fs.mkdir(backupDir);
 const linkedInfo={isSymbolicLink:()=>true,isDirectory:()=>false,isFile:()=>false};
 let writes=0,checkedTemporary=false;
 const injectedFs={...fs,lstat:async filePath=>{
  if(String(filePath).includes(".sqlite.partial-")){
   checkedTemporary=true;
   return linkedInfo;
  }
  return fs.lstat(filePath);
 }};
 const service=createAutomaticBackupService({
  database:{backup:async()=>{writes++;}},
  backupDirectory:backupDir,
  fileSystem:injectedFs,
  verifyBackup:async()=>true
 });
 await assert.rejects(service.runIfDue(),/temporary path already exists/i);
 assert.equal(checkedTemporary,true);
 assert.equal(writes,0);
 await fs.rm(root,{recursive:true,force:true});
});

test("automatic backup cleanup never revisits the constructor folder after the Owner changes destination",async()=>{
 const root=await temp(),initialDir=path.join(root,"initial-backups"),activeDir=path.join(root,"active-backups");
 await fs.mkdir(initialDir,{recursive:true});
 let readsOfFormerDirectory=0;
 const fileSystem={
  ...fs,
  async readdir(directory,...args){
   if(path.resolve(directory)===path.resolve(initialDir))readsOfFormerDirectory++;
   return fs.readdir(directory,...args);
  }
 };
 const service=createAutomaticBackupService({
  database:{backup:async filePath=>fs.writeFile(filePath,"verified backup fixture")},
  backupDirectory:initialDir,
  fileSystem,
  verifyBackup:async()=>true
 });
 await service.configure({directory:activeDir,retentionDays:30});
 const result=await service.runIfDue();
 assert.equal(result.skipped,false);
 assert.equal(readsOfFormerDirectory,0,"only the currently selected backup directory may be scanned or cleaned");
 assert.equal(await fs.readFile(result.filePath,"utf8"),"verified backup fixture");
 await fs.rm(root,{recursive:true,force:true});
});

test("legacy plaintext quarantine refuses a symlinked backup directory without touching its target",async()=>{
 const root=await temp(),targetDir=path.join(root,"unrelated"),linkedDir=path.join(root,"backup-link");
 await fs.mkdir(targetDir,{recursive:true});
 const targetFile=path.join(targetDir,"customer.sqlite");
 await fs.writeFile(targetFile,"SQLite format 3\\0"+ "unrelated backup data");
 const linkedInfo={isSymbolicLink:()=>true,isDirectory:()=>false,isFile:()=>false};
 const injectedFs={
  ...fs,
  async lstat(filePath){
   if(path.resolve(filePath)===path.resolve(linkedDir))return linkedInfo;
   return fs.lstat(filePath);
  }
 };
 await assert.rejects(
  quarantineLegacyPlaintextBackups([linkedDir],{fileSystem:injectedFs}),
  /symbolic link or non-directory/i
 );
 assert.equal(await fs.readFile(targetFile,"utf8"),"SQLite format 3\\0unrelated backup data");
 await fs.rm(root,{recursive:true,force:true});
});
