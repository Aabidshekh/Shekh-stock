const path=require("node:path");
const {createDeviceCredentialStore}=require("../security/device-credential-store.cjs");
const {createShopClientConfigStore,validateShopClientConfig}=require("./shop-client-config.cjs");
const {createLanClient,redeemLanPairingCode}=require("./lan-https-client.cjs");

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

 async function reset(){
  await credentialStore.clear();
  await configStore.clear();
  return {success:true};
 }

 return Object.freeze({pair,load,reset});
}

module.exports={createShopClientBootstrap};
