> **Current release-status notice — 21 December 2026**
> This document contains historical design/audit material. Its dated schema numbers, test counts, branch heads, implementation claims and pending/running CI statements are not the current release checkpoint. The authoritative Windows package/test baseline is schema v38, package/test commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6`, Windows CI #1789 / run `50786160245` SUCCESS (22/22 steps; 410/410 application tests; 1/1 signed test-fixture round-trip; 29/29 encrypted-storage tests; 0 known dependency vulnerabilities). The underlying business/application code baseline remains `de03ab9369067de2f4fa70c5220b932b7c230aae`; renderer packaging fix `aef23cc35e1c962605a95aca002e8a3adc7eaa62` is included. The latest Windows test artifact is unsigned and is not a commercial release.
>
> Current source-of-truth documents: `docs/MASTER-PROJECT-ROADMAP.md`, `docs/CURRENT-AUDIT-REGISTER.md`, `docs/SESSION-HANDOFF.md`, `docs/OWNER-WINDOWS-ACCEPTANCE.md`, and `docs/OWNER-RELEASE-DECISIONS.md`. The current app has encrypted SQLite/backup and a private-LAN host/client implementation; the LAN listener is owner-started and disabled by default. Physical W01–W12 acceptance remains pending. Production licence enforcement and Authenticode signing remain Owner-blocked. `main` is unchanged.
>
> Do not resume implementation from an older checkpoint in the historical body below. Use the current roadmap and audit register instead.

---

# Shekh Stock — deep audit results

**Audit date:** 18 December 2026  
**Audited code branch:** `desktop-foundation`  
**Code head audited:** `af6af42544a53bf9ba66a970d4a24437309f4271`  
**Audit status-document commit:** `c73fb9a3813c70c1003acf2c1e8d81d949d67cb9`  
**Main branch:** not modified.

## Executive result

The current desktop branch has a substantial Windows/Electron implementation. Production encrypted SQLite, encrypted backup/restore, owner/staff authorization, normalized stock and commerce services, and a private-LAN host/client path are present in the code. The latest Windows CI run on the audited code head, **#1578**, passed:

- **335/335 application tests** passed; 0 failures.
- **29/29 isolated encryption-prototype tests** passed; 0 failures.
- Dependency audit reported **0 known vulnerabilities** at that run.
- Windows installer build, previous-version upgrade/reinstall/uninstall smoke checks, first-run/owner recovery smoke, Electron encrypted-SQLite native-module smoke, Windows DPAPI safeStorage smoke, and artifact upload all passed.

Run #1577 immediately before #1578 failed; #1578 is the subsequent successful run. The test totals above are taken from the #1578 workflow logs, not copied from an older roadmap snapshot.

### Supplemental verification — 18 December 2026

- Browser smoke #390 and #392 passed all steps, including the full normalized Stock Out FIFO/manual/mobile-IMEI checks, good/damaged Customer Return checks, browser page navigation and screenshot artifact upload.
- GitHub Actions references were upgraded to Node 24-compatible v7 majors for checkout, setup-node and upload-artifact. The application build/test Node version remains 22. Browser run #392 produced artifact `17242666568` and logged no Node 20 action-runtime or `punycode`/`url.parse` deprecation warnings.
- Windows build #1579 passed its full application test step and isolated encrypted-SQLite/WAL/wrong-key/backup suite. The previous-version installer, current installer, upgrade/reinstall/uninstall, first-run/owner-recovery, Electron native-module and Windows DPAPI steps are still running at this supplemental update.

**This is not a live penetration test or real-owner-PC acceptance.** The review covered the critical source paths and tests listed below; it was not a formal line-by-line review of every file or a guarantee that no defect exists.

## 1. Database and encryption

### Verified in source

- Windows production startup calls `prepareEncryptedDatabase` and opens the encrypted database provider.
- The active database provider uses `better-sqlite3-multiple-ciphers`, configures the `chacha20` cipher and 256-bit key before reading the encrypted database, and rejects failed key/integrity verification.
- Schema version is **32**.
- The database key is protected through Electron asynchronous safeStorage (Windows DPAPI). Startup fails closed if protected key storage is unavailable or an existing database key is missing; it does not silently create a new empty database over an existing encrypted file.
- An owner recovery code wraps the database key. The code itself is shown to the owner and is not stored in the recovery record. Recovery checks candidate encrypted databases before re-protecting the key.
- Legacy plaintext migration uses a separate read-only source connection, encrypted destination candidate, integrity/foreign-key checks, schema/data digests and migration receipt. The original plaintext database is preserved; removal is a separate owner-confirmed action.
- The migration receipt is authenticated with an HMAC under the database key and binds the source and encrypted pre-migration backup digests.
- Restore recovery journal and preserved-file paths are checked before recovery.

### Remaining risks / acceptance

- DPAPI protection is tied to the Windows user/profile. Moving the database alone to another PC or Windows account will not be sufficient; use the recovery-code and replacement-host procedure.
- The old plaintext database remains a separate exposure until the owner verifies records and backup, then deliberately removes it. Ordinary deletion is not forensic/SSD secure erase.
- Real recovery must be tested using a separate copy and a replacement Windows profile/PC before relying on it for business data.
- Malware or an attacker controlling the same logged-in Windows account or administrator context can still access data while the application is running. App login is not a substitute for Windows account security.

## 2. Backup and restore

### Verified in source

- Automatic backup is encrypted and integrity-checked; daily naming uses the India calendar date.
- Default retention is 30 daily snapshots and can be configured.
- Backup creation uses a temporary candidate, verifies it, then promotes it. Existing valid snapshots are not silently overwritten.
- Old plaintext backup files are quarantined, not deleted. Legacy plaintext restore requires explicit owner consent and converts the selected file to an encrypted candidate.
- Restore validates the selected backup, stages and upgrades it, creates a verified pre-restore safety backup, journals replacement steps, and has rollback/restart-recovery handling.
- Unsafe symlink/non-regular backup paths and SQLite sidecars are rejected.

### Important release gate

The default backup location is under the same Windows user-data/system drive. **A daily backup on the same physical disk does not protect against that disk failing or the PC being stolen.** The owner must select a second HDD/external drive and verify a restore from it. Windows/filesystems that cannot flush directory metadata cause a durability warning; the application preserves older snapshots rather than claiming a power-loss guarantee.

## 3. Authentication and permissions

### Verified in source

- Passwords are salted scrypt hashes; accepted password length is 12–256 characters.
- Sessions use random 32-byte tokens and an eight-hour expiry.
- Failed-login counters persist in SQLite; five failures trigger a 60-second lock for a known account.
- Password changes, staff resets, deactivation and shop reassignment revoke active sessions.
- Backend services re-check session and role; UI hiding is not the only permission boundary.
- Staff are tied to one active shop. Staff sale price/GST overrides are rejected; prices/tax are derived from saved batch/device/product data.
- Owner-only workflows include purchases, supplier ledger, manual stock-out/adjustments, replacements, catalog/location/staff administration, backup/restore and imports.
- Staff detail responses omit purchase cost; global inventory valuation/profit is owner-only.

### Remaining acceptance

Use two actual shop logins on two PCs and attempt wrong-shop reads/writes, owner-only actions, staff reassignment, reset and device revocation. Automated tests are useful but cannot prove Windows user/account configuration is safe in the real environment.

## 4. Inventory, IMEI and transfers

### Verified in source

- Stock changes use transactional database operations and stock-movement/audit records.
- Accessory stock-out supports FIFO or a selected batch and checks batch quantity before reducing it.
- Mobile stock-out requires exact available IMEI/device records and updates the corresponding batch layer.
- Customer returns are linked to the original sale; return quantity cannot exceed the sold quantity. Good returns re-enter stock; damaged returns create separate damage records and do not return to saleable stock.
- Transfers have request/approval/dispatch/receipt states. Staff can request stock into their assigned shop; owner approval is required before dispatch. Mobile transfers assign exact IMEIs; partial receipt and batch layers are represented in the service.
- Stock adjustments use batch layers and disallow non-IMEI mobile adjustments in the accessory adjustment path.

### Remaining acceptance

Reconcile opening stock, purchase receipts, FIFO/manual stock-out, mobile IMEI sale/return, partial transfer, damaged return and replacement against a controlled physical count. Confirm barcode scanner and both label sizes/printer path on actual hardware.

## 5. Sales, GST and profit

### Verified in source

- Sale creation is transactional and stores invoice/tax snapshots.
- Staff cannot submit arbitrary unit selling prices or GST settings; their price is selected from batch/device/product data.
- Mobile sale requires one exact IMEI per unit.
- Sale discounts are bounded by subtotal; monetary calculations use integer minor currency units and safe-integer checks.
- Profit summary uses verified sale-item purchase costs; unknown cost data is surfaced and profit becomes unavailable rather than silently treating unknown cost as zero.
- Customer return revenue/cost credits are allocated against original sale lines. Damaged-return loss is separately recorded in damage records; the profit response exposes damage loss separately.
- Dashboard date filters validate ISO dates and use India (+330 minute) business-day boundaries.

### Remaining acceptance

Test GST inclusive/exclusive prices, intra/inter-state invoice cases, discounts, batch price changes, partial returns, damaged returns and profit against manually calculated sample invoices. Validate GST invoice print layout and tax totals with the owner's accountant/business requirements before live tax use.

## 6. LAN host/client security and reliability

### Verified in source

- Host listener is owner-started, disabled by default, binds to a private IPv4 address and fixed port, and does not automatically alter Windows Firewall.
- HTTPS is restricted to TLS 1.2–1.3. Clients pin the SHA-256 certificate fingerprint and verify it before sending device credentials or commands.
- Pairing codes are high entropy, one-time and expire after ten minutes. Device credentials are stored as hashes on the host and protected with safeStorage on the client.
- The host derives device/shop identity from its own pairing database; client-supplied location/device IDs are not trusted.
- The LAN command allowlist excludes owner administration, purchases, suppliers, backup/restore, imports, stock adjustments and global valuation.
- Requests have size limits, per-IP rate limits and persistent per-device replay receipts.
- Client pending write request IDs are DPAPI-encrypted and reused after uncertain network failures. Replayed requests receive HTTP 409 and are not silently resubmitted as new writes.

### Operational limitation

If the central host PC is off or unreachable, shop-client business commands fail. Shop clients do not fall back to independent local stock databases. This prevents split-brain/duplicate ledgers, but it means other shops cannot transact until the host/network is restored. A local host PC can run its own local application while offline; that does not make remote shop clients independently operational.

### Remaining acceptance

Test two or more physical PCs on the private LAN with concurrent sales, returns, damage and transfers; host restart/disconnection; firewall profile; certificate mismatch; revoked device; wrong-shop staff; retry after response loss; and a manual reconciliation procedure for HTTP 409 uncertain outcomes. CI loopback transport tests do not replace a real multi-PC network test.

## 7. UI, IPC, imports and build

- Preload exposes a frozen explicit API; privileged IPC is checked against the trusted main frame and local app URL.
- CSP test verifies `script-src 'self'`, no inline executable scripts, no inline event-handler attributes and renderer script syntax.
- The approved Dashboard design is not changed by this audit.
- CSV/XLSX import and legacy migration have dedicated preflight/reconciliation tests; imports are owner-gated and transactional.
- The Windows workflow always runs the full `npm test` suite after its impact-selection preview. It also runs the isolated encryption prototype suite and Windows installer/smoke checks.
- The installer is unsigned. Earlier workflow runs showed Node 20 action-runtime and `punycode`/`url.parse` deprecation warnings. The action-runtime references have been upgraded to v7; browser run #392 showed no action-runtime or deprecation warnings. Windows run #1579 remains the final check for the installer workflow's warning profile.

## 8. Release blockers / next actions

Do not use the current development build as the only live-business record system until these are completed:

1. Real Windows install, first-owner setup, restart and offline persistence check.
2. Confirm recovery code is saved separately and perform a recovery drill on a disposable copy.
3. Configure second-drive backup and restore from that drive.
4. Reconcile products, batches, quantities, IMEIs, invoices, GST, supplier balances, returns and damage with approved test data.
5. Physical multi-PC LAN acceptance and wrong-shop/owner-boundary tests.
6. Actual barcode scanner and printer test for both agreed label sizes.
7. Installer code signing and release artifact authenticity process.

Future Repairing Workspace and Android/iPhone apps remain separate phases after the Mobile Shop release is stable.

## 9. Audit conclusion

No high-confidence critical exploit was confirmed in the reviewed paths. The architecture has meaningful controls and a strong automated test suite. The main current risks are **operational acceptance and recovery** (second-drive backup, recovery on another PC, physical LAN, hardware), **unsigned installer distribution**, and the residual risk of a compromised Windows account. Passing CI does not establish production readiness or prove the application is unhackable.


## Windows CI closure — 18 December 2026

Windows run #1579 (`50332176931`) completed successfully. All 18 primary workflow steps passed. The workflow log confirms:

- Full application suite: **335 passed / 0 failed**.
- Isolated encryption suite: **29 passed / 0 failed**.
- Dependency audit: **0 known vulnerabilities**.
- Previous-version install, in-place upgrade, same-version reinstall, native module checks, uninstall and user-data preservation passed.
- Fresh first-run and owner recovery smoke passed, including simulated loss of the DPAPI-protected key, recovery-code flow and key re-protection.
- Electron 45 encrypted SQLite native module, backup/restore and recovery passed; Windows DPAPI safeStorage round-trip passed.
- Installer artifact `17242961517`; lockfile artifact `17243680451`.
- GitHub Actions v7 action majors are in use. No Node 20 action-runtime or `punycode`/`url.parse` warnings appeared. npm emits an upstream deprecation notice for `boolean@3.2.0`; npm audit still reports zero vulnerabilities.

This closes the automated Windows CI verification for this build only. It does not replace owner-PC W01–W12 acceptance, separate physical backup-drive/restore, replacement-PC recovery, actual multi-PC LAN, scanner/printer, GST/accounting approval or code signing. The installer is unsigned; do not claim production readiness or immunity from compromise.
