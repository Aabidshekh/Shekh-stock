const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createShopClientConfigStore,validateShopClientConfig}=require("../electron/host/shop-client-config.cjs");

async function withDirectory(fn){const dir=await fs.mkdtemp(path.join(os.tmpdir(),"shekh-shop-client-config-"));try{await fn(dir);}finally{await fs.rm(dir,{recursive:true,force:true});}}
const config={version:1,baseUrl:"https://192.168.1.10:47652",fingerprint:"a".repeat(64),deviceId:"device-1",locationId:"shop-1",label:"Shop 1 Counter PC"};

test("shop client config persists only host identity and paired-device metadata",async()=>{
 await withDirectory(async dir=>{
  const filePath=path.join(dir,"client.json"),store=createShopClientConfigStore({filePath});
  const saved=await store.save(config);
  assert.equal(saved.baseUrl,config.baseUrl);
  const raw=await fs.readFile(filePath,"utf8");
  assert.equal(raw.includes("deviceCredential"),false);
  assert.deepEqual(await store.load(),saved);
  assert.deepEqual(await store.clear(),{success:true,alreadyAbsent:false});
  assert.equal(await store.load(),null);
 });
});

test("shop client config accepts private IPv4 ranges and rejects non-private addresses",()=>{
 for(const host of ["10.0.0.5","192.168.1.10","172.16.0.2","172.31.255.254"]){
  assert.equal(validateShopClientConfig({...config,baseUrl:"https://"+host+":47652"}).baseUrl,"https://"+host+":47652");
 }
 for(const host of ["8.8.8.8","172.15.0.1","172.32.0.1","192.167.1.10","0.0.0.0"]){
  assert.throws(()=>validateShopClientConfig({...config,baseUrl:"https://"+host+":47652"}),/private HTTPS IPv4/);
 }
});

test("shop client config rejects public hosts, non-HTTPS URLs and malformed pins",()=>{
 for(const bad of [
  {...config,baseUrl:"https://8.8.8.8:47652"},
  {...config,baseUrl:"http://192.168.1.10:47652"},
  {...config,baseUrl:"https://192.168.1.10:47652/path"},
  {...config,fingerprint:"bad"},
  {...config,locationId:""}
 ])assert.throws(()=>validateShopClientConfig(bad));
});
