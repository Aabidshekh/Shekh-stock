const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const https=require("node:https");
const {createLanTlsIdentityStore}=require("../electron/security/lan-tls-identity.cjs");
const {createLanHttpsServer,isPrivateIpv4,listPrivateIpv4Addresses}=require("../electron/host/lan-https-server.cjs");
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
   key:identity.privateKeyPem,cert:identity.certificatePem,host:"127.0.0.1",port:0,allowLoopback:true,
   redeemPairingCode:async input=>({deviceCredential:"p".repeat(43),deviceId:"paired-new",locationId:"shop-1",label:input.label}),
   adapter:{async dispatch(envelope,credential){
    const key=credential+":"+envelope.requestId;
    if(used.has(key)){const error=new Error("already received");error.code="LAN_REQUEST_REPLAY";throw error;}
    used.add(key);
    received.push({envelope,credential});
    return {ok:"from-host",locationId:"shop-1"};
   }}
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

test("LAN HTTPS client sends no paired credential to a host with the wrong fingerprint",async()=>{
 await withDirectory(async dir=>{
  const identity=await createLanTlsIdentityStore({safeStorage:safeStorage(),filePath:path.join(dir,"identity.json")}).getOrCreate();
  let receivedCredential;
  const rogue=https.createServer({key:identity.privateKeyPem,cert:identity.certificatePem},(request,response)=>{
   receivedCredential=request.headers["x-shekh-device-credential"];
   request.resume();
   response.end(JSON.stringify({ok:true}));
  });
  await new Promise((resolve,reject)=>{rogue.once("error",reject);rogue.listen(0,"127.0.0.1",resolve);});
  try{
   const client=createLanClient({
    baseUrl:"https://127.0.0.1:"+rogue.address().port,
    fingerprint:"f".repeat(64),
    deviceCredential:"d".repeat(43),
    allowLoopback:true
   });
   await assert.rejects(client.dispatch(createLanRequest("sale:create",{})),/fingerprint does not match/);
   assert.equal(receivedCredential,undefined,"credential header must not reach an unpinned TLS peer");
  }finally{
   await new Promise((resolve,reject)=>rogue.close(error=>error?reject(error):resolve()));
  }
 });
});


test("one-time device pairing is redeemed only over the pinned host TLS identity",async()=>{
 await withDirectory(async dir=>{
  const identity=await createLanTlsIdentityStore({safeStorage:safeStorage(),filePath:path.join(dir,"identity.json")}).getOrCreate();
  const redeemed=[];
  const server=createLanHttpsServer({
   key:identity.privateKeyPem,cert:identity.certificatePem,host:"127.0.0.1",port:0,allowLoopback:true,
   redeemPairingCode:async input=>{redeemed.push(input);return {deviceCredential:"p".repeat(43),deviceId:"device-new",locationId:"shop-1",label:input.label};},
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
test("LAN host address discovery returns only active private IPv4 interfaces",()=>{
 const addresses=listPrivateIpv4Addresses({
  ethernet:[
   {family:"IPv4",address:"192.168.1.20",internal:false},
   {family:"IPv4",address:"8.8.8.8",internal:false},
   {family:"IPv4",address:"127.0.0.1",internal:true}
  ],
  wifi:[{family:"IPv4",address:"10.0.0.5",internal:false}]
 });
 assert.deepEqual(addresses,["10.0.0.5","192.168.1.20"]);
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
 assert.deepEqual(listPrivateIpv4Addresses({
  Ethernet:[
   {address:"192.168.1.20",family:"IPv4",internal:false},
   {address:"8.8.8.8",family:"IPv4",internal:false},
   {address:"127.0.0.1",family:"IPv4",internal:true}
  ],
  WiFi:[{address:"10.0.0.4",family:"IPv4",internal:false}]
 }),["10.0.0.4","192.168.1.20"]);
});


test("LAN pairing endpoint enforces its small body limit for chunked requests",async()=>{
 await withDirectory(async dir=>{
  const identity=await createLanTlsIdentityStore({safeStorage:safeStorage(),filePath:path.join(dir,"identity.json")}).getOrCreate();
  let redeemed=false;
  const server=createLanHttpsServer({
   key:identity.privateKeyPem,cert:identity.certificatePem,host:"127.0.0.1",port:0,allowLoopback:true,
   redeemPairingCode:async()=>{redeemed=true;return {deviceCredential:"p".repeat(43),deviceId:"device",locationId:"shop-1",label:"Shop PC"};},
   adapter:{async dispatch(){return {ok:true};}}
  });
  try{
   const address=await server.start();
   const status=await new Promise((resolve,reject)=>{
    const request=https.request({
     hostname:"127.0.0.1",port:address.port,path:"/v1/pair",method:"POST",
     rejectUnauthorized:false,headers:{"content-type":"application/json"}
    },response=>{
     response.resume();
     response.on("end",()=>resolve(response.statusCode));
     response.on("error",reject);
    });
    request.on("error",reject);
    // No Content-Length: exercise the streaming limit for a chunked request.
    request.end(JSON.stringify({version:1,pairingCode:"c".repeat(43),label:"Shop PC",padding:"x".repeat(3000)}));
   });
   assert.equal(status,413);
   assert.equal(redeemed,false,"oversized pairing body must never reach the pairing service");
  }finally{await server.close();}
 });
});

test("LAN command endpoint enforces its streaming body limit for chunked requests",async()=>{
 await withDirectory(async dir=>{
  const identity=await createLanTlsIdentityStore({safeStorage:safeStorage(),filePath:path.join(dir,"identity.json")}).getOrCreate();
  let dispatched=false;
  const server=createLanHttpsServer({
   key:identity.privateKeyPem,cert:identity.certificatePem,host:"127.0.0.1",port:0,allowLoopback:true,
   redeemPairingCode:async()=>{throw new Error("pairing is not expected");},
   adapter:{async dispatch(){dispatched=true;return {ok:true};}}
  });
  try{
   const address=await server.start();
   const status=await new Promise((resolve,reject)=>{
    const request=https.request({
     hostname:"127.0.0.1",port:address.port,path:"/v1/command",method:"POST",
     rejectUnauthorized:false,
     headers:{"content-type":"application/json","x-shekh-device-credential":"d".repeat(43)}
    },response=>{
     response.resume();
     response.on("end",()=>resolve(response.statusCode));
     response.on("error",reject);
    });
    request.on("error",reject);
    // No Content-Length: the streaming cap must protect chunked command bodies too.
    request.end(JSON.stringify({
     version:1,
     requestId:"12345678-1234-4234-8234-123456789abc",
     command:"sale:create",
     input:{sale:{items:[]},padding:"x".repeat(270*1024)}
    }));
   });
   assert.equal(status,413);
   assert.equal(dispatched,false,"oversized command body must never reach the host adapter");
  }finally{await server.close();}
 });
});
