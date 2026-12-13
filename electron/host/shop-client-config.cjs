const fs=require("node:fs/promises");
const path=require("node:path");
const crypto=require("node:crypto");

const CONFIG_VERSION=1;
const MAX_CONFIG_BYTES=16*1024;

function validateShopClientConfig(value){
 if(!value||typeof value!=="object"||Array.isArray(value)||value.version!==CONFIG_VERSION)throw new Error("Shop client configuration has an unsupported format.");
 const url=new URL(value.baseUrl);
 const host=url.hostname.replace(/^\\[|\\]$/g,"");
 const octets=host.split(".").map(Number);
 const privateIp=/^\\d{1,3}(?:\\.\\d{1,3}){3}$/.test(host)&&octets.every(x=>Number.isInteger(x)&&x>=0&&x<=255)&&(
  octets[0]===10||(octets[0]===192&&octets[1]===168)||(octets[0]===172&&octets[1]>=16&&octets[1]<=31)
 );
 if(url.protocol!=="https:"||!privateIp||Number(url.port)!==47652||url.username||url.password||url.search||url.hash||(url.pathname!=="/"&&url.pathname!==""))throw new Error("Shop client host must be a private HTTPS IPv4 address on port 47652.");
 const fingerprint=typeof value.fingerprint==="string"?value.fingerprint.replace(/:/g,"").toLowerCase():"";
 if(!/^[a-f0-9]{64}$/.test(fingerprint))throw new Error("Shop client TLS fingerprint is invalid.");
 for(const field of ["deviceId","locationId","label"]){
  if(typeof value[field]!=="string"||!value[field].trim()||value[field].length>128)throw new Error("Shop client configuration is missing "+field+".");
 }
 return {
  version:CONFIG_VERSION,
  baseUrl:url.origin,
  fingerprint,
  deviceId:value.deviceId,
  locationId:value.locationId,
  label:value.label,
  createdAt:typeof value.createdAt==="string"?value.createdAt:new Date().toISOString()
 };
}

function createShopClientConfigStore({filePath,fileSystem=fs}){
 if(typeof filePath!=="string"||!path.isAbsolute(filePath))throw new TypeError("An absolute shop client configuration path is required.");
 async function save(value){
  const config=validateShopClientConfig(value);
  await fileSystem.mkdir(path.dirname(filePath),{recursive:true});
  const temporary=filePath+"."+crypto.randomUUID()+".tmp";
  let handle;
  try{
   handle=await fileSystem.open(temporary,"wx",0o600);
   await handle.writeFile(JSON.stringify(config)+"\n","utf8");
   await handle.sync();
   await handle.close();handle=null;
   await fileSystem.rename(temporary,filePath);
  }catch(error){
   if(handle){try{await handle.close();}catch{}}
   try{await fileSystem.unlink(temporary);}catch{}
   throw error;
  }
  return config;
 }
 async function load(){
  let raw;
  try{
   const stat=await fileSystem.lstat(filePath);
   if(!stat.isFile()||stat.isSymbolicLink()||stat.size<1||stat.size>MAX_CONFIG_BYTES)throw new Error("Shop client configuration file is invalid or too large.");
   raw=await fileSystem.readFile(filePath,"utf8");
  }catch(error){if(error.code==="ENOENT")return null;throw error;}
  let parsed;try{parsed=JSON.parse(raw);}catch{throw new Error("Shop client configuration file is corrupt.");}
  return validateShopClientConfig(parsed);
 }
 async function clear(){
  try{await fileSystem.unlink(filePath);return {success:true,alreadyAbsent:false};}
  catch(error){if(error.code==="ENOENT")return {success:true,alreadyAbsent:true};throw error;}
 }
 return Object.freeze({save,load,clear});
}

module.exports={createShopClientConfigStore,validateShopClientConfig,CONFIG_VERSION,MAX_CONFIG_BYTES};
