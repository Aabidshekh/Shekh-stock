# Production Database Encryption Migration Plan

**Status:** Design and release gate; production encryption is not enabled.
**Target branch:** `desktop-foundation`

## Non-negotiable safety rules

- Never open an existing plaintext database as an encrypted database, or an encrypted database as plaintext.
- Never create a new empty database when the existing database or its key cannot be opened.
- Never delete or overwrite the original database during conversion.
- Never publish a backup until its integrity has been checked with the expected key.
- Never store the recovery code beside the database, DPAPI-protected key file, or encrypted backups.
- Do not enable LAN hosting or shop-client connections until the production host opens only the encrypted database.

## Current state verified in source

- `electron/database/database.cjs` opens `shekh-stock.sqlite` using the ordinary `better-sqlite3` provider and applies schema migrations through version 31.
- `electron/backup/automatic.cjs`, `electron/backup/restore.cjs`, and several import flows assume ordinary SQLite files and use the plaintext backup verifier.
- `security-prototype/key-store.cjs` creates/loads a 256-bit key protected by Electron asynchronous safeStorage (Windows DPAPI).
- `security-prototype/recovery-key.cjs` wraps a database key under a separate recovery code.
- `security-prototype/encrypted-backup.cjs` uses `better-sqlite3-multiple-ciphers` and verifies encrypted snapshots.
- Windows CI has smoke-tested the encrypted SQLite provider and async safeStorage/DPAPI, but these prototype modules are not wired into the production app.

## Required production design

### 1. Explicit database format detection

At startup, inspect the database file before opening it with a SQLite provider:

- Missing file: create a new encrypted database only after secure key storage and recovery setup have completed.
- Existing plaintext SQLite header: enter the one-time migration path; do not silently convert during an ordinary startup.
- Existing encrypted database: load its protected key and verify the database before exposing services.
- Unknown, truncated, corrupt, or mismatched format/key: stop startup with a clear recovery message. Never initialize a replacement database automatically.

Format detection must be bounded, read-only, and covered by tests for empty, truncated, plaintext, encrypted, and unknown files.

### 2. One-time legacy conversion

The migration must be an explicit owner-confirmed maintenance operation:

1. Stop all database writes and automatic backup jobs; close all database connections.
2. Checkpoint and close the source database cleanly.
3. Create a unique, non-overwriting pre-migration backup using the current supported plaintext backup path.
4. Verify the backup with SQLite integrity and foreign-key checks; record its path and SHA-256 digest in the migration report.
5. Read the source in read-only mode and collect reconciliation facts: schema version, table row counts, locations, product/batch quantities, IMEI counts, sales/purchase totals, and ledger totals.
6. Create an encrypted candidate database at a new temporary path with a newly generated key protected by Windows safeStorage.
7. Copy logical database contents into the encrypted candidate using a supported, tested migration method. Do not copy SQLite/WAL files at the filesystem level while open.
8. Apply/confirm schema migrations on the candidate, run quick/integrity and foreign-key checks, and compare all reconciliation facts. Any unexplained difference aborts the operation.
9. Create and verify an encrypted backup of the candidate. Verify recovery-code unwrap in a controlled test without logging or persisting the recovery code.
10. Close the candidate, atomically stage it for activation, and retain the original plaintext database and verified pre-migration backup untouched until owner acceptance.
11. Write a migration receipt containing versions, timestamps, counts, digests, and outcome—but no passwords, keys, or recovery code.

The conversion must be restartable after interruption. A partial candidate is never treated as the active database.

### 3. Key custody and recovery

- Keep the database key only in host process memory while the database is open; zero temporary key buffers when practical.
- Store the host key only through Electron asynchronous safeStorage. Fail closed if DPAPI-backed storage is unavailable.
- Generate a separate high-entropy recovery code and show it to the owner once during a guided setup. Require confirmation that it has been saved outside this PC before activation.
- Store only the authenticated encrypted recovery record beside host application data; the recovery code itself must not be stored there.
- Recovery to replacement hardware must require the encrypted database/backup plus the separately-held recovery code. Test wrong-code, altered-record, missing-key, and lost-host scenarios.
- Explain that DPAPI protection is tied to the Windows user/device context; a copied app folder alone must not be sufficient to decrypt the database.

### 4. Backup, restore, imports, and maintenance

Replace all production plaintext assumptions as one coordinated change:

- Automatic backups, manual backups, pre-import safety backups, pre-restore safety backups, and database restore must use the encrypted provider and verify with the active key.
- Restore must stage and verify the encrypted candidate before replacing the active database; preserve rollback capability until the app successfully reopens it.
- Import workflows must create encrypted pre-import backups.
- Do not leave plaintext temporary database files behind. Any unavoidable migration-only plaintext copy must be access-restricted, explicitly disclosed, verified, and removed only after owner acceptance and a successful encrypted backup.
- Update backup filename filters, status UI, disk-space checks, retention/pruning, and recovery documentation for the encrypted format.
- Keep the existing plaintext restore path only for an explicit, owner-authorized legacy import/migration tool; never let it overwrite an encrypted active database.

### 5. Production release gates

The production integration is not complete until automated tests cover:

- New encrypted database creation and reopen across app restart.
- Existing plaintext v31 migration preserving all rows, constraints, IMEIs, stock quantities, financial totals, and audit history.
- Interruption at every migration stage, safe retry, and rollback to the untouched original.
- Wrong/missing DPAPI key, unavailable safeStorage, corrupt key record, wrong recovery code, and recovery on a replacement Windows profile/device.
- Encrypted automatic/manual/pre-import/pre-restore backups, retention, restore, and rollback.
- WAL checkpoint/close behavior, concurrent access, power-loss simulation, and disk-full failures.
- No plaintext database header in any production backup or temporary output after migration.
- Existing application tests and a Windows installer build.
- A documented owner acceptance procedure and verified off-device recovery copy.

## Sequencing decision

Implement the production encrypted database provider and key/recovery lifecycle first. Then migrate backup/restore/import flows. Only after those pass on Windows should the central host server be connected to the encrypted database. LAN transport remains disabled during this work.
