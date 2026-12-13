const fs=require("node:fs/promises");
const path=require("node:path");
const {randomUUID}=require("node:crypto");
const Database=require("better-sqlite3");
const CipherDatabase=require("better-sqlite3-multiple-ciphers");
const {CIPHER}=require("../security/encrypted-sqlite.cjs");
const {openDatabase}=require("../database/database.cjs");
const {verifySQLiteBackup}=require("./automatic.cjs");
const {writeRestoreJournal,updateRestoreJournal,clearRestoreJournal}=require("../security/restore-recovery.cjs");
function inspectBackup(filePath,{key,DatabaseProvider}={}){
 let db;
 try{
  const Provider=DatabaseProvider||(key?CipherDatabase:Database);
  db=new Provider(filePath,{readonly:true,fileMustExist:true});
  if(key){db.pragma(`cipher = '${CIPHER}'`);db.key(key);db.prepare("SELECT name FROM sqlite_master LIMIT 1").all();}
  const table=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'").get();
  if(!table)throw new Error("Selected file is not a Shekh Stock database.");
  const version=db.prepare("SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations").get().version;
  if(!Number.isInteger(version)||version<1)throw new Error("Selected backup has no valid Shekh Stock schema version.");
  return version;
 }finally{if(db)db.close();}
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
 journalPath
}){
 if(!sourcePath||typeof sourcePath!=="string")throw new Error("Choose a database backup file.");
 if(!database?.databasePath||typeof database.backup!=="function"||typeof database.close!=="function")throw new Error("The active SQLite database is not available.");
 if(!backupDirectory||typeof backupDirectory!=="string")throw new Error("A backup directory is required.");
 const activePath=path.resolve(database.databasePath),source=path.resolve(sourcePath);
 if(source===activePath)throw new Error("The active database cannot be restored over itself.");
 if(verifyBackup(source)!==true)throw new Error("Selected backup failed SQLite integrity verification.");
 const sourceVersion=inspectBackup(source,{key,DatabaseProvider}),stamp=clock().toISOString().replace(/[:.]/g,"-");
 const restoreId=randomUUID();
 const stagingDirectory=path.join(path.dirname(activePath),".shekh-stock-restore-"+restoreId);
 const stagedPath=path.join(stagingDirectory,path.basename(activePath));
 const replacedPath=activePath+".replaced-"+restoreId;
 const activeJournalPath=journalPath||path.join(path.dirname(activePath),"security","restore-journal.json");
 let activeClosed=false,originalMoved=false,restoredInstalled=false,upgradedSchemaVersion=null,preRestoreBackup=null,journalRecord=null;
 try{
  await fileSystem.mkdir(stagingDirectory,{recursive:true});
  await fileSystem.copyFile(source,stagedPath);
  if(verifyBackup(stagedPath)!==true)throw new Error("Staged backup failed SQLite integrity verification.");
  const staged=open(stagingDirectory);
  try{staged.db.pragma("wal_checkpoint(TRUNCATE)");upgradedSchemaVersion=staged.schemaVersion;}finally{staged.close();}
  if(verifyBackup(stagedPath)!==true)throw new Error("Upgraded restore candidate failed SQLite integrity verification.");
  await fileSystem.mkdir(backupDirectory,{recursive:true});
  preRestoreBackup=path.join(backupDirectory,"before-restore-"+stamp+".sqlite");
  await database.backup(preRestoreBackup);
  if(verifyBackup(preRestoreBackup)!==true)throw new Error("Safety backup of the current database failed verification. Restore was stopped.");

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
  await fileSystem.rename(activePath,replacedPath);originalMoved=true;
  journalRecord=await updateRestoreJournal({journalPath:activeJournalPath,record:journalRecord,state:"original-moved",fileSystem});
  await fileSystem.rename(stagedPath,activePath);restoredInstalled=true;
  journalRecord=await updateRestoreJournal({journalPath:activeJournalPath,record:journalRecord,state:"new-installed",fileSystem});
  if(verifyBackup(activePath)!==true)throw new Error("Restored database failed final integrity verification.");
  await fileSystem.rm(replacedPath,{force:true});originalMoved=false;
  try { await fileSystem.rm(stagingDirectory,{recursive:true,force:true,maxRetries:10,retryDelay:100}); } catch {}
  await clearRestoreJournal({journalPath:activeJournalPath,fileSystem});
  journalRecord=null;
  return {success:true,sourceVersion,restoredSchemaVersion:upgradedSchemaVersion,preRestoreBackup,restartRequired:true};
 }catch(error){
  if(restoredInstalled&&originalMoved){try{await fileSystem.rm(activePath,{force:true});}catch{}}
  if(originalMoved){
   try{await fileSystem.rename(replacedPath,activePath);originalMoved=false;}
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