const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");

const SCHEMA_VERSION = 1;

function openDatabase(userDataPath) {
  fs.mkdirSync(userDataPath, { recursive: true });
  const databasePath = path.join(userDataPath, "shekh-stock.sqlite");
  const db = new Database(databasePath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const current = db.prepare("SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations").get().version;
  if (current < 1) {
    const schemaPath = path.join(__dirname, "schema.sql");
    const schema = fs.readFileSync(schemaPath, "utf8");
    const applyInitialSchema = db.transaction(() => {
      db.exec(schema);
      db.prepare("INSERT INTO schema_migrations(version) VALUES (?)").run(1);
    });
    applyInitialSchema();
  }

  return {
    db,
    databasePath,
    schemaVersion: SCHEMA_VERSION,
    close: () => db.close(),
    backup: async (destinationPath) => db.backup(destinationPath)
  };
}

module.exports = { openDatabase, SCHEMA_VERSION };
