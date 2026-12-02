# Shekh Stock SQLite foundation

The desktop app keeps its database under Electron's per-user application data directory as `shekh-stock.sqlite`. It is not stored inside the installation folder, so normal app updates do not overwrite it.

## Current schema (version 1)

The initial schema creates locations, users, products, inventory balances, stock movements, IMEI devices, sales, sale items, transfers, transfer items, audit logs, and app settings. Quantities are numeric; currency values are stored as integer minor units (paise) to avoid floating-point currency errors.

## Important status

This schema is the foundation only. Existing HTML workflows still use LocalStorage and have not yet been migrated to SQLite. Do not enter live business data in this unfinished desktop build. A later migration will add validated preview/import and backup-before-import.

The first run creates the schema transactionally. Future schema changes must use a new numbered migration; do not edit an already released migration.
