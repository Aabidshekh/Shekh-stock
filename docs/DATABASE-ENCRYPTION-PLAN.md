# Shekh Stock Database Encryption Plan

**Status:** Historical design/prototype record — superseded by `docs/PRODUCTION-DATABASE-ENCRYPTION-MIGRATION.md`. Current Windows package/test baseline is schema v38 / Windows CI #1789 (run `50786160245`) SUCCESS: 410/410 application tests, 1/1 signed fixture, 29/29 encrypted-storage tests, 0 known dependency vulnerabilities, and Windows installer/upgrade/reinstall/uninstall/recovery/native SQLite/DPAPI gates passed. Renderer packaging fix is included. Real-PC acceptance (power-loss durability, second-drive backup/restore and replacement-profile recovery) remains pending. Proposal and “Production integration still required” sections below are historical design notes, not current implementation status.  
**Reviewed:** 10 December 2026  
**Prototype CI:** Windows workflow run #1019, tested head `f696d63e0e22db9b5c62da0b48d7b65aea6a7e5c`  
**Prototype verification:** 199 application tests passed; 25 isolated encryption, backup, restore, recovery and migration tests passed; Electron 45 native-module smoke test passed; real Electron async safeStorage/Windows DPAPI round-trip passed; Windows x64 installer built successfully.  
**Installer artifact:** ID `16409483341`, 130,383,014 bytes; SHA-256 `9db42713c476dfe4d3e20c73ca33cc4b7fe4d89ac0e5dd575fe212371971d418`. Unsigned.  
**Historical prototype baseline (10 December 2026):** Electron 45.6.0, Node 22, better-sqlite3 13.2.0, SQLite WAL mode, schema version 29. This line is not the current application baseline.

## Objective

Protect the SQLite database and every backup against offline copying or casual inspection, without risking loss of shop records. Encryption must fail closed: if the key is missing or cannot be decrypted, the app must not silently create a new empty database or fall back to plaintext.

## Compatibility assessment

- `better-sqlite3-multiple-ciphers@13.2.0` advertises Windows x64 prebuilds and Electron 35+/Node 22+ support. Its native module passed isolated Windows Node 22 tests and a separate Electron 45.6.0 runtime smoke test that created an encrypted database, backed it up, restored it, and read it back. The production app still uses the original `better-sqlite3` dependency; the cipher module remains isolated under `security-prototype` and is not included in the production app package.
- The prototype selects the `chacha20` cipher (sqleet ChaCha20-Poly1305). SQLite3 Multiple Ciphers documents this authenticated cipher as its recommended default. The prototype explicitly sets the cipher before applying a 32-byte random key using the library's binary `.key(Buffer)` API.
- The prototype verifies database creation, encrypted file header, correct-key reopen, wrong-key rejection, WAL recovery, `VACUUM INTO` encrypted backup, restore rollback, and plaintext SQLite unreadability. It also converts a representative plaintext schema-v29 test database copy using `.rekey(Buffer)`, preserving sample rows, indexes and triggers while leaving the original file unchanged. This is not yet a migration of a real Shekh Stock user database.
- Electron 45 deprecates synchronous safeStorage methods. Any production key wrapper must use `isAsyncEncryptionAvailable()`, `encryptStringAsync()`, and `decryptStringAsync()`. On Windows, safeStorage uses DPAPI and protects against other Windows users, but not malware or other processes running as the same Windows user.
- An isolated key-store helper demonstrates 256-bit key creation, protected ciphertext persistence, restart recovery, re-encryption handling, and fail-closed behavior for missing/corrupt keys. Its unit tests use a fake safeStorage provider. A Windows CI smoke test launched Electron 45.6.0, confirmed async safeStorage availability, encrypted/decrypted a random key using Windows DPAPI, and reopened the same protected key through the helper.
- The owner recovery prototype wraps the database key with HKDF-SHA256 and AES-256-GCM. The recovery secret is 32 random bytes represented as a 43-character base64url code; the recovery record contains only wrapped key material. Tests verify wrong-code rejection, tamper rejection, and simulated restore to a fresh host profile. This is a simulation on CI, not a physical second-PC recovery test.
- The database currently uses WAL. Migration, checkpointing, backup, restore, and shutdown must account for the main database plus WAL/SHM sidecars. Never copy only the main DB file while an uncheckpointed WAL may contain committed data.

## Proposed key architecture

1. Generate a cryptographically random 256-bit database key on first launch.
2. Store only the key encrypted by Electron safeStorage (async API) in the app's user-data directory. Restrict file permissions where practical.
3. Open the encrypted SQLite connection with `PRAGMA cipher='chacha20'` and the binary key before issuing any schema/query statements.
4. Keep the raw key only in main-process memory for the lifetime of the database connection; never expose it to the renderer, logs, IPC responses, crash reports, or installer.
5. Electron single-instance locking is now implemented before the app opens SQLite. A second launch exits and focuses the first window; unit and main-startup-order regression tests passed in run #1019. Keep this lock in place before any future key creation or database migration.
6. Provide an owner-controlled recovery mechanism. A DPAPI-protected local key alone is not portable to a replacement Windows installation or another PC. The recovery mechanism should wrap the same random database key using a separate owner-held recovery secret, and should be tested before encrypted backups become the only backups.
7. Never include the raw database key or recovery secret in a backup filename, metadata, audit log, or repository.

## Existing plaintext database migration

Migration must be a separate, explicit startup phase before the normal database is opened:

1. Acquire the Electron single-instance lock (now implemented) and a migration-specific lock/journal before conversion. Ensure all Shekh Stock processes are closed.
2. Make a verified, untouched copy of the original plaintext database; preserve it until the new encrypted database has passed verification.
3. Open the source as plaintext and create a new temporary encrypted database with the new key. The current `better-sqlite3` backup helper cannot be assumed to preserve encryption: its destination connection must be explicitly keyed or the migration must use another tested encryption-aware transfer method. Never accept a plaintext destination as an encrypted backup.
4. Verify schema version, row counts and critical invariants, foreign keys, integrity check, and application-level reconciliation on the encrypted copy.
5. Checkpoint and close the encrypted DB cleanly. Confirm the encrypted file cannot be opened as ordinary plaintext SQLite.
6. Atomically swap the encrypted file into place only after verification. Keep a clearly named rollback copy until the first successful encrypted launch and backup.
7. If any step fails, leave the original database untouched and show a clear recovery error. Never overwrite the only usable copy.

## Backup and restore requirements

- Every automatic, manual, pre-import, and restore-safety backup must use the encrypted database provider and preserve encryption.
- The existing `better-sqlite3` backup method creates its destination connection internally. Do not assume it carries the source encryption key to that destination. The isolated prototype currently checks that backup either produces a genuinely encrypted file or fails without leaving a plaintext SQLite fallback; a dedicated encrypted backup provider still needs to be selected and verified.
- Backup verification must open with the correct key and run integrity and foreign-key checks; it must not open encrypted files as ordinary plaintext SQLite.
- Restore must verify the selected backup, key/recovery secret, schema compatibility, and integrity before replacing the live DB.
- Restore failure must leave the existing live database recoverable. Reopening/relaunching must not accidentally initialize an empty database.
- Test interrupted backups, interrupted migration, corrupt files, wrong keys, missing key files, disk-full conditions, and recovery on a different Windows user/PC.
- The recovery secret must be stored separately from the backup drive. A backup and its only recovery secret must never be kept together.

## Shared-shop architecture dependency

The current desktop branch opens a local SQLite file under each Windows user's application-data directory. This is not yet the centralized offline server architecture needed for multiple shops to share one stock database. DPAPI-protected keys are tied to the Windows user/profile that protects them; copying the protected key file to another shop PC will not make it decryptable there. Before production encryption, the database-host model must be fixed: ideally the central offline host owns the encrypted DB and key, while shop clients communicate with a permission-checked local service rather than opening the same SQLite file directly over a network share. The owner recovery process must also be able to restore the database on a replacement host.

## Test matrix before release

- Fresh install creates encrypted DB and opens it after restart.
- Existing schema v1–v29 plaintext database upgrades without row loss.
- Encrypted DB remains encrypted after normal writes, WAL checkpoint, app shutdown, and restart.
- All backup paths produce encrypted backups; restore works with correct key and fails safely with wrong/missing key.
- Recovery to a different Windows profile/PC works using the owner recovery mechanism.
- Interrupted conversion preserves the original plaintext DB and can safely retry.
- Actual Electron safeStorage/DPAPI integration is tested in a running Windows Electron process.
- Windows x64 installer rebuilds with the encrypted native dependency packaged correctly under ASAR.
- Full automated suite plus real Electron/SQLite integration tests pass.

## Prototype results and boundaries

The isolated prototype currently covers:

- Authenticated ChaCha20-Poly1305 encrypted SQLite creation, correct-key reopen, wrong-key rejection and encrypted WAL recovery.
- Encrypted backup using `VACUUM INTO`, with an encrypted-header check, integrity/foreign-key checks, and rejection of plaintext fallback.
- Encrypted restore using a staged copy, verification before replacement, rollback after a simulated interrupted rename, and refusal when either source or destination has WAL/SHM sidecars.
- Owner recovery-code wrapping and a simulated replacement-host restore.
- Plaintext-to-encrypted conversion of a copied schema-v29 sample database using `.rekey(Buffer)`; original plaintext source remains untouched. Indexes, triggers and sample rows are verified.
- Cleanup of recognized orphaned migration staging files left by an interrupted conversion.
- Electron 45.6.0 native-module runtime test and real async safeStorage/DPAPI round-trip on Windows CI.

The 25 prototype tests are separate from the 194 application regression tests. CI does not run these prototype helpers against the live app database.

## Production integration still required

1. Decide and implement the central offline host/client architecture first. The host must own the one encrypted database and its key; shop clients must not receive the database key or open the SQLite file directly.
2. Add a single-instance/migration lock before key creation, startup cleanup, migration, backup and restore.
3. Move the encrypted driver, key-store and backup provider into the production app, rebuild/package the native module under Electron ASAR, and test the packaged installer itself. The current smoke test loads the module from the isolated prototype folder, not from the installed production app.
4. Replace every plaintext backup path: automatic daily backups, manual export, pre-import/pre-migration safety backups, and restore pre-backup. Current source still contains direct `database.backup()` calls and plaintext `verifySQLiteBackup()`.
5. Persist a recovery record with each encrypted backup while keeping the recovery code separate from the backup drive. Add owner UI to export/print the recovery code, confirm it has been saved, and restore on a replacement Windows host.
6. Build a journaled, crash-safe production migration that preserves the original DB, verifies all business-table counts and constraints, atomically swaps the encrypted DB, and can recover after power loss at every step.
7. Keep temporary plaintext conversion copies in a tightly ACL-restricted user-data staging folder. Startup must clean orphaned staging files only after acquiring the single-instance lock. Enable BitLocker/Device Encryption before migration where possible: deleting a plaintext temp file on an SSD is not a guarantee that old flash cells or unallocated blocks are physically erased.
8. Test real power loss, disk full, locked files, corrupt backup, wrong/missing recovery code, full database scale, and restore to a separate Windows profile and physical replacement PC.

## Important non-goals

- The current app is still plaintext at rest. The prototype is not an app-level encryption release.
- The Windows installer built by these workflows is the existing non-encrypted app installer and is not code-signed.
- A passing smoke test does not prove resistance to malware running as the same Windows user or a fully compromised Windows host.
- The central offline multi-shop server/client service has not yet been implemented.

## Important limitations

- DPAPI/safeStorage protects the local key from other Windows accounts, not from malware running as the same user or a fully compromised Windows account.
- Encryption at rest does not prevent an authorized app user from viewing data or a compromised running app from reading it.
- Database encryption alone does not replace Windows Device Encryption/BitLocker, strict Windows account permissions, offline backup copies, or physical security.
- This encryption design does not by itself create a shared multi-PC database/server for all shops.

## Go/no-go gate

Do not replace the production SQLite driver or migrate any user's database until a working prototype proves: Windows Electron compatibility, authenticated encryption, WAL behavior, encrypted backup/restore, cross-PC recovery, and rollback. The current plaintext DB and existing backup flow must remain intact until every gate passes.
