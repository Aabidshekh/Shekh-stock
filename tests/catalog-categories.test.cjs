const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../electron/database/database.cjs");
const { createAuthService } = require("../electron/security/auth.cjs");
const { createCommerceService } = require("../electron/commerce/service.cjs");

async function loginStaff(auth,username,password){
  const first=await auth.login({username,password});
  if(first.user.role!=="staff"||!first.user.mustChangePassword)return first.token;
  const changedPassword=password+"-Changed!";
  await auth.changePassword(first.token,password,changedPassword);
  return (await auth.login({username,password:changedPassword})).token;
}

test("location-scoped categories persist in SQLite and enforce owner-only safe edits", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-categories-"));
  const opened = openDatabase(directory);
  const db = opened.db;
  try {
    assert.equal(opened.schemaVersion, 27);
    const auth = createAuthService(db);
    const commerce = createCommerceService(db, auth);
    await auth.setupFirstOwner({ username: "owner", displayName: "Owner", password: "Correct-Horse-42!" });
    const owner = (await auth.login({ username: "owner", password: "Correct-Horse-42!" })).token;
    db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
    db.prepare("INSERT INTO products(id,name,category,product_type) VALUES ('p1','Cable','Cable','accessory')").run();
    db.prepare("INSERT INTO product_location_catalog(product_id,location_id) VALUES ('p1','shop-a')").run();
    commerce.createCatalogCategory(owner, { locationId: "shop-a", name: "Cable" });

    const initial = commerce.listCatalogCategories(owner, "shop-a");
    assert.equal(initial.length, 1);
    assert.equal(initial[0].name, "Cable");
    assert.equal(initial[0].linked_products, 1);

    const added = commerce.createCatalogCategory(owner, { locationId: "shop-a", name: "Chargers" });
    assert.equal(added.name, "Chargers");
    assert.throws(() => commerce.createCatalogCategory(owner, { locationId: "shop-a", name: " chargers " }), /already exists|UNIQUE/i);
    assert.throws(() => commerce.deleteCatalogCategory(owner, { locationId: "shop-a", categoryId: initial[0].id }), /linked to 1 product/);

    const renamed = commerce.renameCatalogCategory(owner, { locationId: "shop-a", categoryId: added.id, name: "Power Adapters" });
    assert.equal(renamed.name, "Power Adapters");
    assert.equal(commerce.listCatalogCategories(owner, "shop-a").some(row => row.name === "Chargers"), false);
    assert.equal(commerce.listCatalogCategories(owner, "shop-b").length, 0);

    const synced = commerce.syncCatalogCategories(owner, [
      { locationId: "shop-a", name: "Tempered Glass" },
      { locationId: "shop-a", name: "tempered glass" },
      { locationId: "shop-b", name: "Tempered Glass" }
    ]);
    assert.equal(synced.created, 2);
    assert.equal(commerce.syncCatalogCategories(owner, [
      { locationId: "shop-a", name: "Tempered Glass" },
      { locationId: "shop-b", name: "Tempered Glass" }
    ]).created, 0);

    await auth.createStaff(owner, { username: "staff", displayName: "Staff", password: "Staff-Password-42!", locationId: "shop-a" });
    const staff = await loginStaff(auth,"staff","Staff-Password-42!");
    assert.throws(() => commerce.listCatalogCategories(staff, "shop-a"), /Owner permission/);
    assert.throws(() => commerce.createCatalogCategory(staff, { locationId: "shop-a", name: "Nope" }), /Owner permission/);

    assert.equal(commerce.deleteCatalogCategory(owner, { locationId: "shop-a", categoryId: added.id }).deleted, true);
    assert.equal(commerce.listCatalogCategories(owner, "shop-a").some(row => row.name === "Power Adapters"), false);
    assert.ok(db.prepare("SELECT action FROM audit_logs WHERE action='catalog_category_deleted'").get());

    assert.throws(() => commerce.deactivateLocation(staff, "shop-b"), /Owner permission/);
    assert.throws(() => commerce.deactivateLocation(owner, "shop-a"), /active staff assigned/);
    db.prepare("UPDATE users SET is_active=0 WHERE username='staff'").run();
    db.prepare("INSERT INTO inventory_balances(product_id,location_id,quantity) VALUES ('p1','shop-a',1)").run();
    assert.throws(() => commerce.deactivateLocation(owner, "shop-a"), /stock or transaction history/);
    assert.equal(commerce.deactivateLocation(owner, "shop-b").deactivated, true);
    assert.equal(commerce.getLocations(owner).some(row => row.id === "shop-b"), false);
    assert.throws(() => commerce.deactivateLocation(owner, "shop-a"), /At least one active shop must remain/);
    assert.ok(db.prepare("SELECT action FROM audit_logs WHERE action='location_deactivated'").get());
  } finally {
    opened.close();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("new products and purchases automatically establish their location category scope", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-category-scope-"));
  const opened = openDatabase(directory);
  const db = opened.db;
  try {
    const auth = createAuthService(db);
    const commerce = createCommerceService(db, auth);
    await auth.setupFirstOwner({ username: "owner", displayName: "Owner", password: "Correct-Horse-42!" });
    const owner = (await auth.login({ username: "owner", password: "Correct-Horse-42!" })).token;
    db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
    const created = commerce.createProductWithOpeningStock(owner, {
      locationId: "shop-a",
      product: { name: "USB Cable", productType: "accessory", category: "Cables", purchasePriceMinor: 100, sellingPriceMinor: 200 },
      openingStock: { quantity: 0, imeis: [] }
    });
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM product_location_catalog WHERE product_id=? AND location_id='shop-a'").get(created.product.id).n, 1);
    assert.equal(commerce.listCatalogCategories(owner, "shop-a").some(row => row.name === "Cables"), true);
    commerce.createPurchase(owner,{locationId:"shop-b",supplierName:"Supplier",items:[{productId:created.product.id,quantity:1,unitCostMinor:100,unitSellingPriceMinor:200}]});
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM product_location_catalog WHERE product_id=? AND location_id='shop-b'").get(created.product.id).n,1);
    assert.equal(commerce.listCatalogCategories(owner,"shop-b").some(row=>row.name==="Cables"),true);
  } finally {
    opened.close();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});


test("schema v25 backfills location scopes and category names for existing products", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-category-backfill-"));
  const opened = openDatabase(directory);
  const db = opened.db;
  try {
    assert.equal(opened.schemaVersion, 26);
    db.exec("DROP TABLE catalog_categories;");
    db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
    db.prepare("INSERT INTO products(id,name,category,product_type) VALUES ('scoped','Tempered Glass','Glass','accessory'),('unscoped','Old Cable','Cables','accessory')").run();
    db.prepare("INSERT INTO product_location_catalog(product_id,location_id) VALUES ('scoped','shop-a')").run();
    const migration = fs.readFileSync(path.join(__dirname, "../electron/database/migrations/025_location_categories.sql"), "utf8");
    db.exec(migration);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM catalog_categories WHERE location_id='shop-a' AND name='Glass'").get().n, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM catalog_categories WHERE location_id='shop-b' AND name='Glass'").get().n, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM product_location_catalog WHERE product_id='unscoped'").get().n, 2);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM catalog_categories WHERE name='Cables'").get().n, 2);
  } finally {
    opened.close();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
