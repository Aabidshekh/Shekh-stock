# Production Database Encryption

**Status:** Production integration in progress; do not treat the current branch as a released encrypted build.
**Target branch:** `desktop-foundation`

## Safety rules

- The active desktop database must be encrypted; no plaintext fallback is allowed.
- A missing/wrong key, unknown file format, or failed integrity check must stop startup. Never silently create an empty replacement database.
- Never overwrite or delete the original plaintext database during first conversion.
- Only publish a backup after verifying it with the expected key.
- Never store the recovery code beside the database, DPAPI-protected key file, or backups.
- LAN hosting and shop-client connections remain disabled until production encryption and restore gates pass.

## Current implementation

- `electron/security/encrypted-sqlite.cjs` provides the SQLite3 Multiple Ciphers open, verify, backup and encrypted-file helpers.
- `electron/security/database-key-store.cjs` stores the 256-bit database key through Electron asynchronous safeStorage (Windows DPAPI). It also supports re-protecting a key recovered with the owner recovery code.
- `electron/security/recovery-key.cjs` wraps the database key under a separate high-entropy recovery code.
- `electron/security/plaintext-migration.cjs` migrates logical schema and rows into an encrypted main database. It attaches the original plaintext source with an explicit empty key, writes only to the encrypted main database, uses in-memory SQLite temp storage, preserves rowids/AUTOINCREMENT sequence values, and leaves the source file unchanged.
- Migration candidates are encrypted before the source is attached. Startup cleanup removes interrupted migration candidates and sidecars.
- `electron/security/encrypted-startup.cjs` handles format checks, DPAPI key loading/recovery, owner consent, recovery-code confirmation, encrypted pre-migration backup, and legacy conversion.
- The active database filename is `shekh-stock.encrypted.sqlite`. A legacy `shekh-stock.sqlite` is preserved unchanged until the owner verifies the new database and backup; it is not automatically deleted.
- `electron/database/database.cjs` now has an encrypted provider path. Production startup uses it; the ordinary provider remains for explicit legacy/test paths only.
- Production backup and restore entry points are being switched to the encrypted provider and active key. Interrupted encrypted backup temporary files are cleaned on startup.
- Owner Settings now exposes recovery-code regeneration. The previous recovery code remains valid unless the owner confirms the replacement code.

## Migration procedure

1. Stop normal application database activity and inspect the legacy file read-only.
2. Verify the plaintext source with SQLite `quick_check` and `foreign_key_check`; collect schema version, table count and row counts.
3. Ask the owner to approve conversion.
4. Load/create the DPAPI-protected key and require the owner to confirm that the recovery code has been saved separately.
5. Create a digest-named encrypted pre-migration backup. If the source bytes change, a different backup path is used; an existing backup is never silently overwritten.
6. Create the encrypted active database by copying schema objects, rows, rowids and sequence high-water marks from the attached plaintext source.
7. Verify the encrypted candidate with the key, `quick_check`, foreign-key checks, schema comparison and row-count comparison before publishing it.
8. Open the encrypted database and apply any outstanding schema migrations.
9. Keep the original plaintext file unchanged for rollback. The app informs the owner where it remains; remove it only after owner acceptance and a verified separate backup.

The source file is not modified during conversion. No additional plaintext staging database is created. A forced process termination test verifies that the candidate remains encrypted and startup cleanup removes it.

## Key recovery

- The DPAPI-protected key file is local to the Windows user/device context.
- The recovery record contains encrypted key material only; the recovery code itself is shown to the owner and is not persisted by the app.
- If the DPAPI key file is missing/corrupt while an encrypted database exists, startup asks the owner to select a separate text file containing the recovery code. The recovered key must authenticate the database and is then re-protected by DPAPI.
- If Windows secure storage is unavailable, recovery cannot be completed and startup fails closed.
- The owner can regenerate a recovery code from Settings while signed in on the current PC. The old code is replaced only after the owner confirms saving the new one.

## Backup and restore

- Automatic, manual, pre-import and pre-restore backups must use the encrypted database backup wrapper and be verified with the active key.
- Restore inspects and stages the encrypted backup using the active key, creates an encrypted safety backup, and verifies the staged database before replacing the active database.
- A successful restore or a verified rollback requires a clean app restart. If rollback itself fails, the app must not restart into a possibly empty database; the preserved file path is reported for recovery.
- Interrupted backup temporary files are removed on the next backup-service startup.
- Legacy plaintext backups are not accepted as encrypted backups. They require an explicit conversion/recovery path; do not silently use them.

## Verification already performed

- Windows CI previously passed the isolated encrypted SQLite prototype, encrypted WAL/backup checks, wrong-key rejection, DPAPI/safeStorage verification, Windows installer build, full production schema v31 comparison, and an abrupt process-termination migration test.
- Additional production provider/startup/restore integration tests are being run on this branch. A green prototype run alone does not mean the installed production app is fully migrated.
- No user's existing database has been migrated by this code in this development workflow.

## Remaining release gates

- All current Windows CI runs must pass after the production startup and backup/restore integration changes.
- Test actual packaged Electron startup, first-run recovery setup, legacy conversion, wrong/missing key recovery, and owner recovery-code rotation.
- Test encrypted automatic/manual/pre-import/pre-restore backups and encrypted restore, including interruption/rollback.
- Convert or explicitly quarantine existing plaintext backups without deleting them silently.
- Add disk-full, corrupted recovery record, power-loss and restore interruption tests.
- Verify stock quantities, IMEIs, sales, purchase/supplier ledgers, GST data and audit history against a real owner-approved test database.
- Perform owner-side Windows PC acceptance and an off-device recovery-code/backup drill before enabling LAN host/client features.

## Sequencing

Finish and verify the encrypted production database and backup/restore lifecycle first. Only then resume central-host pairing, TLS, shop-client transport and multi-PC tests. LAN access remains disabled meanwhile.
