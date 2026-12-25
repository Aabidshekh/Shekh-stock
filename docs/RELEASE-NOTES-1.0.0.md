# Shekh Stock 1.0.0 — Windows Test Release Notes

**Release channel:** Owner test build  
**Application version:** 1.0.0  
**Target:** Windows x64 / Electron desktop  
**Verified Windows package/test commit:** `b82ad125dc88236acf5506f42da0827ad233c93d` (schema v42; includes Product History and Customer Accounts closeout)  
**Windows CI:** #1902 / run `51788000285` — SUCCESS, 18/18 primary steps  
**Database schema:** v42

> **Distribution warning:** This is an unsigned test build, not a signed commercial/customer release. Repository visibility is Public and the Owner-approved CI artifact is publicly downloadable while retained. Do not use this release note as proof of Authenticode signing, commercial licence enforcement or physical shop acceptance.

## Included Windows functionality

- Owner setup/login, staff accounts, assigned-shop access and backend-enforced permissions.
- Shop and godown locations, product/category/supplier records, purchase batches and mobile IMEI capture.
- Multi-item sales, barcode scan-to-cart for recognized IMEI, batch barcode and product SKU, FIFO/manual batch selection, discounts and saved batch/device selling prices.
- GST and non-GST invoice snapshots, mixed inclusive/exclusive tax handling, invoice history and immutable completed invoices.
- Customer returns, damaged-return recording, stock adjustments, transfers and partial receipt, supplier ledger/payments/returns, and replacement workflows.
- Location-scoped inventory and Dashboard reporting. The approved Dashboard appearance is retained.
- Encrypted SQLite storage, Windows DPAPI/safeStorage key protection, Owner recovery path, encrypted backups and guarded restore.
- Private-LAN host/client implementation with pairing and authorization controls. The host listener is Owner-started and disabled by default; it is not cleared for live multi-PC deployment until physical acceptance passes.

## Verification completed

- Application tests: **410/410 passed**.
- Signed offline licence test fixture: **1/1 passed**. This is a test-only fixture and does not activate production licensing.
- Encrypted-storage suite: **29/29 passed**.
- Dependency audit: **0 known vulnerabilities**.
- Windows CI #1789: **22/22 workflow steps passed**, including installer build, previous-version upgrade, same-version reinstall, uninstall/data-preservation smoke, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage checks.
- Schema v38 migration and encrypted-migration fixture checks passed.
- Renderer packaging regression verifies every local script/link referenced by the packaged HTML is covered by the electron-builder allowlist; `renderer/**/*` is included.

CI verification is not a substitute for physical testing on the Owner's intended Windows PC(s).

## Known release limitations and gates

1. **Unsigned installer:** A trusted Authenticode certificate and protected CI secrets have not been supplied. The installer and executable must not be described as signed.
2. **Physical acceptance pending:** W01–W12 remain PHYSICAL TEST PENDING, including real-PC install/offline restart, second-drive backup/restore, replacement-profile recovery, staff isolation, accounting/GST, real LAN and barcode scanner/printer checks.
3. **LAN deployment pending:** Private-LAN host/client source and CI checks passed, but live multi-PC deployment requires Owner W10 physical acceptance. Keep the listener off unless the Owner deliberately configures a test LAN.
4. **Production licensing not implemented:** Production public key, activation import/status/startup verification, rehost recovery, seat enforcement and feature enforcement remain Owner-blocked. Do not use the test fixture key as a production key.
5. **Commercial decisions pending:** Repository privacy, commercial pricing/entitlements, seat definition, rehost policy, offline grace/clock policy and production key custody require Owner decisions.
6. **Future scope:** Android companion, iPhone support, separate Repairing Workspace and multi-business profiles are not part of this Windows 1.0.0 test release.

## Safe test guidance

- Use disposable test data and a separate test shop/user.
- Confirm a verified backup before restore, upgrade or uninstall testing.
- Never use live customer data for destructive tests.
- Never share passwords, recovery codes, database keys, customer information or full IMEIs in screenshots/logs.
- Follow `docs/OWNER-WINDOWS-ACCEPTANCE.md` for W01–W12 and `docs/OWNER-BACKUP-RECOVERY.md` for backup/restore guidance.

## Project boundaries

- Engineering work remains on `desktop-foundation`; `main` is unchanged.
- Preserve the approved Dashboard theme/layout.
- Do not enable production licence enforcement, change repository visibility, delete artifacts or distribute a commercial installer without the required Owner approval.


## Additional functionality in the verified schema v42 test build

- Customer Accounts invoice-level FIFO receipt allocation, statement allocation references, return-credit application, due ageing and customer edit/archive/restore.
- Product Supplier & Batch History: supplier, purchase reference/date, batch, original quantity, received quantity, remaining quantity and Owner-only purchase rate.
- Supplier/purchase lineage preserved across shop/godown transfers, customer returns, damage records and company replacements where source data exists. Unknown legacy provenance is labelled, never inferred.
- Windows CI #1902: 437/437 application tests, 1/1 signed licence fixture, 29/29 encrypted-storage tests, zero known dependency vulnerabilities; Windows installer, upgrade/reinstall/uninstall, Owner recovery, native SQLite and DPAPI gates passed. Browser smoke #452 passed.

> Physical W01–W12 PC/LAN/scanner/printer/backup acceptance remains pending. This test build remains unsigned and is not a commercial release.
