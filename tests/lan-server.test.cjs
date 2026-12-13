const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  createLanHostServer,
  isPrivateIPv4,
  listPrivateNetworkAddresses,
  safeErrorMessage
} = require("../electron/host/lan-server.cjs");
const { createLanClientTransport } = require("../electron/host/lan-client-transport.cjs");
const { createLanTlsIdentityStore } = require("../electron/security/lan-tls-identity.cjs");

async function createIdentity(directory) {
  const safeStorage = {
    async isAsyncEncryptionAvailable(){return true;},
    async encryptStringAsync(value){return Buffer.from("protected:"+value);},
    async decryptStringAsync(value){
      const raw=value.toString();
      if(!raw.startsWith("protected:"))throw new Error("bad data");
      return {result:raw.slice("protected:".length),shouldReEncrypt:false};
    }
  };
  const store=createLanTlsIdentityStore({
    safeStorage,
    filePath:path.join(directory,"security","lan-tls-identity.json")
  });
  return store.loadOrCreate();
}

test("private LAN address selection excludes public, loopback and link-local interfaces",()=>{
  assert.equal(isPrivateIPv4("192.168.1.20"),true);
  assert.equal(isPrivateIPv4("10.0.0.2"),true);
  assert.equal(isPrivateIPv4("172.31.255.1"),true);
  assert.equal(isPrivateIPv4("172.32.0.1"),false);
  assert.equal(isPrivateIPv4("8.8.8.8"),false);
  assert.equal(isPrivateIPv4("127.0.0.1"),false);
  assert.equal(isPrivateIPv4("169.254.1.2"),false);
  assert.deepEqual(listPrivateNetworkAddresses({
    Ethernet:[
      {address:"192.168.1.20",family:"IPv4",internal:false},
      {address:"8.8.8.8",family:"IPv4",internal:false},
      {address:"127.0.0.1",family:"IPv4",internal:true}
    ],
    WiFi:[{address:"10.0.0.4",family:"IPv4",internal:false}]
  }),[
    {interfaceName:"Ethernet",address:"192.168.1.20"},
    {interfaceName:"WiFi",address:"10.0.0.4"}
  ]);
});

test("LAN host accepts only pinned TLS clients and supports one-time pairing and commands",async()=>{
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),"shekh-lan-server-"));
  let pairCalls=0;
  let commandCalls=0;
  const pairingCode="P".repeat(43);
  const credential="C".repeat(43);
  const devicePairing={
    redeemPairingCode({pairingCode:received,label}){
      pairCalls++;
      assert.equal(received,pairingCode);
      return {deviceId:"device-1",deviceCredential:credential,locationId:"shop-1",label};
    }
  };
  const lanAdapter={
    async dispatch(request,receivedCredential){
      commandCalls++;
      assert.equal(receivedCredential,credential);
      return {command:request.command,requestId:request.requestId,locationId:"shop-1"};
    }
  };
  const identity=await createIdentity(directory);
  const server=createLanHostServer({
    tlsIdentity:identity,
    lanAdapter,
    devicePairing,
    address:"127.0.0.1",
    port:0,
    allowLoopbackForTests:true
  });
  let client;
  let wrongPinClient;
  try{
    const bound=await server.start();
    client=createLanClientTransport({
      host:"127.0.0.1",port:bound.port,fingerprint:identity.fingerprint,
      allowLoopbackForTests:true
    });
    assert.deepEqual(await client.health(),{
      version:1,service:"ShekhStockCentralHost",status:"ready"
    });
    const paired=await client.pair({pairingCode,label:"Shop 1 PC"});
    assert.equal(paired.deviceId,"device-1");
    assert.equal(paired.deviceCredential,credential);
    assert.equal(paired.locationId,"shop-1");
    assert.equal(pairCalls,1);

    client.close();
    client=createLanClientTransport({
      host:"127.0.0.1",port:bound.port,fingerprint:identity.fingerprint,
      deviceCredential:credential,allowLoopbackForTests:true
    });
    const result=await client.command("sale:create",{token:"staff-session",sale:{total:100}},{requestId:"12345678-1234-1234"});
    assert.deepEqual(result,{command:"sale:create",requestId:"12345678-1234-1234",locationId:"shop-1"});
    assert.equal(commandCalls,1);

    wrongPinClient=createLanClientTransport({
      host:"127.0.0.1",port:bound.port,fingerprint:"0".repeat(64),
      deviceCredential:credential,allowLoopbackForTests:true
    });
    await assert.rejects(wrongPinClient.command("sale:create",{token:"secret",sale:{total:200}}),/fingerprint does not match/);
    assert.equal(commandCalls,1);
  }finally{
    client?.close();
    wrongPinClient?.close();
    await server.stop();
    await fs.rm(directory,{recursive:true,force:true});
  }
});

test("LAN host rejects public bind addresses and malformed TLS identities",()=>{
  assert.throws(()=>createLanHostServer({
    tlsIdentity:{certificatePem:"cert",privateKeyPem:"key",fingerprint:"a".repeat(64)},
    lanAdapter:{dispatch(){}},devicePairing:{redeemPairingCode(){}},
    address:"0.0.0.0",port:47655
  }),/private IPv4/);
  assert.throws(()=>createLanHostServer({
    tlsIdentity:{certificatePem:"cert",privateKeyPem:"key",fingerprint:"bad"},
    lanAdapter:{dispatch(){}},devicePairing:{redeemPairingCode(){}},
    address:"192.168.1.2",port:47655
  }),/verified LAN TLS identity/);
});

test("LAN host error sanitization hides SQL and filesystem details",()=>{
  assert.equal(safeErrorMessage(new Error("SQLITE_CONSTRAINT: INSERT INTO users")),"The host could not complete this request. Check the host application for details.");
  assert.equal(safeErrorMessage(new Error("C:\\Users\\Admin\\database.sqlite")),"The host could not complete this request. Check the host application for details.");
  assert.equal(safeErrorMessage(new Error("Insufficient stock for this sale.")),"Insufficient stock for this sale.");
});
