const path=require("node:path");
const fs=require("node:fs/promises");
const crypto=require("node:crypto");
const {createDeviceCredentialStore}=require("../security/device-credential-store.cjs");
const {createShopClientConfigStore,validateShopClientConfig}=require("./shop-client-config.cjs");
const {createLanClient,createLanRequest,redeemLanPairingCode}=require("./lan-https-client.cjs");

function createShopClientBootstrap({userDataPath,safeStorage,fileSystem,redeem=redeemLanPairingCode}){
 if(typeof userDataPath!=="string"||!path.isAbsolute(userDataPath))throw new TypeError("An absolute application data directory is required.");
 const securityDirectory=path.join(userDataPath,"security");
 const credentialStore=createDeviceCredentialStore({
  safeStorage,
  filePath:path.join(securityDirectory,"shop-device-credential.json"),
  ...(fileSystem?{fileSystem}:{})
 });
 const configStore=createShopClientConfigStore({
  filePath:path.join(userDataPath,"shop-client-config.json"),
  ...(fileSystem?{fileSystem}:{})
 });
 const pendingFilePath=path.join(userDataPath,"shop-client-pending-requests.json");
 const pendingFs=fileSystem||fs;
 const pendingCommands=new Set(["sale:create","return:create","damage:create","transfer:create","transfer:receive"]);
 const MAX_PENDING_AGE_MS=6*24*60*60*1000;
 // Serialize pending-request read/modify/write operations. Concurrent sale requests
 // must not overwrite one another's idempotency receipts on disk.
 let pendingQueue=Promise.resolve();
 function serializePending(operation){
  const result=pendingQueue.then(operation,operation);
  pendingQueue=result.then(()=>undefined,()=>undefined);
  return result;
 }

 async function pair(input={}){
  const baseUrl=input.baseUrl;
  const fingerprint=input.fingerprint;
  const pairingCode=input.pairingCode;
  const label=input.label;
  const result=await redeem({baseUrl,fingerprint,pairingCode,label});
  if(!result||typeof result.deviceCredential!=="string"||
     typeof result.deviceId!=="string"||typeof result.locationId!=="string"||
     typeof result.label!=="string")throw new Error("The host returned an invalid paired-device response.");
  const config=validateShopClientConfig({
   version:1,baseUrl,fingerprint,
   deviceId:result.deviceId,locationId:result.locationId,
   label:result.label,createdAt:new Date().toISOString()
  });
  try{
   await credentialStore.save(result.deviceCredential);
   await configStore.save(config);
   await serializePending(async()=>{try{await pendingFs.unlink(pendingFilePath);}catch(error){if(error.code!=="ENOENT")throw error;}});
  }catch(error){
   await credentialStore.clear().catch(()=>{});
   await configStore.clear().catch(()=>{});
   throw error;
  }
  return {success:true,deviceId:config.deviceId,locationId:config.locationId,label:config.label,baseUrl:config.baseUrl,fingerprint:config.fingerprint};
 }

 async function load(){
  const config=await configStore.load();
  if(!config)return {paired:false,config:null,client:null};
  const credential=await credentialStore.load();
  if(!credential)return {paired:false,config,client:null};
  return {
   paired:true,
   config,
   client:createLanClient({baseUrl:config.baseUrl,fingerprint:config.fingerprint,deviceCredential:credential})
  };
 }

 async function readPending(){
  let raw;
  try{
   const stat=await pendingFs.lstat(pendingFilePath);
   if(!stat.isFile()||stat.isSymbolicLink()||stat.size>256*1024)throw new Error("Pending shop requests file is invalid or too large.");
   raw=await pendingFs.readFile(pendingFilePath,"utf8");
  }catch(error){if(error.code==="ENOENT")return [];throw error;}
  let outer;try{outer=JSON.parse(raw);}catch{throw new Error("Pending shop requests file is corrupt. No new business command was sent.");}
  if(!outer||outer.version!==1||typeof outer.encrypted!=="string"||outer.encrypted.length>256*1024)throw new Error("Pending shop requests file has an unsupported format.");
  let decrypted;
  try{
   if(await safeStorage.isAsyncEncryptionAvailable()!==true)throw new Error("secure storage unavailable");
   const encrypted=Buffer.from(outer.encrypted,"base64");
   if(!encrypted.length||encrypted.toString("base64")!==outer.encrypted)throw new Error("invalid encrypted record");
   decrypted=await safeStorage.decryptStringAsync(encrypted);
  }catch{throw new Error("Windows could not decrypt pending shop requests. No new business command was sent.");}
  if(!decrypted||typeof decrypted.result!=="string")throw new Error("Pending shop requests could not be decrypted. No new business command was sent.");
  let parsed;try{parsed=JSON.parse(decrypted.result);}catch{throw new Error("Pending shop requests payload is corrupt. No new business command was sent.");}
  if(!Array.isArray(parsed)||parsed.length>500)throw new Error("Pending shop requests file has an unsupported format.");
  for(const record of parsed){
   if(!record||typeof record.requestHash!=="string"||!/^[a-f0-9]{64}$/.test(record.requestHash)||
      typeof record.requestId!=="string"||!/^[a-f0-9-]{16,64}$/i.test(record.requestId)||
      typeof record.createdAt!=="string"||!Number.isFinite(Date.parse(record.createdAt)))throw new Error("Pending shop request record is invalid. No new business command was sent.");
  }
  return parsed;
 }

 async function writePending(records){
  await pendingFs.mkdir(path.dirname(pendingFilePath),{recursive:true});
  const temporary=pendingFilePath+"."+crypto.randomUUID()+".tmp";
  let handle;
  try{
   if(await safeStorage.isAsyncEncryptionAvailable()!==true)throw new Error("Windows secure storage is unavailable for pending shop requests.");
   const encrypted=await safeStorage.encryptStringAsync(JSON.stringify(records));
   if(!Buffer.isBuffer(encrypted)||encrypted.length<16||encrypted.length>128*1024)throw new Error("Windows secure storage returned an invalid pending request record.");
   const outer={version:1,encrypted:encrypted.toString("base64")};
   handle=await pendingFs.open(temporary,"wx",0o600);
   await handle.writeFile(JSON.stringify(outer)+"\n","utf8");
   await handle.sync();
   await handle.close();handle=null;
   await pendingFs.rename(temporary,pendingFilePath);
  }catch(error){
   if(handle){try{await handle.close();}catch{}}
   try{await pendingFs.unlink(temporary);}catch{}
   throw error;
  }
 }

 async function createRequest(command,input={}){
  if(!pendingCommands.has(command))return createLanRequest(command,input);
  const safeInput={...(input&&typeof input==="object"?input:{})};
  delete safeInput.token;
  const requestHash=crypto.createHash("sha256").update(JSON.stringify({command,input:safeInput}),"utf8").digest("hex");
  return serializePending(async()=>{
   const records=await readPending();
   const existing=records.find(record=>record.requestHash===requestHash);
   if(existing){
    if(Date.now()-Date.parse(existing.createdAt)>MAX_PENDING_AGE_MS){
     throw new Error("This shop request has been unresolved for more than six days. Check the host records before creating a new request.");
    }
    return createLanRequest(command,input,existing.requestId);
   }
   if(records.length>=500)throw new Error("There are too many unresolved shop requests. Check the host records before continuing.");
   const requestId=crypto.randomUUID();
   records.push({requestHash,requestId,createdAt:new Date().toISOString()});
   await writePending(records);
   return createLanRequest(command,input,requestId);
  });
 }

 async function completeRequest(requestId){
  return serializePending(async()=>{
   const records=await readPending();
   const next=records.filter(record=>record.requestId!==requestId);
   if(next.length!==records.length)await writePending(next);
   return {success:true};
  });
 }

 async function reset(){
  return serializePending(async()=>{
   await credentialStore.clear();
   await configStore.clear();
   try{await pendingFs.unlink(pendingFilePath);}catch(error){if(error.code!=="ENOENT")throw error;}
   return {success:true};
  });
 }

 return Object.freeze({pair,load,createRequest,completeRequest,reset});
}

module.exports={createShopClientBootstrap};
