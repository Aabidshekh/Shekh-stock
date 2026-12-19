const fs=require("node:fs/promises");
const path=require("node:path");
const {randomUUID}=require("node:crypto");
const Database=require("better-sqlite3-multiple-ciphers");
const {CIPHER}=require("../security/encrypted-sqlite.cjs");
const {openDatabase}=require("../database/database.cjs");
const {verifySQLiteBackup}=require("./automatic.cjs");
const {writeRestoreJournal,updateRestoreJournal,clearRestoreJournal,renameAndSyncDirectory,syncDirectory}=require("../security/restore-recovery.cjs");
const {encryptPlaintextDatabaseCopy,cleanupOrphanedMigrationStaging}=require("../security/plaintext-migration.cjs");
function inspectBackup(filePath,{key,DatabaseProvider}={}){
 let db;
 try{
  const Provider=DatabaseProvider||Database;
  db=new Provider(filePath,{readonly:true,fileMustExist:true});
  if(key){db.pragma(`cipher = '${CIPHER}'`);db.key(key);db.prepare("SELECT name FROM sqlite_master LIMIT 1").all();}
  const table=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get();
  if(!table)throw new Error("Selected file is not a Shekh Stock database.");
  const version=db.prepare("SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations").get().version;
  if(!Number.isInteger(version)||version<1)throw new Error("Selected backup has no valid Shekh Stock schema version.");
  return version;
 }finally{if(db)db.close();}
}
async function hasPlaintextSQLiteHeader(filePath,fileSystem=fs){
 let handle;
 try{
  handle=await fileSystem.open(filePath,"r");
  const header=Buffer.alloc(16);
  const result=await handle.read(header,0,16,0);
  return result.bytesRead===16&&header.toString("binary")==="SQLite format 3\0";
 }catch(error){if(error.code==="ENOENT")return false;throw error;}
 finally{if(handle)await handle.close();}
}
async function restoreDatabaseFromBackup({
 sourcePath,
 database,
 backupDirectory,
 fileSystem=fs,
 clock=()=>new Date(),
 verifyBackup=verifySQLiteBackup,
 open=openDatabase,
 key,
 DatabaseProvider,
 dialog,
 journalPath
}){
 if(!sourcePath||typeof sourcePath!=="string")throw new Error("Choose a database backup file.");
 if(!database?.databasePath||typeof database.backup!=="function"||typeof database.close!=="function")throw new Error("The active SQLite database is not available.");
 if(!backupDirectory||typeof backupDirectory!=="string")throw new Error("A backup directory is required.");
 const activePath=path.resolve(database.databasePath),source=path.resolve(sourcePath);
 if(source===activePath)throw new Error("The active database cannot be restored over itself.");
 const sourceInfo=await fileSystem.lstat(source).catch(error=>{if(error.code==="ENOENT")throw new Error("Selected backup file was not found.");throw error;});
 if(sourceInfo.isSymbolicLink()||!sourceInfo.isFile())throw new Error("Selected backup path must be a regular file, not a symbolic link or directory.");
 const stamp=clock().toISOString().replace(/[:.]/g,"-");
 let effectiveSource=source,convertedLegacyBackupPath=null;
 if(await verifyBackup(source)!==true){
  if(!Buffer.isBuffer(key)||key.length!==32||!dialog||!(await hasPlaintextSQLiteHeader(source,fileSystem))){
   throw new Error("Selected backup failed SQLite integrity verification or encrypted-key verification.");
  }
  const consent=await dialog.showMessageBox({
   type:"warning",
   title:"Convert a legacy plaintext backup?",
   message:"The selected backup is not encrypted.",
   detail:"Shekh Stock can convert this plaintext SQLite backup into an encrypted backup using the current database key. The original selected file will remain unchanged.",
   buttons:["Convert to encrypted backup","Cancel"],
   defaultId:1,
   cancelId:1,
   noLink:true
  });
  if(consent.response!==0)throw new Error("Legacy backup conversion was cancelled. The selected file was not changed.");
  convertedLegacyBackupPath=path.join(backupDirectory,"converted-legacy-backup-"+stamp+"-"+randomUUID()+".sqlite");
  await cleanupOrphanedMigrationStaging({destinationPath:convertedLegacyBackupPath,fileSystem});
  await encryptPlaintextDatabaseCopy({
   sourcePath:source,
   destinationPath:convertedLegacyBackupPath,
   key,
   fileSystem
  });
  if(await verifyBackup(convertedLegacyBackupPath)!==true)throw new Error("Converted encrypted backup failed verification.");
  effectiveSource=convertedLegacyBackupPath;
 }
 const sourceVersion=inspectBackup(effectiveSource,{key,DatabaseProvider});
 const restoreId=randomUUID();
 const stagingDirectory=path.join(path.dirname(activePath),".shekh-stock-restore-"+restoreId);
 const stagedPath=path.join(stagingDirectory,path.basename(activePath));
 const replacedPath=activePath+".replaced-"+restoreId;
 const activeJournalPath=journalPath||path.join(path.dirname(activePath),"security","restore-journal.json");
 let activeClosed=false,originalMoved=false,restoredInstalled=false,upgradedSchemaVersion=null,preRestoreBackup=null,journalRecord=null;
 try{
  await fileSystem.mkdir(stagingDirectory,{recursive:true});
  await fileSystem.copyFile(effectiveSource,stagedPath);
  if(await verifyBackup(stagedPath)!==true)throw new Error("Staged backup failed SQLite integrity verification.");
  const staged=open(stagingDirectory);
  try{staged.db.pragma("wal_checkpoint(TRUNCATE)");upgradedSchemaVersion=staged.schemaVersion;}finally{staged.close();}
  if(await verifyBackup(stagedPath)!==true)throw new Error("Upgraded restore candidate failed SQLite integrity verification.");
  await fileSystem.mkdir(backupDirectory,{recursive:true});
  preRestoreBackup=path.join(backupDirectory,"before-restore-"+stamp+".sqlite");
  await database.backup(preRestoreBackup);
  if(await verifyBackup(preRestoreBackup)!==true)throw new Error("Safety backup of the current database failed verification. Restore was stopped.");

  journalRecord=await writeRestoreJournal({
   journalPath:activeJournalPath,
   activePath,
   stagingDirectory,
   stagedPath,
   replacedPath,
   preRestoreBackupPath:preRestoreBackup,
   restoreId,
   state:"prepared",
   fileSystem
  });
  database.db.pragma("wal_checkpoint(TRUNCATE)");
  database.close();activeClosed=true;
  await fileSystem.rm(activePath+"-wal",{force:true});await fileSystem.rm(activePath+"-shm",{force:true});
  await syncDirectory(path.dirname(activePath), fileSystem);
  await renameAndSyncDirectory(activePath,replacedPath, fileSystem);originalMoved=true;
  journalRecord=await updateRestoreJournal({journalPath:activeJournalPath,record:journalRecord,state:"original-moved",fileSystem});
  await renameAndSyncDirectory(stagedPath,activePath, fileSystem);restoredInstalled=true;
  journalRecord=await updateRestoreJournal({journalPath:activeJournalPath,record:journalRecord,state:"new-installed",fileSystem});
  if(await verifyBackup(activePath)!==true)throw new Error("Restored database failed final integrity verification.");
  await fileSystem.rm(replacedPath,{force:true});await syncDirectory(path.dirname(activePath), fileSystem);originalMoved=false;
  try { await fileSystem.rm(stagingDirectory,{recursive:true,force:true,maxRetries:10,retryDelay:100}); } catch {}
  await clearRestoreJournal({journalPath:activeJournalPath,fileSystem});
  journalRecord=null;
  return {success:true,sourceVersion,restoredSchemaVersion:upgradedSchemaVersion,preRestoreBackup,convertedLegacyBackupPath,restartRequired:true};
 }catch(error){
  if(restoredInstalled&&originalMoved){try{await fileSystem.rm(activePath,{force:true});}catch{}}
  if(originalMoved){
   try{await renameAndSyncDirectory(replacedPath,activePath, fileSystem);originalMoved=false;}
   catch(rollbackError){
    const fatal=new Error(error.message+" Rollback also failed: "+rollbackError.message+". Preserve "+replacedPath+" and "+(preRestoreBackup||"the available safety backup")+".");
    fatal.restoreRecoveryRequired=true;
    fatal.restartRequired=true;
    throw fatal;
   }
  }
  if(journalRecord&&!originalMoved){
   try{await clearRestoreJournal({journalPath:activeJournalPath,fileSystem});}catch{}
  }
  if(activeClosed){
   error.restartRequired=true;
   error.restoredDatabasePath=activePath;
   error.message+=" The application will reopen the preserved database.";
  }
  try{await fileSystem.rm(stagingDirectory,{recursive:true,force:true,maxRetries:10,retryDelay:100});}catch{}
  throw error;
 }
}

module.exports={restoreDatabaseFromBackup,inspectBackup};