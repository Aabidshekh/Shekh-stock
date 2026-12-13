const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {createLanTlsIdentityStore}=require("../electron/security/lan-tls-identity.cjs");
const {createLanHttpsServer,isPrivateIpv4}=require("../electron/host/lan-https-server.cjs");
const {createLanClient,createLanRequest,redeemLanPairingCode}=require("../electron/host/lan-https-client.cjs");

function safeStorage(){
 return {
  async isAsyncEncryptionAvailable(){return true;},
  async encryptStringAsync(value){return Buffer.from("safe:"+value);},
  async decryptStringAsync(value){return {result:value.toString().slice(5),shouldReEncrypt:false};}
 };
}
async function withDirectory(fn){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"shekh-lan-transport-"));
 try{await fn(dir);}finally{await fs.rm(dir,{recursive:true,force:true});}
}
function listen(server){return server.start();}

test("LAN HTTPS transport verifies pinned TLS certificate before dispatching paired commands",async()=>{
 await withDirectory(async dir=>{
  const identity=await createLanTlsIdentityStore({safeStorage:safeStorage(),filePath:path.join(dir,"identity.json")}).getOrCreate();
  const received=[];
  const used=new Set();
  const server=createLanHttpsServer({
   key:identity.privateKey,cert:identity.certificate,host:"127.0.0.1",port:0,allowLoopback:true,
   redeemPairingCode:async input=>({deviceCredential:"p".repeat(43),deviceId:"paired-new",locationId:"shop-1",label:input.label}),
   authenticateDevice:async credential=>{
    if(credential!=="d".repeat(43))throw new Error("revoked");
    return {deviceId:"device-1",locationId:"shop-1"};
   },
   consumeRequestId:async ({deviceId,requestId})=>{
    const key=deviceId+":"+requestId;
    if(used.has(key))throw new Error("replay");
    used.add(key);
   },
   adapter:{async dispatch(envelope,credential){received.push({envelope,credential});return {ok:"from-host",locationId:"shop-1"};}}
  });
  try{
   const address=await listen(server);
   const client=createLanClient({
    baseUrl:"https://127.0.0.1:"+address.port,
    fingerprint:identity.fingerprint,
    deviceCredential:"d".repeat(43),
    allowLoopback:true
   });
   const envelope=createLanRequest("sale:create",{token:"staff-session",sale:{items:[]}});
   assert.deepEqual(await client.dispatch(envelope),{ok:"from-host",locationId:"shop-1"});
   assert.equal(received.length,1);
   assert.equal(received[0].credential,"d".repeat(43));
   await assert.rejects(client.dispatch(envelope),/already received/);
   assert.equal(received.length,1);
  }finally{await server.close();}
 });
});

test("LAN HTTPS client blocks a wrong host fingerprint before sending the credential",async()=>{
 await withDirectory(async dir=>{
  const identity=await createLanTlsIdentityStore({safeStorage:safeStorage(),filePath:path.join(dir,"identity.json")}).getOrCreate();
  let authenticated=0;
  const server=createLanHttpsServer({
   key:identity.privateKey,cert:identity.certificate,host:"127.0.0.1",port:0,allowLoopback:true,
   redeemPairingCode:async()=>({deviceCredential:"p".repeat(43),deviceId:"paired-new",locationId:"shop-1",label:"Shop PC"}),
   authenticateDevice:async()=>{authenticated++;return {deviceId:"device-1",locationId:"shop-1"};},
   consumeRequestId:async()=>{},
   adapter:{async dispatch(){return {success:true};}}
  });
  try{
   const address=await listen(server);
   const client=createLanClient({
    baseUrl:"https://127.0.0.1:"+address.port,
    fingerprint:"f".repeat(64),
    deviceCredential:"d".repeat(43),
    allowLoopback:true
   });
   await assert.rejects(client.dispatch(createLanRequest("sale:create",{})),/fingerprint does not match/);
   assert.equal(authenticated,0);
  }finally{await server.close();}
 });
});


test("one-time device pairing is redeemed only over the pinned host TLS identity",async()=>{
 await withDirectory(async dir=>{
  const identity=await createLanTlsIdentityStore({safeStorage:safeStorage(),filePath:path.join(dir,"identity.json")}).getOrCreate();
  const redeemed=[];
  const server=createLanHttpsServer({
   key:identity.privateKey,cert:identity.certificate,host:"127.0.0.1",port:0,allowLoopback:true,
   redeemPairingCode:async input=>{redeemed.push(input);return {deviceCredential:"p".repeat(43),deviceId:"device-new",locationId:"shop-1",label:input.label};},
   authenticateDevice:async()=>({deviceId:"device-new",locationId:"shop-1"}),
   consumeRequestId:async()=>{},
   adapter:{async dispatch(){return {ok:true};}}
  });
  try{
   const address=await listen(server);
   const result=await redeemLanPairingCode({
    baseUrl:"https://127.0.0.1:"+address.port,
    fingerprint:identity.fingerprint,
    pairingCode:"c".repeat(43),
    label:"Shop 1 Counter PC",
    allowLoopback:true
   });
   assert.deepEqual(result,{deviceCredential:"p".repeat(43),deviceId:"device-new",locationId:"shop-1",label:"Shop 1 Counter PC"});
   assert.deepEqual(redeemed,[{pairingCode:"c".repeat(43),label:"Shop 1 Counter PC"}]);
   await assert.rejects(redeemLanPairingCode({
    baseUrl:"https://127.0.0.1:"+address.port,
    fingerprint:"f".repeat(64),
    pairingCode:"c".repeat(43),
    label:"Other PC",
    allowLoopback:true
   }),/fingerprint does not match/);
   assert.equal(redeemed.length,1);
  }finally{await server.close();}
 });
});
test("LAN server binds only to a private IPv4 address and rejects wildcard/public interfaces",()=>{
 assert.equal(isPrivateIpv4("192.168.1.20"),true);
 assert.equal(isPrivateIpv4("10.0.0.4"),true);
 assert.equal(isPrivateIpv4("172.31.2.3"),true);
 assert.equal(isPrivateIpv4("172.32.2.3"),false);
 assert.equal(isPrivateIpv4("8.8.8.8"),false);
 assert.equal(isPrivateIpv4("0.0.0.0"),false);
 assert.equal(isPrivateIpv4("127.0.0.1"),false);
 assert.equal(isPrivateIpv4("127.0.0.1",{allowLoopback:true}),true);
});
