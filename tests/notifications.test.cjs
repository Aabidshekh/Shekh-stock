const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {openDatabase}=require("../electron/database/database.cjs");
const {createAuthService}=require("../electron/security/auth.cjs");
const {createCommerceService}=require("../electron/commerce/service.cjs");
const {createInventoryService}=require("../electron/inventory/service.cjs");
const {createOwnerNotificationService}=require("../electron/notifications/service.cjs");

async function loginStaff(auth,username,password){
  const first=await auth.login({username,password});
  if(first.user.role!=="staff"||!first.user.mustChangePassword)return first.token;
  const changedPassword=password+"-Changed!";
  await auth.changePassword(first.token,password,changedPassword);
  return (await auth.login({username,password:changedPassword})).token;
}

test("owner inbox receives low-stock and transfer alerts, resolves stock alerts and scopes access",async()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-stock-notifications-"));
  const database=openDatabase(folder),db=database.db;
  try{
    const auth=createAuthService(db);
    await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
    const owner=(await auth.login({username:"owner",password:"Correct-Horse-42!"})).token;
    db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop'),('godown','Main Godown','godown')").run();
    db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor,low_stock_limit) VALUES ('case','Phone Case','accessory',100,300,2)").run();
    const commerce=createCommerceService(db,auth);
    const inventory=createInventoryService(db,auth);
    const inbox=createOwnerNotificationService(db,auth);

    commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"case",quantity:3,unitCostMinor:100,unitSellingPriceMinor:300}]});
    assert.equal(inbox.getNotifications(owner).unreadCount,0);

    inventory.createStockOut(owner,{locationId:"shop-a",reason:"Internal use",items:[{productId:"case",quantity:1}],idempotencyKey:"low-stock-first"});
    let result=inbox.getNotifications(owner);
    assert.equal(result.unreadCount,1);
    const firstAlert=result.notifications.find(n=>n.type==="low_stock"&&n.is_active===1);
    assert.ok(firstAlert);
    assert.match(firstAlert.message,/Only 2 left at Shop A/);
    inbox.markNotificationRead(owner,firstAlert.id);
    assert.equal(inbox.getNotifications(owner).unreadCount,0);

    commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Supplier",items:[{productId:"case",quantity:2,unitCostMinor:100,unitSellingPriceMinor:300}]});
    assert.equal(db.prepare("SELECT is_active FROM owner_notifications WHERE id=?").get(firstAlert.id).is_active,0);
    inventory.createStockOut(owner,{locationId:"shop-a",reason:"Shop use",items:[{productId:"case",quantity:3}],idempotencyKey:"low-stock-second"});
    result=inbox.getNotifications(owner);
    assert.equal(result.unreadCount,1);
    assert.equal(result.notifications.filter(n=>n.type==="low_stock"&&n.is_active===1).length,1);
    assert.equal(result.notifications.filter(n=>n.type==="low_stock").length,2);

    await auth.createStaff(owner,{username:"shop-b-staff",displayName:"Shop B Staff",password:"Staff-Password-42!",locationId:"shop-b"});
    const staff=await loginStaff(auth,"shop-b-staff","Staff-Password-42!");
    const transfer=inventory.createTransfer(staff,{fromLocationId:"godown",toLocationId:"shop-b",items:[{productId:"case",quantity:1}]});
    result=inbox.getNotifications(owner);
    const transferAlert=result.notifications.find(n=>n.type==="transfer_request"&&n.entity_id===transfer.transferId);
    assert.ok(transferAlert);
    assert.equal(transferAlert.transfer_status,"requested");
    assert.equal(result.unreadCount,2);

    inventory.approveTransfer(owner,transfer.transferId);
    result=inbox.getNotifications(owner);
    const resolvedTransfer=result.notifications.find(n=>n.id===transferAlert.id);
    assert.equal(resolvedTransfer.is_read,1);
    assert.equal(resolvedTransfer.is_active,0);
    assert.equal(resolvedTransfer.transfer_status,"approved");
    assert.equal(result.unreadCount,1);

    inbox.markAllNotificationsRead(owner);
    assert.equal(inbox.getNotifications(owner).unreadCount,0);
    assert.throws(()=>inbox.getNotifications(staff),/owner/i);
  }finally{
    database.close();
    fs.rmSync(folder,{recursive:true,force:true});
  }
});
