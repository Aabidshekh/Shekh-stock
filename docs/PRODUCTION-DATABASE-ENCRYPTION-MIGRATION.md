> **Status reconciliation — 21 December 2026 / schema v38 / Windows CI #1789**
> This document's implementation description is current for the encrypted database and backup/restore path, with the corrections below. CI verification is recorded in `docs/OWNER-WINDOWS-ACCEPTANCE.md`; real-PC migration, recovery, backup and restore acceptance is still pending. LAN transport is also implemented, but remains disabled by default pending physical multi-PC acceptance.

# Production Database Encryption

**Status:** Production encryption and backup/restore integration are implemented on `desktop-foundation`; owner-PC acceptance and release are still pending. Do not treat this branch as an already-migrated user database.
**Target branch:** `desktop-foundation`

## Safety rules

- The active desktop database must be encrypted; no plaintext fallback is allowed.
- A missing/wrong key, unknown file format, or failed integrity check must stop startup. Never silently create an empty replacement database.
- Never overwrite or delete the original plaintext database during first conversion.
- Only publish a backup after verifying it with the expected key.
- Never store the recovery code beside the database, DPAPI-protected key file, or backups.
- The LAN host is off by default and starts only through an owner-authenticated action. The encrypted database/key remain on the host; paired clients use the private-LAN service. CI gates pass, but multi-PC production use still requires real-PC acceptance.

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
- Production backup and restore entry points use the encrypted provider and active key. Interrupted encrypted backup temporary files are cleaned on startup.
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

- Windows CI run #1338 passed on commit `c6efced324f38cfac5d9d2d475e2717e23accf7f`: automated tests, encrypted SQLite/WAL/wrong-key checks, encrypted backup/restore tests, Windows installer build, Electron native-module verification and async safeStorage/DPAPI checks all passed.
- The run uploaded `Shekh-Stock-Windows-Installer` and the resolved package lockfile as artifacts.
- Automated tests cover interrupted migration/restore, disk-full cleanup, signed receipt recovery/tampering, backup quarantine and plaintext backup conversion. These are simulations; they do not replace a real power-loss or owner-PC acceptance drill.
- No user's existing database has been migrated by this code in this development workflow.

## Remaining release gates

- Install and launch the packaged Windows installer on the owner's actual PC; verify first-run recovery setup, migration preview and the owner-confirmed legacy conversion flow.
- Test wrong/missing DPAPI key recovery and owner recovery-code rotation on the actual Windows account.
- Keep quarantined plaintext backups until the owner has reviewed them; test restore conversion and any manual backup-directory choices.
- Perform a controlled power-loss/restart drill on a disposable copy of the database and backup folder.
- Compare stock quantities, IMEIs, sales, purchase/supplier ledgers, GST data and audit history against a real owner-approved test database before migrating production data.
- Confirm the recovery code is stored separately and complete an off-device backup/recovery drill before enabling LAN host/client features.

## Sequencing and current release status

Production encryption, encrypted backup/restore, and the central-host pairing/TLS/shop-client transport are implemented on `desktop-foundation`. The LAN host remains disabled by default and must be enabled only by the owner for controlled acceptance. The remaining sequence is physical owner-PC recovery and backup drills, then two-PC LAN authorization/replay/restart acceptance, followed by scanner/printer and business-accounting reconciliation. Do not treat CI as a substitute for those real-hardware gates.
