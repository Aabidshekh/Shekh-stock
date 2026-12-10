# Shekh Stock Database Encryption Plan

**Status:** Design only; no database encryption code has been enabled yet.  
**Reviewed:** 10 December 2026  
**Current desktop baseline:** Electron 45.6.0, Node 22, better-sqlite3 13.2.0, SQLite WAL mode, schema version 29.

## Objective

Protect the SQLite database and every backup against offline copying or casual inspection, without risking loss of shop records. Encryption must fail closed: if the key is missing or cannot be decrypted, the app must not silently create a new empty database or fall back to plaintext.

## Compatibility assessment

- The current Electron version (45.6.0) is within the runtime range advertised by better-sqlite3-multiple-ciphers 13.2.0 (Electron 35+, Node 22+), and the package publishes Windows x64 prebuilds. A Windows CI build is still required before adoption.
- The package supports authenticated encryption ciphers and documents the default ChaCha20-Poly1305 (sqleet) scheme. It also supports SQLCipher AES-256. The exact cipher and parameters must be explicitly pinned in code and tested rather than relying on an implicit default.
- Electron 45 deprecates the synchronous safeStorage methods. The key wrapper must use the asynchronous safeStorage API. On Windows, safeStorage uses DPAPI and protects against other Windows users, but not malware or other processes running as the same Windows user.
- The database currently uses WAL. Migration, checkpointing, backup, restore, and shutdown must account for the main database plus WAL/SHM sidecars. No copy of a live database file should be treated as a complete backup unless created by the database backup API or after a controlled checkpoint/close.

## Proposed key architecture

1. Generate a cryptographically random 256-bit database key on first launch.
2. Store only the key encrypted by Electron safeStorage (async API) in the app's user-data directory. Restrict file permissions where practical.
3. Open the encrypted SQLite connection with the explicitly selected authenticated cipher and key before issuing any schema/query statements.
4. Keep the raw key only in main-process memory for the lifetime of the database connection; never expose it to the renderer, logs, IPC responses, crash reports, or installer.
5. Provide an owner-controlled recovery mechanism. A DPAPI-protected local key alone is not portable to a replacement Windows installation or another PC. The recovery mechanism should wrap the same random database key using a separate owner-held recovery secret, and should be tested before encrypted backups become the only backups.
6. Never include the raw database key or recovery secret in a backup filename, metadata, audit log, or repository.

## Existing plaintext database migration

Migration must be a separate, explicit startup phase before the normal database is opened:

1. Acquire a single-instance/migration lock and ensure all Shekh Stock processes are closed.
2. Make a verified, untouched copy of the original plaintext database using SQLite's backup API; preserve it until the new encrypted database has passed verification.
3. Open the source as plaintext and create a new temporary encrypted database with the new key. Copy data using SQLite's supported backup/serialization mechanism, not by editing raw database bytes.
4. Verify schema version, row counts and critical invariants, foreign keys, integrity check, and application-level reconciliation on the encrypted copy.
5. Checkpoint and close the encrypted DB cleanly. Confirm the encrypted file cannot be opened as ordinary plaintext SQLite.
6. Atomically swap the encrypted file into place only after verification. Keep a clearly named rollback copy until the first successful encrypted launch and backup.
7. If any step fails, leave the original database untouched and show a clear recovery error. Never overwrite the only usable copy.

## Backup and restore requirements

- Every automatic, manual, pre-import, and restore-safety backup must use the encrypted database provider and preserve encryption.
- Backup verification must open with the correct key and run integrity and foreign-key checks; it must not open encrypted files as ordinary plaintext SQLite.
- Restore must verify the selected backup, key/recovery secret, schema compatibility, and integrity before replacing the live DB.
- Restore failure must leave the existing live database recoverable. Reopening/relaunching must not accidentally initialize an empty database.
- Test interrupted backups, interrupted migration, corrupt files, wrong keys, missing key files, disk-full conditions, and recovery on a different Windows user/PC.
- The recovery secret must be stored separately from the backup drive. A backup and its only recovery secret must never be kept together.

## Test matrix before release

- Fresh install creates encrypted DB and opens it after restart.
- Existing schema v1–v29 plaintext database upgrades without row loss.
- Encrypted DB remains encrypted after normal writes, WAL checkpoint, app shutdown, and restart.
- All backup paths produce encrypted backups; restore works with correct key and fails safely with wrong/missing key.
- Recovery to a different Windows profile/PC works using the owner recovery mechanism.
- Interrupted conversion preserves the original plaintext DB and can safely retry.
- Windows x64 installer rebuilds with native dependency packaged correctly under ASAR.
- Full automated suite plus real Electron/SQLite integration tests pass.

## Important limitations

- DPAPI/safeStorage protects the local key from other Windows accounts, not from malware running as the same user or a fully compromised Windows account.
- Encryption at rest does not prevent an authorized app user from viewing data or a compromised running app from reading it.
- Database encryption alone does not replace Windows Device Encryption/BitLocker, strict Windows account permissions, offline backup copies, or physical security.
- The current app opens a local SQLite database in the local Windows user-data directory. This encryption design does not by itself create a shared multi-PC database/server for all shops.

## Go/no-go gate

Do not replace the existing SQLite driver or migrate any user's database until a working prototype proves: Windows Electron compatibility, authenticated encryption, WAL behavior, encrypted backup/restore, cross-PC recovery, and rollback. The current plaintext DB and existing backup flow must remain intact until every gate passes.
