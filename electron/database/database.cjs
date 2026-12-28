const fs = require("node:fs");
const path = require("node:path");
const CipherDatabase = require("better-sqlite3-multiple-ciphers");
const { CIPHER, backupEncryptedDatabase } = require("../security/encrypted-sqlite.cjs");

const SCHEMA_VERSION = 43;

function openDatabase(userDataPath, options = {}) {
  const databasePath = path.resolve(options.databasePath || path.join(userDataPath, "shekh-stock.sqlite"));
  fs.mkdirSync(path.dirname(databasePath), { recursive:true });
  try {
    const existing = fs.lstatSync(databasePath);
    if (existing.isSymbolicLink() || !existing.isFile()) {
      throw new Error("Database path must be a regular file, not a symbolic link or directory. The database was not opened.");
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const encrypted = options.key !== undefined;
  if (encrypted && (!Buffer.isBuffer(options.key) || options.key.length !== 32)) {
    throw new Error("A 256-bit database key is required for encrypted database access.");
  }
  // Use one native SQLite implementation in the Electron process for both
  // plaintext legacy files and encrypted production files. Loading two
  // separate SQLite native addons in one process can crash on Windows.
  const DatabaseProvider = options.Database || CipherDatabase;
  const db = new DatabaseProvider(databasePath);
  try {
    if (encrypted) {
      // Cipher and key must be configured before any database read or write.
      db.pragma(`cipher = '${CIPHER}'`);
      db.key(options.key);
      db.prepare("SELECT name FROM sqlite_master LIMIT 1").all();
    }
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");
  } catch (error) {
    try { db.close(); } catch {}
    throw error;
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  let current = db.prepare("SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations").get().version;
  if (current < 1) {
    const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
    const applyInitialSchema = db.transaction(() => {
      db.exec(schema);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (1)").run();
    });
    applyInitialSchema();
    current = 1;
  }

  if (current < 2) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "002_batches_and_immutability.sql"), "utf8");
    const applySecondMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (2)").run();
    });
    applySecondMigration();
    current = 2;
  }

  if (current < 3) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "003_persistent_app_storage.sql"), "utf8");
    const applyThirdMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (3)").run();
    });
    applyThirdMigration();
    current = 3;
  }

  if (current < 4) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "004_returns_and_damage.sql"), "utf8");
    const applyFourthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (4)").run();
    });
    applyFourthMigration();
    current = 4;
  }

  if (current < 5) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "005_transfer_batch_cost.sql"), "utf8");
    const applyFifthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (5)").run();
    });
    applyFifthMigration();
    current = 5;
  }

  if (current < 6) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "006_purchase_idempotency.sql"), "utf8");
    const applySixthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (6)").run();
    });
    applySixthMigration();
    current = 6;
  }

  if (current < 7) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "007_batch_selling_price.sql"), "utf8");
    const applySeventhMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (7)").run();
    });
    applySeventhMigration();
    current = 7;
  }

  if (current < 8) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "008_transfer_batch_price_layers.sql"), "utf8");
    const applyEighthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (8)").run();
    });
    applyEighthMigration();
    current = 8;
  }

  if (current < 9) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "009_legacy_import_archive.sql"), "utf8");
    const applyNinthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (9)").run();
    });
    applyNinthMigration();
    current = 9;
  }

  if (current < 10) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "010_legacy_commerce_ledgers.sql"), "utf8");
    const applyTenthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (10)").run();
    });
    applyTenthMigration();
    current = 10;
  }

  if (current < 11) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "011_legacy_catalog_mapping.sql"), "utf8");
    const applyEleventhMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (11)").run();
    });
    applyEleventhMigration();
    current = 11;
  }


  if (current < 12) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "012_legacy_transaction_staging.sql"), "utf8");
    const applyTwelfthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (12)").run();
    });
    applyTwelfthMigration();
    current = 12;
  }


  if (current < 13) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "013_legacy_operational_history.sql"), "utf8");
    const applyThirteenthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (13)").run();
    });
    applyThirteenthMigration();
    current = 13;
  }

  if (current < 14) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "014_customer_directory.sql"), "utf8");
    const applyFourteenthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (14)").run();
    });
    applyFourteenthMigration();
    current = 14;
  }

  if (current < 15) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "015_external_import_runs.sql"), "utf8");
    const applyFifteenthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (15)").run();
    });
    applyFifteenthMigration();
    current = 15;
  }

  if (current < 16) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "016_imei_transfers.sql"), "utf8");
    const applySixteenthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (16)").run();
    });
    applySixteenthMigration();current=16;
  }

  if (current < 17) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "017_sale_cost_confidence.sql"), "utf8");
    const applySeventeenthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (17)").run();
    });
    applySeventeenthMigration();
    current = 17;
  }
  if (current < 18) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "018_sale_invoice_snapshots.sql"), "utf8");
    const applyEighteenthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (18)").run();
    });
    applyEighteenthMigration();
    current = 18;
  }

  if (current < 19) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "019_imei_stock_out.sql"), "utf8");
    const applyNineteenthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (19)").run();
    });
    applyNineteenthMigration();
    current = 19;
  }

  if (current < 20) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "020_replacement_receipts.sql"), "utf8");
    const applyTwentiethMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (20)").run();
    });
    applyTwentiethMigration();
    current = 20;
  }

  if (current < 21) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "021_owner_notifications.sql"), "utf8");
    const applyTwentyFirstMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (21)").run();
    });
    applyTwentyFirstMigration();
    current = 21;
  }

  if (current < 22) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "022_damaged_customer_returns.sql"), "utf8");
    const applyTwentySecondMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (22)").run();
    });
    applyTwentySecondMigration();
    current = 22;
  }

  if (current < 23) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "023_batch_barcodes.sql"), "utf8");
    const applyTwentyThirdMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (23)").run();
    });
    applyTwentyThirdMigration();
    current = 23;
  }

  if (current < 24) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "024_sale_taxable_revenue.sql"), "utf8");
    const applyTwentyFourthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (24)").run();
    });
    applyTwentyFourthMigration();
    current = 24;
  }

  if (current < 25) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "025_location_categories.sql"), "utf8");
    const applyTwentyFifthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (25)").run();
    });
    applyTwentyFifthMigration();
    current = 25;
  }

  if (current < 26) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "026_purchase_supplier_links.sql"), "utf8");
    const applyTwentySixthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (26)").run();
    });
    applyTwentySixthMigration();
    current = 26;
  }

  if (current < 27) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "027_purchase_return_gst.sql"), "utf8");
    const applyTwentySeventhMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (27)").run();
    });
    applyTwentySeventhMigration();
    current = 27;
  }

  if (current < 28) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "028_product_tax_metadata.sql"), "utf8");
    const applyTwentyEighthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (28)").run();
    });
    applyTwentyEighthMigration();
    current = 28;
  }

  if (current < 29) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "029_persistent_login_throttling.sql"), "utf8");
    const applyTwentyNinthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (29)").run();
    });
    applyTwentyNinthMigration();
    current = 29;
  }

  if (current < 30) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "030_sale_request_fingerprints.sql"), "utf8");
    const applyThirtiethMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (30)").run();
    });
    applyThirtiethMigration();
    current = 30;
  }

  if (current < 31) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "031_paired_shop_devices.sql"), "utf8");
    const applyThirtyFirstMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (31)").run();
    });
    applyThirtyFirstMigration();
    current = 31;
  }

  if (current < 32) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "032_lan_request_replay.sql"), "utf8");
    const applyThirtySecondMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (32)").run();
    });
    applyThirtySecondMigration();
    current = 32;
  }

  if (current < 33) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "033_exact_damage_cost.sql"), "utf8");
    const applyThirtyThirdMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (33)").run();
    });
    applyThirtyThirdMigration();
    current = 33;
  }

  if (current < 34) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "034_damage_idempotency.sql"), "utf8");
    const applyThirtyFourthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (34)").run();
    });
    applyThirtyFourthMigration();
    current = 34;
  }

  if (current < 35) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "035_supplier_legacy_link_immutability.sql"), "utf8");
    const applyThirtyFifthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (35)").run();
    });
    applyThirtyFifthMigration();
    current = 35;
  }

  if (current < 36) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "036_exact_sale_cost_layers.sql"), "utf8");
    const applyThirtySixthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (36)").run();
    });
    applyThirtySixthMigration();
    current = 36;
  }

  if (current < 37) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "037_sale_hsn_snapshot.sql"), "utf8");
    const applyThirtySeventhMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (37)").run();
    });
    applyThirtySeventhMigration();
    current = 37;
  }

  if (current < 38) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "038_sale_product_name_snapshot.sql"), "utf8");
    const applyThirtyEighthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (38)").run();
    });
    applyThirtyEighthMigration();
    current = 38;
  }

  if (current < 39) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "039_customer_accounts_ledger.sql"), "utf8");
    const applyThirtyNinthMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (39)").run();
    });
    applyThirtyNinthMigration();
    current = 39;
  }

  if (current < 40) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "040_customer_account_allocations.sql"), "utf8");
    const applyFortiethMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (40)").run();
    });
    applyFortiethMigration();
    current = 40;
  }

  if (current < 41) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "041_batch_source_provenance.sql"), "utf8");
    const applyFortyFirstMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (41)").run();
    });
    applyFortyFirstMigration();
    current = 41;
  }

  if (current < 42) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "042_damage_source_layers.sql"), "utf8");
    const applyFortySecondMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (42)").run();
    });
    applyFortySecondMigration();
    current = 42;
  }

  if (current < 43) {
    const migration = fs.readFileSync(path.join(__dirname, "migrations", "043_purchase_supplier_bill_date.sql"), "utf8");
    const applyFortyThirdMigration = db.transaction(() => {
      db.exec(migration);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (43)").run();
    });
    applyFortyThirdMigration();
    current = 43;
  }

  if (current > SCHEMA_VERSION) {
    db.close();
    throw new Error("This database was created by a newer Shekh Stock version. Update the application before opening it.");
  }

  return {
    db,
    databasePath,
    schemaVersion: current,
    close: () => db.close(),
    encrypted,
    backup: async (destinationPath) => encrypted
      ? backupEncryptedDatabase({ database:db, key:options.key, destinationPath })
      : db.backup(destinationPath)
  };
}

function openEncryptedDatabase(userDataPath, { key, databasePath } = {}) {
  return openDatabase(userDataPath, { key, databasePath, Database:CipherDatabase });
}

module.exports = { openDatabase, openEncryptedDatabase, SCHEMA_VERSION };
