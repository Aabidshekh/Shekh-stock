const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../electron/database/database.cjs");
const { createAuthService } = require("../electron/security/auth.cjs");
const { createDevicePairingService } = require("../electron/security/device-pairing.cjs");
const { createLanRequestReplayGuard } = require("../electron/security/lan-request-replay.cjs");

async function setup() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),"shekh-lan-replay-"));
  const database = openDatabase(directory);
  const auth = createAuthService(database.db);
  await auth.setupFirstOwner({ username:"owner", displayName:"Owner", password:"StrongPass!234" });
  const owner = (await auth.login({ username:"owner", password:"StrongPass!234" })).token;
  const shop = database.db.prepare("INSERT INTO locations(id,name,type,is_active) VALUES ('shop-1','Shop 1','shop',1)");
  shop.run();
  const devicePairing = createDevicePairingService(database.db,auth);
  const code = devicePairing.createPairingCode(owner,"shop-1").pairingCode;
  const paired = devicePairing.redeemPairingCode({pairingCode:code,label:"Shop PC"});
  const secondCode = devicePairing.createPairingCode(owner,"shop-1").pairingCode;
  const secondPaired = devicePairing.redeemPairingCode({pairingCode:secondCode,label:"Shop PC 2"});
  let clock = 1_800_000_000_000;
  const guard = createLanRequestReplayGuard(database.db,{now:()=>clock});
  return {directory,database,devicePairing,paired,secondPaired,guard,setClock:value=>{clock=value;}};
}

test("LAN replay guard accepts a request once per paired device and rejects replays", async () => {
  const context=await setup();
  try {
    const request={deviceId:context.paired.deviceId,requestId:"12345678-1234-1234",requestHash:"a".repeat(64)};
    assert.deepEqual(context.guard.consume(request),{accepted:true});
    assert.throws(()=>context.guard.consume(request),/already received/);
    assert.deepEqual(context.guard.consume({...request,deviceId:context.secondPaired.deviceId}),{accepted:true});
    assert.throws(()=>context.guard.consume({...request,requestHash:"b".repeat(64)}),/already received/);
  } finally { context.database.close();fs.rmSync(context.directory,{recursive:true,force:true}); }
});

test("LAN replay receipts expire after the configured retention window", async () => {
  const context=await setup();
  try {
    const request={deviceId:context.paired.deviceId,requestId:"12345678-1234-1234",requestHash:"c".repeat(64)};
    context.guard.consume(request);
    context.setClock(1_800_000_000_000+7*24*60*60*1000+1);
    assert.deepEqual(context.guard.consume(request),{accepted:true});
  } finally { context.database.close();fs.rmSync(context.directory,{recursive:true,force:true}); }
});

test("LAN replay guard validates all identity and digest fields", async () => {
  const context=await setup();
  try {
    for(const bad of [
      {deviceId:"",requestId:"12345678-1234-1234",requestHash:"a".repeat(64)},
      {deviceId:context.paired.deviceId,requestId:"x",requestHash:"a".repeat(64)},
      {deviceId:context.paired.deviceId,requestId:"12345678-1234-1234",requestHash:"not-a-hash"}
    ]) assert.throws(()=>context.guard.consume(bad),/Invalid LAN replay-protection record/);
  } finally { context.database.close();fs.rmSync(context.directory,{recursive:true,force:true}); }
});
