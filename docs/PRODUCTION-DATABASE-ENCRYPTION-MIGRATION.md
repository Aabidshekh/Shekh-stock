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
- `electron/security/plaintext-migration.cjs` migrates logical schema and rows into an encrypted main database. It creates and keys the candidate first, then opens the original plaintext source through a separate OS-level read-only SQLite connection. It uses no `ATTACH` and creates no plaintext staging database; it requires in-memory SQLite temp storage, holds a consistent read transaction, preserves rowids/AUTOINCREMENT sequence values and SQLite metadata, and compares streaming per-table row-data digests before publishing the candidate.
- Migration candidates are encrypted before any database page is written. Startup cleanup removes interrupted encrypted candidates and sidecars from both the database and backup directories; no additional plaintext staging database is created.
- The migration receipt is HMAC-authenticated with the database key and binds the exact source digest and exact encrypted pre-migration backup digest. A missing receipt can be reconstructed only when a full logical comparison proves the active encrypted database and original plaintext database still match; otherwise startup stops and preserves both files.
- Owner Settings offers plaintext database removal only after verifying the active encrypted database, exact encrypted backup bytes, signed receipt, unchanged source digest and absence of SQLite sidecars. A second owner confirmation is required. This is ordinary file deletion, not forensic SSD erasure.
- At startup, known SQLite backup files in the default and configured backup folders are checked by their file header and old plaintext backups are moved to clearly labelled quarantine names that retain their `.sqlite` or `.db` extension. The active database is explicitly excluded. They are not deleted; the owner is warned. Restore requires explicit consent and converts the selected plaintext backup to an encrypted backup before staging it.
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
6. Create the encrypted active database by streaming schema objects, rows, rowids and sequence high-water marks from a separate OS read-only source connection held in one consistent read transaction.
7. Verify the encrypted candidate with the key, `quick_check`, foreign-key checks, exact schema comparison, row counts, per-table data digests, SQLite metadata and 64-bit sequence values before publishing it.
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
- Legacy plaintext backups are not accepted as encrypted backups. Automatic backups are quarantined, not silently deleted. Restore requires an explicit owner conversion confirmation; the original selected file remains unchanged.

## Verification already performed

- Windows CI has passed a full run for the production migration, legacy-backup conversion, encrypted SQLite/WAL/wrong-key checks, Windows installer build, Electron native-module verification and async safeStorage/DPAPI checks on the tested commit.
- Follow-up CI runs cover signed receipt loss/tampering, backup quarantine and async restore verification. The latest branch changes still require a final green run before release; a green earlier commit does not certify later changes.
- No user's existing database has been migrated by this code in this development workflow.

## Remaining release gates

- All current Windows CI runs must pass after the production startup and backup/restore integration changes.
- Test actual packaged Electron startup, first-run recovery setup, legacy conversion, wrong/missing key recovery, and owner recovery-code rotation.
- Test encrypted automatic/manual/pre-import/pre-restore backups and encrypted restore, including interruption/rollback.
- Keep quarantined plaintext backups until the owner has reviewed them; verify restore conversion and any manual backup-directory choices.
- Add/finish disk-full and corrupted recovery-record tests; re-run power-loss and restore interruption tests on the final branch tip.
- Verify stock quantities, IMEIs, sales, purchase/supplier ledgers, GST data and audit history against a real owner-approved test database.
- Perform owner-side Windows PC acceptance and an off-device recovery-code/backup drill before enabling LAN host/client features.

## Sequencing

Finish and verify the encrypted production database and backup/restore lifecycle first. Only then resume central-host pairing, TLS, shop-client transport and multi-PC tests. LAN access remains disabled meanwhile.
