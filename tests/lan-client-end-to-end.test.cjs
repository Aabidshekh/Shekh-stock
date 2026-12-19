const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const fsp=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {openDatabase}=require("../electron/database/database.cjs");
const {createAuthService}=require("../electron/security/auth.cjs");
const {createDevicePairingService}=require("../electron/security/device-pairing.cjs");
const {createLanRequestReplayGuard}=require("../electron/security/lan-request-replay.cjs");
const {createLanTlsIdentityStore}=require("../electron/security/lan-tls-identity.cjs");
const {createCommandDispatcher}=require("../electron/host/command-dispatcher.cjs");
const {createLanCommandAdapter}=require("../electron/host/lan-command-policy.cjs");
const {createShopClientAuthorizer}=require("../electron/host/shop-client-authorizer.cjs");
const {createLanHttpsServer}=require("../electron/host/lan-https-server.cjs");
const {createLanClient,createLanRequest,redeemLanPairingCode}=require("../electron/host/lan-https-client.cjs");
const {createCommerceService}=require("../electron/commerce/service.cjs");

function safeStorage(){
 return {
  async isAsyncEncryptionAvailable(){return true;},
  async encryptStringAsync(value){return Buffer.from("protected:"+value);},
  async decryptStringAsync(value){return {result:value.toString().slice(10),shouldReEncrypt:false};}
 };
}

test("paired shop client redeems once, signs in as assigned staff and dispatches only scoped commands",async()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-lan-e2e-"));
 const database=openDatabase(directory);
 let server;
 try{
  const auth=createAuthService(database.db);
  await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Owner-Password-42!"});
  const ownerToken=(await auth.login({username:"owner",password:"Owner-Password-42!"})).token;
  database.db.prepare("INSERT INTO locations(id,name,type,is_active) VALUES ('shop-a','Shop A','shop',1),('shop-b','Shop B','shop',1)").run();
  await auth.createStaff(ownerToken,{username:"shop-a-staff",displayName:"Shop A Staff",password:"Staff-Password-42!",locationId:"shop-a"});
  const temporary=await auth.login({username:"shop-a-staff",password:"Staff-Password-42!"});
  await auth.changePassword(temporary.token,"Staff-Password-42!","Staff-Password-43!");
  const commerce=createCommerceService(database.db,auth);
  const product=commerce.createProduct(ownerToken,{name:"LAN Scoped Accessory",productType:"accessory",purchasePriceMinor:100,sellingPriceMinor:200});
  commerce.createPurchase(ownerToken,{locationId:"shop-a",supplierName:"LAN Supplier A",items:[{productId:product.id,quantity:2,unitCostMinor:100,unitSellingPriceMinor:200}]});
  commerce.createPurchase(ownerToken,{locationId:"shop-b",supplierName:"LAN Supplier B",items:[{productId:product.id,quantity:7,unitCostMinor:100,unitSellingPriceMinor:200}]});
  commerce.createSale(ownerToken,{locationId:"shop-a",items:[{productId:product.id,quantity:1,unitPriceMinor:200}]});
  commerce.createSale(ownerToken,{locationId:"shop-b",items:[{productId:product.id,quantity:1,unitPriceMinor:200}]});
  const pairing=createDevicePairingService(database.db,auth);
  const pairingCode=pairing.createPairingCode(ownerToken,"shop-a").pairingCode;
  const dispatcher=createCommandDispatcher();
  dispatcher.register("auth:login",(_context,input)=>auth.login(input));
  dispatcher.register("locations:list",(_context,input)=>auth.requireSession(input.token).role==="staff"
    ?database.db.prepare("SELECT id,name,type,is_active FROM locations WHERE is_active=1 ORDER BY name").all()
    :[]);
  dispatcher.register("inventory:overview",(_context,input)=>commerce.getInventoryOverview(input.token));
  dispatcher.register("dashboard:summary",(_context,input)=>commerce.getDashboardSummary(input.token,input.filters));
  dispatcher.register("sales:history",(_context,input)=>commerce.getSalesHistory(input.token,input.filters));
  dispatcher.register("sale:create",(_context,input)=>commerce.createSale(input.token,input.sale));
  const adapter=createLanCommandAdapter({
   dispatcher,
   authenticateDevice:credential=>pairing.authenticateDevice(credential),
   authorizeCommand:createShopClientAuthorizer({auth}),
   replayGuard:createLanRequestReplayGuard(database.db)
  });
  const identity=await createLanTlsIdentityStore({safeStorage:safeStorage(),filePath:path.join(directory,"security","lan-tls.json")}).getOrCreate();
  server=createLanHttpsServer({
   key:identity.privateKeyPem,cert:identity.certificatePem,
   host:"127.0.0.1",port:0,allowLoopback:true,
   adapter,
   redeemPairingCode:input=>pairing.redeemPairingCode(input)
  });
  const address=await server.start();
  const hostUrl="https://127.0.0.1:"+address.port;
  const paired=await redeemLanPairingCode({
   baseUrl:hostUrl,fingerprint:identity.fingerprint,
   pairingCode,label:"Shop A Counter PC",allowLoopback:true
  });
  assert.equal(paired.locationId,"shop-a");
  await assert.rejects(redeemLanPairingCode({
   baseUrl:hostUrl,fingerprint:identity.fingerprint,
   pairingCode,label:"Duplicate PC",allowLoopback:true
  }),/invalid, expired or already used/);

  const client=createLanClient({
   baseUrl:hostUrl,fingerprint:identity.fingerprint,
   deviceCredential:paired.deviceCredential,allowLoopback:true
  });
  const login=await client.dispatch(createLanRequest("auth:login",{username:"shop-a-staff",password:"Staff-Password-43!"}));
  assert.equal(login.user.locationId,"shop-a");
  assert.equal(login.user.role,"staff");
  const inventory=await client.dispatch(createLanRequest("inventory:overview",{token:login.token,locationId:"shop-b"}));
  assert.deepEqual([...new Set(inventory.map(row=>row.location_id))],["shop-a"]);
  assert.equal(inventory.reduce((sum,row)=>sum+row.quantity,0),1);
  const dashboard=await client.dispatch(createLanRequest("dashboard:summary",{token:login.token,filters:{locationId:"shop-b"}}));
  assert.equal(dashboard.locationId,"shop-a");
  assert.equal(dashboard.inventory.units,1);
  assert.equal(dashboard.totals.invoice_count,1);
  assert.equal(dashboard.totals.sales_minor,200);
  assert.equal("profit" in dashboard,false);
  assert.equal("purchase_value_minor" in dashboard.inventory,false);
  const sales=await client.dispatch(createLanRequest("sales:history",{token:login.token,filters:{locationId:"shop-b"}}));
  assert.equal(sales.length,1);
  assert.equal(sales[0].location_id,"shop-a");


  const locations=await client.dispatch(createLanRequest("locations:list",{token:login.token}));
  assert.deepEqual(locations.map(row=>row.id),["shop-a","shop-b"]);
  assert.equal(Object.prototype.hasOwnProperty.call(locations[0],"gstin"),false);

  const spoofedSaleRequest=createLanRequest("sale:create",{token:login.token,sale:{
   locationId:"shop-b",items:[{productId:product.id,quantity:1}]
  }});
  await assert.rejects(client.dispatch(spoofedSaleRequest),/host rejected this command/i);
  const priceOverrideRequest=createLanRequest("sale:create",{token:login.token,sale:{
   items:[{productId:product.id,quantity:1,unitPriceMinor:1}]
  }});
  await assert.rejects(client.dispatch(priceOverrideRequest),/host rejected this command/i);
  assert.equal(database.db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id='shop-a'").get(product.id).quantity,1);
  assert.equal(database.db.prepare("SELECT COUNT(*) AS n FROM sales WHERE status='completed'").get().n,2,
   "Rejected location and price override attempts must not persist any invoice.");

  const saleInput={idempotencyKey:"lan-shop-a-sale-1",items:[{productId:product.id,quantity:1}]};
  const saleRequest=createLanRequest("sale:create",{token:login.token,sale:saleInput});
  const createdSale=await client.dispatch(saleRequest);
  assert.equal(createdSale.totalMinor,200);
  assert.equal(database.db.prepare("SELECT location_id FROM sales WHERE id=?").get(createdSale.saleId).location_id,"shop-a");
  const replayedSale=await client.dispatch(createLanRequest("sale:create",{token:login.token,sale:saleInput}));
  assert.equal(replayedSale.replayed,true);
  assert.equal(replayedSale.saleId,createdSale.saleId);
  assert.equal(database.db.prepare("SELECT COUNT(*) AS n FROM sales WHERE status='completed' AND location_id='shop-a'").get().n,2);
  assert.equal(database.db.prepare("SELECT COUNT(*) AS n FROM sales WHERE status='completed' AND location_id='shop-b'").get().n,1);
  assert.equal(database.db.prepare("SELECT quantity FROM inventory_balances WHERE product_id=? AND location_id='shop-a'").get(product.id).quantity,0);

  await assert.rejects(client.dispatch(createLanRequest("auth:login",{username:"owner",password:"Owner-Password-42!"})),/host rejected this command/);
  pairing.revokeDevice(ownerToken,paired.deviceId);
  await assert.rejects(client.dispatch(createLanRequest("sale:create",{token:login.token,sale:{totalMinor:500}})),/host rejected this command/);
 }finally{
  if(server)await server.close();
  database.close();
  fs.rmSync(directory,{recursive:true,force:true});
 }
});
