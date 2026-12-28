const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3-multiple-ciphers");
const { createAuthService } = require("../electron/security/auth.cjs");
const { createCommerceService } = require("../electron/commerce/service.cjs");
const { createInventoryService } = require("../electron/inventory/service.cjs");

const PASSWORD = "Transfer-Test-Password-42!";

function setup() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname, "../electron/database/schema.sql"), "utf8"));
  const migrationsDir = path.join(__dirname, "../electron/database/migrations");
  const migrations = fs.readdirSync(migrationsDir).filter(name => /^[0-9]+_.*\.sql$/.test(name)).sort();
  for (const migration of migrations) {
    db.exec(fs.readFileSync(path.join(migrationsDir, migration), "utf8"));
  }
  const auth = createAuthService(db);
  return { db, auth };
}

async function createOwner(auth) {
  await auth.setupFirstOwner({ username: "owner-transfer", displayName: "Owner", password: PASSWORD });
  return (await auth.login({ username: "owner-transfer", password: PASSWORD })).token;
}

function seedLocations(db) {
  db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
}

test("accessory transfer preserves FIFO batch cost and selling-price layers across partial receipts", async () => {
  const { db, auth } = setup();
  const owner = await createOwner(auth);
  seedLocations(db);
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('cable','USB Cable','accessory',200,250)").run();
  const commerce = createCommerceService(db, auth);
  const inventory = createInventoryService(db, auth);

  commerce.createPurchase(owner, { locationId: "shop-a", supplierName: "Supplier A", items: [
    { productId: "cable", quantity: 2, unitCostMinor: 100, unitSellingPriceMinor: 150 }
  ] });
  commerce.createPurchase(owner, { locationId: "shop-a", supplierName: "Supplier B", items: [
    { productId: "cable", quantity: 2, unitCostMinor: 200, unitSellingPriceMinor: 250 }
  ] });

  const transfer = inventory.createTransfer(owner, {
    fromLocationId: "shop-a", toLocationId: "shop-b",
    items: [{ productId: "cable", quantity: 4 }]
  });
  const item = db.prepare("SELECT id FROM transfer_items WHERE transfer_id=?").get(transfer.transferId);
  assert.equal(transfer.status, "approved");
  inventory.dispatchTransfer(owner, transfer.transferId);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cable' AND location_id='shop-a'").get().quantity, 0);
  assert.deepEqual(db.prepare("SELECT movement_type,quantity,from_location_id,to_location_id FROM stock_movements WHERE reference_type='transfer' AND reference_id=?").all(transfer.transferId), [
    { movement_type: "transfer_dispatch", quantity: 4, from_location_id: "shop-a", to_location_id: null }
  ]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_type='product' AND action='transfer_dispatch' AND details_json LIKE ?").get("%"+transfer.transferId+"%").n, 1);

  inventory.receiveTransfer(owner, transfer.transferId, [{ itemId: item.id, quantity: 3 }]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status, "partially_received");
  assert.deepEqual(db.prepare("SELECT movement_type,quantity,from_location_id,to_location_id FROM stock_movements WHERE reference_type='transfer' AND reference_id=? ORDER BY rowid").all(transfer.transferId), [
    { movement_type: "transfer_dispatch", quantity: 4, from_location_id: "shop-a", to_location_id: null },
    { movement_type: "transfer_receive", quantity: 3, from_location_id: null, to_location_id: "shop-b" }
  ]);
  let batches = db.prepare("SELECT quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor FROM batches WHERE reference_id=? ORDER BY unit_cost_minor,rowid").all(transfer.transferId);
  assert.deepEqual(batches, [
    { quantity_received: 2, quantity_remaining: 2, unit_cost_minor: 100, unit_selling_price_minor: 150 },
    { quantity_received: 1, quantity_remaining: 1, unit_cost_minor: 200, unit_selling_price_minor: 250 }
  ]);
  const supplierHistory=db.prepare("SELECT supplier_name,source_supplier_name,source_purchase_id,source_batch_id FROM batches WHERE reference_id=? ORDER BY unit_cost_minor").all(transfer.transferId);
  const sourcePurchases=db.prepare("SELECT id FROM purchases WHERE location_id='shop-a' ORDER BY created_at,rowid").all();
  assert.deepEqual(supplierHistory.map(row=>row.supplier_name),["Supplier A","Supplier B"]);
  assert.deepEqual(supplierHistory.map(row=>row.source_supplier_name),["Supplier A","Supplier B"]);
  assert.deepEqual(supplierHistory.map(row=>row.source_purchase_id),sourcePurchases.map(row=>row.id));
  assert.ok(supplierHistory.every(row=>row.source_batch_id));

  inventory.receiveTransfer(owner, transfer.transferId, [{ itemId: item.id, quantity: 1 }]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status, "received");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cable' AND location_id='shop-b'").get().quantity, 4);
  batches = db.prepare("SELECT quantity_received,quantity_remaining,unit_cost_minor,unit_selling_price_minor FROM batches WHERE reference_id=? ORDER BY unit_cost_minor,rowid").all(transfer.transferId);
  assert.deepEqual(batches, [
    { quantity_received: 2, quantity_remaining: 2, unit_cost_minor: 100, unit_selling_price_minor: 150 },
    { quantity_received: 1, quantity_remaining: 1, unit_cost_minor: 200, unit_selling_price_minor: 250 },
    { quantity_received: 1, quantity_remaining: 1, unit_cost_minor: 200, unit_selling_price_minor: 250 }
  ]);
  const movementTotals = db.prepare("SELECT movement_type,SUM(quantity) AS quantity FROM stock_movements WHERE reference_type='transfer' AND reference_id=? GROUP BY movement_type ORDER BY movement_type").all(transfer.transferId);
  assert.deepEqual(movementTotals, [
    { movement_type: "transfer_dispatch", quantity: 4 },
    { movement_type: "transfer_receive", quantity: 4 }
  ]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_type='product' AND action='transfer_receive' AND details_json LIKE ?").get("%"+transfer.transferId+"%").n, 2);
  db.close();
});

test("mobile transfer moves only the exact dispatched IMEIs and supports partial receipt", async () => {
  const { db, auth } = setup();
  const owner = await createOwner(auth);
  seedLocations(db);
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('phone','Test Phone','mobile',50000,70000)").run();
  const commerce = createCommerceService(db, auth);
  const inventory = createInventoryService(db, auth);
  commerce.createPurchase(owner, { locationId: "shop-a", supplierName: "Supplier A", items: [
    { productId: "phone", quantity: 2, unitCostMinor: 50000, unitSellingPriceMinor: 70000, imeis: ["111111111111111", "222222222222222"] }
  ] });
  const devices = db.prepare("SELECT id,imei FROM devices WHERE product_id='phone' ORDER BY imei").all();
  const transfer = inventory.createTransfer(owner, {
    fromLocationId: "shop-a", toLocationId: "shop-b",
    items: [{ productId: "phone", quantity: 2, deviceIds: devices.map(device => device.id) }]
  });
  const item = db.prepare("SELECT id FROM transfer_items WHERE transfer_id=?").get(transfer.transferId);
  inventory.dispatchTransfer(owner, transfer.transferId);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-a'").get().quantity, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices WHERE product_id='phone' AND status='transferred' AND location_id IS NULL").get().n, 2);
  assert.equal(db.prepare("SELECT SUM(quantity) AS quantity FROM stock_movements WHERE reference_type='transfer' AND reference_id=? AND movement_type='transfer_dispatch'").get(transfer.transferId).quantity, 2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfer_device_items WHERE status='dispatched' AND transfer_item_id=?").get(item.id).n, 2);

  inventory.receiveTransfer(owner, transfer.transferId, [{ itemId: item.id, quantity: 1, deviceIds: [devices[0].id] }]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status, "partially_received");
  assert.deepEqual(db.prepare("SELECT status,location_id FROM devices WHERE id=?").get(devices[0].id), { status: "in_stock", location_id: "shop-b" });
  assert.deepEqual(db.prepare("SELECT status,location_id FROM devices WHERE id=?").get(devices[1].id), { status: "transferred", location_id: null });
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-b'").get().quantity, 1);

  inventory.receiveTransfer(owner, transfer.transferId, [{ itemId: item.id, quantity: 1, deviceIds: [devices[1].id] }]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status, "received");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='phone' AND location_id='shop-b'").get().quantity, 2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM devices WHERE product_id='phone' AND location_id='shop-b' AND status='in_stock'").get().n, 2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM batches WHERE reference_id=? AND quantity_remaining=1 AND unit_cost_minor=50000 AND unit_selling_price_minor=70000").get(transfer.transferId).n, 2);
  assert.equal(db.prepare("SELECT SUM(quantity) AS quantity FROM stock_movements WHERE reference_type='transfer' AND reference_id=? AND movement_type='transfer_receive'").get(transfer.transferId).quantity, 2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM transfer_device_items WHERE status='received' AND transfer_item_id=?").get(item.id).n, 2);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_type='product' AND action='transfer_receive' AND details_json LIKE ?").get("%"+transfer.transferId+"%").n, 2);
  db.close();
});


test("transfer dispatch rejects unsafe extended batch cost totals without changing stock", async () => {
  const { db, auth } = setup();
  const owner = await createOwner(auth);
  seedLocations(db);
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('cable-overflow','USB Cable','accessory',1,2)").run();
  const commerce = createCommerceService(db, auth);
  const inventory = createInventoryService(db, auth);
  commerce.createPurchase(owner, { locationId: "shop-a", supplierName: "Supplier A", items: [
    { productId: "cable-overflow", quantity: 2, unitCostMinor: 1, unitSellingPriceMinor: 2 }
  ] });
  db.prepare("UPDATE batches SET unit_cost_minor=? WHERE product_id='cable-overflow'").run(Number.MAX_SAFE_INTEGER);
  const transfer = inventory.createTransfer(owner, {
    fromLocationId: "shop-a", toLocationId: "shop-b",
    items: [{ productId: "cable-overflow", quantity: 2 }]
  });
  assert.throws(() => inventory.dispatchTransfer(owner, transfer.transferId), /transfer cost total exceeds the supported money limit/i);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status, "approved");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cable-overflow' AND location_id='shop-a'").get().quantity, 2);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cable-overflow' AND location_id='shop-b'").get()?.quantity ?? 0, 0);
  assert.equal(db.prepare("SELECT quantity_remaining FROM batches WHERE product_id='cable-overflow' AND location_id='shop-a'").get().quantity_remaining, 2);
  db.close();
});

test("mixed accessory and mobile multi-item transfer preserves separate quantities and partial receipts", async () => {
  const { db, auth } = setup();
  const owner = await createOwner(auth);
  seedLocations(db);
  db.prepare("INSERT INTO products(id,name,product_type,purchase_price_minor,selling_price_minor) VALUES ('cart-cable','Cart Cable','accessory',100,150),('cart-phone','Cart Phone','mobile',50000,70000)").run();
  const commerce=createCommerceService(db,auth),inventory=createInventoryService(db,auth);
  commerce.createPurchase(owner,{locationId:"shop-a",supplierName:"Cart Supplier",items:[
    {productId:"cart-cable",quantity:3,unitCostMinor:100,unitSellingPriceMinor:150},
    {productId:"cart-phone",quantity:1,unitCostMinor:50000,unitSellingPriceMinor:70000,imeis:["333333333333333"]}
  ]});
  const device=db.prepare("SELECT id FROM devices WHERE product_id='cart-phone'").get();
  const transfer=inventory.createTransfer(owner,{fromLocationId:"shop-a",toLocationId:"shop-b",items:[
    {productId:"cart-cable",quantity:2},
    {productId:"cart-phone",quantity:1,deviceIds:[device.id]}
  ]});
  const details=inventory.getTransferDetails(owner,transfer.transferId);
  assert.equal(details.items.length,2);
  assert.deepEqual(details.items.map(item=>item.product_type),["accessory","mobile"]);
  inventory.dispatchTransfer(owner,transfer.transferId);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cart-cable' AND location_id='shop-a'").get().quantity,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cart-phone' AND location_id='shop-a'").get().quantity,0);
  const [accessory,mobile]=details.items;
  inventory.receiveTransfer(owner,transfer.transferId,[
    {itemId:accessory.id,quantity:1},
    {itemId:mobile.id,quantity:1,deviceIds:[device.id]}
  ]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status,"partially_received");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cart-cable' AND location_id='shop-b'").get().quantity,1);
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cart-phone' AND location_id='shop-b'").get().quantity,1);
  inventory.receiveTransfer(owner,transfer.transferId,[{itemId:accessory.id,quantity:1}]);
  assert.equal(db.prepare("SELECT status FROM transfers WHERE id=?").get(transfer.transferId).status,"received");
  assert.equal(db.prepare("SELECT quantity FROM inventory_balances WHERE product_id='cart-cable' AND location_id='shop-b'").get().quantity,2);
  db.close();
});
