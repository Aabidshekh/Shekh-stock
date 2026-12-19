const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createShopClientBootstrap}=require("../electron/host/shop-client-bootstrap.cjs");

function fakeSafeStorage(){
 const prefix="protected-test-record:";
 return {
  async isAsyncEncryptionAvailable(){return true;},
  async encryptStringAsync(value){return Buffer.from(prefix+value);},
  async decryptStringAsync(value){const text=value.toString();if(!text.startsWith(prefix))throw new Error("bad");return {result:text.slice(prefix.length),shouldReEncrypt:false};}
 };
}
async function withDirectory(fn){const dir=await fs.mkdtemp(path.join(os.tmpdir(),"shekh-client-bootstrap-"));try{await fn(dir);}finally{await fs.rm(dir,{recursive:true,force:true});}}

test("shop client bootstrap stores pairing credential only in safeStorage and reloads pinned client",async()=>{
 await withDirectory(async userDataPath=>{
  const bootstrap=createShopClientBootstrap({
   userDataPath,safeStorage:fakeSafeStorage(),
   redeem:async input=>({deviceCredential:"d".repeat(43),deviceId:"device-1",locationId:"shop-1",label:input.label})
  });
  const paired=await bootstrap.pair({baseUrl:"https://192.168.1.10:47652",fingerprint:"a".repeat(64),pairingCode:"p".repeat(43),label:"Shop 1 PC"});
  assert.equal(paired.success,true);
  const raw=await fs.readFile(path.join(userDataPath,"security","shop-device-credential.json"),"utf8");
  assert.equal(raw.includes("d".repeat(43)),false);
  const loaded=await bootstrap.load();
  assert.equal(loaded.paired,true);
  assert.equal(loaded.config.deviceId,"device-1");
  assert.equal(loaded.client.baseUrl,"https://192.168.1.10:47652");
  assert.equal(loaded.client.fingerprint,"a".repeat(64));
  const firstRequest=await bootstrap.createRequest("sale:create",{token:"staff-session-a",sale:{items:[{productId:"p1",quantity:1}],totalMinor:100}});
  const retryRequest=await bootstrap.createRequest("sale:create",{token:"staff-session-b",sale:{items:[{productId:"p1",quantity:1}],totalMinor:100}});
  assert.equal(retryRequest.requestId,firstRequest.requestId);
  const pendingRaw=await fs.readFile(path.join(userDataPath,"shop-client-pending-requests.json"),"utf8");
  assert.equal(pendingRaw.includes(firstRequest.requestId),false);
  await bootstrap.completeRequest(firstRequest.requestId);
  const newIntent=await bootstrap.createRequest("sale:create",{token:"staff-session-b",sale:{items:[{productId:"p1",quantity:1}],totalMinor:100}});
  assert.notEqual(newIntent.requestId,firstRequest.requestId);
  const loginA=await bootstrap.createRequest("auth:login",{username:"staff",password:"secret"});
  const loginB=await bootstrap.createRequest("auth:login",{username:"staff",password:"secret"});
  assert.notEqual(loginA.requestId,loginB.requestId);
  await bootstrap.reset();
  assert.equal((await bootstrap.load()).paired,false);
 });
});

test("shop client bootstrap fails closed if DPAPI storage is unavailable",async()=>{
 await withDirectory(async userDataPath=>{
  const bootstrap=createShopClientBootstrap({
   userDataPath,
   safeStorage:{
    async isAsyncEncryptionAvailable(){return false;},
    async encryptStringAsync(){throw new Error("must not encrypt when unavailable");},
    async decryptStringAsync(){throw new Error("must not decrypt when unavailable");}
   },
   redeem:async input=>({deviceCredential:"d".repeat(43),deviceId:"device-1",locationId:"shop-1",label:input.label})
  });
  await assert.rejects(bootstrap.pair({baseUrl:"https://192.168.1.10:47652",fingerprint:"a".repeat(64),pairingCode:"p".repeat(43),label:"Shop PC"}),/secure credential storage is unavailable/);
  assert.equal(await fs.access(path.join(userDataPath,"shop-client-config.json")).then(()=>true).catch(()=>false),false);
 });
});

test("concurrent shop business requests preserve every pending idempotency receipt",async()=>{
 await withDirectory(async userDataPath=>{
  const storage=fakeSafeStorage();
  const bootstrap=createShopClientBootstrap({
   userDataPath,safeStorage:storage,
   redeem:async input=>({deviceCredential:"d".repeat(43),deviceId:"device-1",locationId:"shop-1",label:input.label})
  });
  await bootstrap.pair({baseUrl:"https://192.168.1.10:47652",fingerprint:"a".repeat(64),pairingCode:"p".repeat(43),label:"Shop PC"});
  const requests=await Promise.all([
   bootstrap.createRequest("sale:create",{token:"staff-session",sale:{items:[{productId:"p1",quantity:1}],totalMinor:100}}),
   bootstrap.createRequest("sale:create",{token:"staff-session",sale:{items:[{productId:"p2",quantity:1}],totalMinor:200}}),
   bootstrap.createRequest("return:create",{token:"staff-session",return:{items:[{productId:"p3",quantity:1}]}})
  ]);
  assert.equal(new Set(requests.map(request=>request.requestId)).size,3);
  const pendingPath=path.join(userDataPath,"shop-client-pending-requests.json");
  const outer=JSON.parse(await fs.readFile(pendingPath,"utf8"));
  const decrypted=await storage.decryptStringAsync(Buffer.from(outer.encrypted,"base64"));
  const records=JSON.parse(decrypted.result);
  assert.equal(records.length,3);
  assert.deepEqual(new Set(records.map(record=>record.requestId)),new Set(requests.map(request=>request.requestId)));
  await bootstrap.completeRequest(requests[0].requestId);
  const afterCompleteOuter=JSON.parse(await fs.readFile(pendingPath,"utf8"));
  const afterComplete=JSON.parse((await storage.decryptStringAsync(Buffer.from(afterCompleteOuter.encrypted,"base64"))).result);
  assert.equal(afterComplete.length,2);
  assert.equal(afterComplete.some(record=>record.requestId===requests[0].requestId),false);
  assert.equal(afterComplete.some(record=>record.requestId===requests[1].requestId),true);
  assert.equal(afterComplete.some(record=>record.requestId===requests[2].requestId),true);
 });
});

test("shop client pending-request queue recovers after a failed file write",async()=>{
 await withDirectory(async userDataPath=>{
  const pendingPath=path.join(userDataPath,"shop-client-pending-requests.json");
  let failNextPendingWrite=true;
  const fileSystem={
   async mkdir(...args){return fs.mkdir(...args);},
   async open(file,...args){
    if(typeof file==="string"&&file.startsWith(pendingPath+".")&&failNextPendingWrite){failNextPendingWrite=false;throw new Error("simulated pending-file write failure");}
    return fs.open(file,...args);
   },
   async rename(...args){return fs.rename(...args);},
   async unlink(...args){return fs.unlink(...args);},
   async lstat(...args){return fs.lstat(...args);},
   async readFile(...args){return fs.readFile(...args);}
  };
  const bootstrap=createShopClientBootstrap({
   userDataPath,safeStorage:fakeSafeStorage(),fileSystem,
   redeem:async input=>({deviceCredential:"d".repeat(43),deviceId:"device-1",locationId:"shop-1",label:input.label})
  });
  await bootstrap.pair({baseUrl:"https://192.168.1.10:47652",fingerprint:"a".repeat(64),pairingCode:"p".repeat(43),label:"Shop PC"});
  const sale={items:[{productId:"p1",quantity:1}],totalMinor:100};
  await assert.rejects(bootstrap.createRequest("sale:create",{token:"staff-session",sale}),/simulated pending-file write failure/);
  const recovered=await bootstrap.createRequest("sale:create",{token:"staff-session",sale});
  assert.match(recovered.requestId,/^[a-f0-9-]{36}$/i);
  const retry=await bootstrap.createRequest("sale:create",{token:"another-session",sale});
  assert.equal(retry.requestId,recovered.requestId);
  const outer=JSON.parse(await fs.readFile(pendingPath,"utf8"));
  const decrypted=await fakeSafeStorage().decryptStringAsync(Buffer.from(outer.encrypted,"base64"));
  const records=JSON.parse(decrypted.result);
  assert.equal(records.length,1);
  assert.equal(records[0].requestId,recovered.requestId);
 });
});
