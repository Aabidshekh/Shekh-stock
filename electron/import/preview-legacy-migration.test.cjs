const test = require("node:test");
const assert = require("node:assert/strict");
const Database = require("better-sqlite3-multiple-ciphers");
const { previewLegacyMigration, moneyToMinor } = require("./preview-legacy-migration.cjs");

function makeDb() {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE products(id TEXT PRIMARY KEY); CREATE TABLE locations(name TEXT);");
  return db;
}

test("migration preview reports catalog, stock sources and blockers without writing", () => {
  const db = makeDb();
  db.prepare("INSERT INTO products(id) VALUES (?)").run("existing-product");
  db.prepare("INSERT INTO locations(name) VALUES (?)").run("Shop 1");
  const data = {
    products: [
      { id:"existing-product", type:"mobile", purchasePrice:10000, salePrice:12000 },
      { id:"case", type:"accessory", purchasePrice:100, salePrice:200 }
    ],
    locations:["Shop 1","Main Godown"],
    devices:[{ productId:"existing-product", location:"Shop 1", imei:"123456789012345" }],
    accessories:[{ productId:"case", location:"Shop 1", qty:12 }],
    batches:[{ productId:"case", location:"Shop 1", qty:10 }],
    sales:[{ id:"s1" }], suppliers:[{ id:"v1" }]
  };
  const beforeProducts=db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
  const beforeLocations=db.prepare("SELECT COUNT(*) AS n FROM locations").get().n;
  const report=previewLegacyMigration(db,data);
  assert.equal(report.mode,"read-only-preview");
  assert.equal(report.readyForActivation,false);
  assert.equal(report.products.total,2);
  assert.equal(report.products.existingIdConflicts,1);
  assert.equal(report.stockSources.devices.units,1);
  assert.equal(report.stockSources.devices.stockCandidateUnits,1);
  assert.equal(report.stockSources.accessories.units,12);
  assert.equal(report.stockSources.batches.units,10);
  assert.equal(report.imeis.valid,1);
  assert.equal(report.otherRecords.sales,1);
  assert.ok(report.blockers.some(x=>x.includes("already exist")));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM products").get().n,beforeProducts);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM locations").get().n,beforeLocations);
  db.close();
});

test("migration preview flags duplicate and malformed IMEIs and unknown locations", () => {
  const db=makeDb();
  const report=previewLegacyMigration(db,{
    products:[{id:"m",type:"mobile",purchasePrice:1,salePrice:2}],
    locations:["Shop 1"],
    devices:[
      {productId:"m",location:"Shop 2",imei:"123456789012345"},
      {productId:"m",location:"Shop 1",imei:"123456789012345"},
      {productId:"m",location:"Shop 1",imei:"bad"}
    ]
  });
  assert.equal(report.imeis.duplicateValid,1);
  assert.equal(report.imeis.invalid,1);
  assert.equal(report.stockSources.devices.unknownLocations,1);
  assert.equal(report.stockSources.devices.missingLocations,0);
  db.close();
});

test("money conversion uses integer paise and rejects invalid values", () => {
  assert.equal(moneyToMinor(12.34),1234);
  assert.equal(moneyToMinor(undefined),0);
  assert.equal(moneyToMinor(-1),null);
  assert.equal(moneyToMinor("bad"),null);
});


test("preview blocks duplicate product IDs and missing required location data", () => {
  const db=makeDb();
  const report=previewLegacyMigration(db,{
    products:[
      {id:"x",type:"accessory",purchasePrice:1,salePrice:2},
      {id:"x",type:"accessory",purchasePrice:1,salePrice:2}
    ],
    locations:["Shop 1"],
    accessories:[{productId:"x",qty:2}]
  });
  assert.equal(report.products.duplicateIds,1);
  assert.equal(report.stockSources.accessories.missingLocations,1);
  assert.ok(report.blockers.some(x=>x.includes("duplicate product IDs")));
  assert.ok(report.blockers.some(x=>x.includes("without a required location")));
  db.close();
});
