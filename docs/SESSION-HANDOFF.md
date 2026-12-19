# SHEKH STOCK — SESSION HANDOFF (READ FIRST)

> **Master roadmap:** Read `docs/MASTER-PROJECT-ROADMAP.md` first for the complete ordered module/function checklist, status definitions, dependencies and next task. This file is the compact technical handoff; the roadmap is the full project plan.

Last updated: 19 December 2026
Purpose: Continue implementation quickly across ChatGPT chats. Read `docs/MASTER-PROJECT-ROADMAP.md` first, then this file for the latest technical checkpoint. Do not repeat a broad project audit on every new chat.

## Mandatory next-session procedure

1. Read this file first.
2. Check only the current `desktop-foundation` branch HEAD and the latest relevant GitHub Actions run for the latest CODE SHA listed below. Documentation-only commits after that code SHA do not require rerunning code audit.
3. If the latest relevant CI is still running, poll it and continue safe, independent implementation/audit work. Do not restart the whole project review.
4. If CI fails, inspect the failing job/log, fix the specific confirmed defect, add a regression test, and update this file.
5. Continue from **Next exact task**. Do not re-audit completed modules unless a new change, failure, or specific discrepancy makes it necessary.
6. After each meaningful code task, update this file with commits, tests, CI and the next task. Keep the other project docs in sync when needed.
7. User saying **OK** means proceed with the next task. Ask a question only if a real user decision or missing input blocks progress.

## Project guardrails

- Repository: `Aabidshekh/Shekh-stock`
- Work branch only: `desktop-foundation`
- Never modify `main` without explicit approval.
- Keep approved Dashboard design/theme unchanged.
- End product remains Windows-installed Electron desktop software, not browser-only.
- Do not change repository visibility without owner approval. It is currently public, which is a commercial release blocker.
- Keep user updates concise: completed / pending / next.
- Do not call prior implementation “physically accepted” without shop-floor acceptance testing.

## Branch and CI checkpoint

- Current `desktop-foundation` HEAD before this handoff update: `0498fb8d651d79a4fc17b09be5475e6ddaecb01f` (roadmap checkpoint).
- Latest verifier hardening CI #1673 / run `50382454462` and #1674 / run `50382474290`: both **success**, all 22 applicable Windows steps passed.
- Added isolated activation storage module `electron/security/licence-activation-store.cjs`; final test suite is `tests/licence-activation-store.test.cjs` with 10 focused cases. Latest clean test commit is `21259a79667cd68d916a191ef0812d0aaf8673a1`.
- CI #1683 / run `50384424883` targets that exact clean test commit. At latest poll: dependency security audit passed; automated tests are still running. Do not mark activation storage DONE + CI until #1683 and all applicable Windows gates pass.
- Intermediate CI #1676–#1682 failed on earlier test-file commits containing assertion mistakes / literal escaped newline syntax; the test file was rewritten cleanly in #1683's target commit. These interim failures are superseded, not hidden.
- The storage module uses DPAPI/safeStorage-protected random identity, domain-separated HMAC binding, bounded signed-envelope storage, read-back verification, safe status summary, duplicate-key rejection, and previous-activation rollback on failed persisted verification.
- Module is not yet wired to Electron main/preload/UI. No production public key/private key, licence import UI, database migration, LAN exposure, commercial terms, seat enforcement or feature enforcement has been introduced.
- Main remains unchanged at `5cc743afb1964fdd3efe341bc2e280465e3f3816`; Dashboard remains untouched. Physical W01–W12 remain NOT TESTED. Repository remains public and installer unsigned.

## Recently completed work

- Damage double-submit protection: renderer locks before await; backend idempotency key/fingerprint; dedicated migration 034 fields and unique partial index; regression tests.
- Dashboard damage-loss calculation now uses exact `damage_records.total_cost_minor`, avoiding rounded FIFO cost mismatch.
- Customer returns, purchase returns and replacement flows reviewed for idempotency and IPC routing in the previous audit; no new issue found in that pass.
- Supplier return transaction and cumulative GST allocation reviewed; partial-return paise-rounding regression added.
- Supplier detailed ledger now includes legacy payments with null supplier_id and matching supplier_name_snapshot. Code: `877af2208077ebfae76608aa214ccff3e5dcc7b1`; test: `19be691345fba6d1fd7c86ec48ea064c50506689`.
- Supplier rename now atomically attaches legacy name-only purchases, returns and payments to stable supplier_id before renaming. Code: `dba2ba28f05fa58b2c5a66159b1db44ab578731c`; test: `72fbd95197485871985d50270fb152cd22672e28`.
- Supplier return ledger only uses name fallback when supplier_id is NULL; stable supplier_id wins over stale name snapshot. Code: `148219a97923472f2aa691dc9888f4c72c1f5cd7`; test: `5fd87c843b1d119eedebd1a9578b94ba35133cc6`.
- Supplier return GST partial allocation test commit: `ac5606987a35cd9db52367b54be6b9e4c1df873f`.

## Next exact task

- The latest verified application code is `138ef353c91a4c15573b3674327c24b4d6b42500`; Windows CI #1731 / run `50487329573` passed all 22 workflow steps and 400 automated tests.
- Branch HEAD before this handoff update is `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951` on `desktop-foundation`; it includes schema v36 exact FIFO cost layers and the corrected encrypted migration fixture. Windows CI #1740 / run `50492998872` PASSED all 22 workflow steps. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
- Continue non-audit development only where it does not require unresolved Owner policy, production key custody, code-signing certificate, or physical hardware. Do not make speculative licence enforcement changes.
- Owner-only offline activation-request export is implemented. Production activation/import/status, client-seat enforcement and entitlement enforcement remain blocked pending: exact client seats/host-seat rule, replacement-PC allowance, subscription offline grace/renewal/clock rollback, exact feature matrix/IDs, and offline production Ed25519 key custody.
- Other external release dependencies: legitimate Authenticode certificate and secure CI signing setup; Owner decision on repository privacy and any public artifact cleanup; actual Windows PCs, second HDD, LAN, scanner/printer and accountant approval for W01–W12.
- Android, Repairing Workspace, iPhone and multi-business profiles remain future phases.
- Once owner/hardware dependencies are available: complete W01–W12, then run the combined full audit, fix every confirmed finding, and rerun affected tests/CI.
- Keep `main`, approved Dashboard design and business data untouched. No installer delivery unless a major milestone is complete or the Owner asks to test.

## Remaining release blockers (not current coding tasks)

- Repository visibility is public; owner must make it private or explicitly approve a visibility change before commercial source/installer distribution.
- Commercial licensing, private installer delivery and recovery/device-binding acceptance.
- Authenticode code signing.
- Physical shop acceptance checklist W01–W12: actual Windows PC, multi-shop LAN/offline, backup/restore, barcode scanner/printer, permissions, real purchase/sale/return/transfer workflows.
- Android app, Repairing Workspace and iPhone remain later phases.

## Documentation map

- This file: fast session start and next task.
- `docs/PROJECT-CONTINUATION.md`: longer project history and continuation notes.
- `docs/CURRENT-AUDIT-REGISTER.md`: audit findings, completed checks and remaining verification.


## New checkpoint — supplier immutable-history CI fix (18 December 2026)

- Windows CI #1640 / run 50358519164 failed on SHA 5fd87c843b1d119eedebd1a9578b94ba35133cc6: 344/346 tests passed. The two failures were regression tests trying to UPDATE immutable supplier payment / purchase return history. This also exposed a real production defect: supplier rename attempted to backfill stable supplier_id by mutating immutable ledger rows.
- Fixed safely with schema migration 035: immutable supplier payment and purchase-return triggers now permit exactly one metadata-only association transition (supplier_id NULL → non-NULL), while every financial/history field remains unchanged and all other updates/deletes remain blocked.
- Database schema version raised to 35; migration runner applies 035 transactionally.
- Supplier ledger tests now apply migrations 034/035. Stable-ID-priority test inserts a historical row with stable supplier B ID and stale supplier A name snapshot directly, instead of illegally rewriting an immutable row.
- Commits: database runner `fcf97bd5dfa48092b33c676efe897501b9849bc1`; migration `28f90d069d8381044a700ba6d6512e829ece25e7`; regression tests `c55054f5753a06bb50c6a542d65d0f040ace84db`.
- CI #1641 run 50360447680, #1642 run 50360469473 and #1643 run 50360498240 were in progress at this checkpoint. Latest code/test SHA is `c55054f5753a06bb50c6a542d65d0f040ace84db`. Do not claim green until a full Windows run on this exact SHA (or newer) passes all gates.
- Next: verify #1643 end-to-end. If it fails, inspect only failing logs and fix the specific issue. Once green, continue customer returns → stock transfers → profit/report reconciliation.


## Follow-up checkpoint — schema v35 CI fixture alignment (18 December 2026)

- CI #1642 / run 50360469473 failed because backup/restore tests and encrypted plaintext-migration prototype still hardcoded schema version 34; actual app schema was correctly advanced to 35.
- Updated backup/restore assertions and encrypted migration checks to expect schema v35:
  - `tests/backup-restore.test.cjs` commit `915855a789c3391300ed5a198b551101bee45283`.
  - `security-prototype/plaintext-migration-check.cjs` commit `46c6039c5962b29679c14dc19e82c597c83036ea`.
- Newer Windows CI #1644 run 50361111995 targets backup fixture update; #1645 run 50361117946 targets latest prototype update and latest branch code/test SHA `46c6039c5962b29679c14dc19e82c597c83036ea`. Both were in progress at this checkpoint. Check #1645 first; require all installer/encryption/restore/recovery/DPAPI steps green.
- Customer return targeted review: transaction covers validation + ledger/stock writes; owner/staff location scope enforced; quantity cannot exceed sold quantity; mobile return must match original sold IMEI and be currently sold; good items restore stock and original cost, damaged items create a separate damage record; cumulative taxable-revenue return allocation is covered by an existing partial-return regression test. No confirmed defect in this pass.
- Transfer targeted review: source/destination role scope, owner approval, IMEI assignment uniqueness, stock availability, immutable movement history, FIFO batch-cost/selling-price layers, partial receipt layer restoration, and exact mobile IMEI receipt are present. No confirmed defect yet. Continue with edge-case tests / transfer ledger reconciliation after CI green.
- Current next task: verify #1645 exact SHA, then continue transfer + profit/report reconciliation. Do not re-audit completed supplier fixes or customer-return invariants absent a new regression.


## Transfer regression coverage added — 18 December 2026

- Added `tests/transfer-workflow.test.cjs` (commit `c6aa7724fa9c74ed9527b7bdddb3856fb1c39a83`) with two end-to-end database tests:
  1. Accessory transfer dispatch and partial receipt preserve FIFO batch unit-cost and selling-price layers across a split receipt.
  2. Mobile transfer moves exact assigned IMEIs; partial receipt updates only the received device and creates matching destination stock batches.
- No production transfer code changed; tests codify current transfer invariants.
- Latest test SHA: `c6aa7724fa9c74ed9527b7bdddb3856fb1c39a83`. Wait for the Windows workflow on this commit and inspect any failures before calling transfer coverage green.
- Customer return review remains no confirmed defect; supplier immutable history fix remains subject to schema-v35 CI verification.
- Next: CI verification of latest test SHA, then profit/report cross-ledger reconciliation.


## Schema v35 test sweep and latest CI checkpoint — 18 December 2026

- CI #1645 (run 50361117946) failed with 9 stale schema-version assertions after the earlier backup fixture fixes. All failures were tests still expecting v34 while the production database correctly opened at v35.
- Updated remaining final-version expectations in:
  - `tests/catalog-categories.test.cjs` commit `acf7c94c43c32b2e46da9d58e37eded7f36a296c`
  - `tests/device-pairing.test.cjs` commit `a6a77b98371d11d42e804ecc69384295438037b8`
  - `tests/encrypted-database-provider.test.cjs` commit `6a64d6ed868305341611062c395295775beda5e3`
  - `tests/encrypted-startup.test.cjs` commit `96c9dd273b228ce52c280f039be38309c8b2682f`
  - `tests/security-inventory.test.cjs` commit `f43f96274730f073d90467cbb2715590e5c0b3b9`
  - `tests/taxable-revenue-migration.test.cjs` commit `a21ee6735fe8342cbed0540f69804e5356fcd26b`
- Backup restore and encrypted migration prototype version expectations were already updated in commits `915855a789c3391300ed5a198b551101bee45283` and `46c6039c5962b29679c14dc19e82c597c83036ea`.
- Latest exact-code CI #1652 / run 50361677635 targets SHA `a21ee6735fe8342cbed0540f69804e5356fcd26b`; it was in progress at checkpoint. #1647–#1651 are earlier parallel runs and should not be used as verification of the latest SHA.
- Added transfer workflow regression tests in `tests/transfer-workflow.test.cjs` commit `c6aa7724fa9c74ed9527b7bdddb3856fb1c39a83`; CI #1646 is an earlier run on that test commit. Latest #1652 includes the test file.
- Customer return review found no confirmed defect: return writes are transactional, location/role scoped, sold-quantity bounded, IMEI-checked, and cumulative taxable revenue allocation is tested.
- Transfer review found no confirmed production defect in role gates, IMEI assignment, dispatch, FIFO layer preservation, or partial receipt; the new regression tests cover accessory batch price/cost layers and mobile IMEI partial receipt.
- Main remains unchanged at `5cc743afb1964fdd3efe341bc2e280465e3f3816`; current work stays on `desktop-foundation`. Dashboard unchanged.
- Next: verify #1652 end-to-end on its exact SHA. If green, proceed with profit/report cross-ledger reconciliation; if not, fix only confirmed failing tests or code paths.


## CI green + profit/report reconciliation checkpoint — 19 December 2026

- Latest exact-code Windows CI #1652 / run 50361677635 on code SHA `a21ee6735fe8342cbed0540f69804e5356fcd26b` completed with conclusion `success`. All 37 job steps completed successfully, including automated tests, dependency advisory review, encrypted SQLite/WAL/wrong-key/backup, Windows installer, upgrade/reinstall/uninstall, first-run owner recovery, Electron native SQLite, Windows DPAPI safeStorage, and artifact uploads.
- Targeted profit/report audit reviewed `getProfitSummary`, `getDashboardSummary`, daily profit aggregation, sale COGS capture, customer return cost/revenue credits, damage records, and the Asia/Kolkata business-date filter in `electron/commerce/service.cjs`.
- Confirmed current design: verified sale-item cost drives COGS; incomplete cost history suppresses gross-profit output rather than showing a misleading zero; customer returns reverse allocated revenue and verified cost; damaged returns create separately itemized damage records; ordinary damage loss is displayed separately from gross profit; daily profit includes sales, returns, and damage records by business date. No confirmed cross-ledger production defect found in this pass, so no speculative code change was made.
- Transfer regression tests from `tests/transfer-workflow.test.cjs` are included in the latest code SHA and therefore covered by CI #1652.
- Keep financial acceptance pending until real shop scenarios reconcile invoice totals, FIFO purchase costs, partial/good/damaged returns, separate damage loss, replacement receipts, and location filters against actual records.
- Next exact task: continue targeted cross-ledger checks for supplier purchase returns/payments and stock adjustment/replacement operational history; add tests only for confirmed discrepancies. Then prepare the real-PC/shop acceptance checklist. Main and Dashboard remain untouched.


## Supplier account summary count reconciliation — 19 December 2026

- Found a confirmed mismatch in `getSupplierAccountSummary`: purchase amounts included records by stable `supplier_id` (or legacy name fallback), but `purchase_count` used only the mutable supplier-name snapshot. After supplier rename, purchase amount stayed correct while purchase count could fall to zero.
- Fixed `purchase_count` to use the same stable-ID-first predicate as the amount total; legacy name matching is used only when `supplier_id IS NULL`.
- Added regression assertions to the existing supplier rename ledger test for purchase, return, and payment counts all remaining 1 after rename.
- Production fix commit: `82cc7c77159fb0f9dc383326207b21cff0189b89`; test commit / latest code SHA: `6b89e954b7fa8eb011707a4d143b740b41c67fbc`.
- No Windows workflow run was returned for this exact new SHA at checkpoint. Treat the fix as committed but NOT CI-verified until a workflow run on this SHA (or a newer code SHA) completes green.
- Previous exact-code SHA `a21ee6735fe8342cbed0540f69804e5356fcd26b` remains fully green in Windows CI #1652 / run `50361677635`.
- Next: obtain exact-SHA CI verification for `6b89e954b7fa8eb011707a4d143b740b41c67fbc`; then continue stock adjustment/replacement history reconciliation. Main and Dashboard remain unchanged.


## Stock adjustment and replacement audit — 19 December 2026

- Reviewed normalized stock adjustment flow: owner-only authorization, idempotency fingerprint, non-negative balance guard, FIFO/manual batch-layer cost capture for reductions, costed batch creation for increases, before/after quantities, immutable operational audit/movement records. Existing `tests/security-inventory.test.cjs` covers normalized adjustment cost layers, replay protection, and role restriction. No confirmed production defect found.
- Reviewed replacement receipt flow: same-location restriction as the originating damage record, quantity bounded by outstanding damaged quantity, unique IMEI for mobile replacement, idempotency, replacement batch/device creation, inventory balance/movement/audit update. Existing regression coverage includes accessory replacement receipt behavior. No confirmed production defect found in this pass.
- Operational history returns damage and replacement records as separate ledgers; damage cost remains separately reported and is not silently netted into gross profit.
- Latest supplier-count fix CI #1654 / run `50363285246` on code SHA `6b89e954b7fa8eb011707a4d143b740b41c67fbc` is still in progress at this checkpoint; automated tests are running. Do not claim this new fix verified until the complete Windows job passes.
- Next: poll #1654; inspect and fix only any confirmed failure. After green, prepare the real-PC/shop acceptance checklist W01–W12. Main and Dashboard remain unchanged.


## Latest CI verification and physical acceptance plan — 19 December 2026

- Windows CI #1654 / run `50363285246` completed successfully on code SHA `6b89e954b7fa8eb011707a4d143b740b41c67fbc`. All 37 job steps passed, including dependency advisory review, automated tests, encrypted SQLite/WAL/wrong-key/backup tests, Windows installer, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, and artifact uploads.
- Added `docs/SHOP-ACCEPTANCE-W01-W12.md` (commit `05795296ed809e06ef8d3282aab25e2c8baebebe`) defining 12 real-hardware/shop checks: install/first-run, roles, location separation, purchases/suppliers, IMEI lifecycle, barcode/sales, FIFO/manual batches, transfers, returns/damage/replacement, dashboard/profit reconciliation, backup/restore/PC recovery, offline/LAN/upgrade/uninstall.
- All physical W01–W12 checks remain NOT TESTED until performed on the intended Windows PC(s). CI does not prove shop-floor acceptance.
- Next: verify exact current branch heads and repo visibility, then continue remaining pre-release audit. Keep main and Dashboard unchanged; do not distribute a public installer or source snapshot.


## Shop-client schema status correction — 19 December 2026

- Security/release configuration review confirmed repository visibility remains `public`; default branch remains `main`. Do not change visibility without explicit owner approval. No source or installer release has been intentionally published by this work.
- Found stale hard-coded `schemaVersion:32` in the shop-client `app:status` response while current database `SCHEMA_VERSION` is 36. Host mode already reports the runtime database schema version. This meant shop-client status could report an outdated schema value.
- Fixed shop-client status to import/use `SCHEMA_VERSION` from `electron/database/database.cjs`; updated `tests/shop-client-mode.test.cjs` so it guards against the stale literal.
- Production commit: `9ddc3977cb1c133b5640c5d106f7159db531ed54`; regression test commit / latest code SHA: `4da5c2db9260dd3fbaf7abec9ca73d3f2574e094`.
- CI for exact SHA had not yet appeared at this checkpoint. Treat as committed, NOT verified until Windows CI is green.
- Previous code SHA `6b89e954b7fa8eb011707a4d143b740b41c67fbc` passed CI #1654 / run `50363285246` with all 37 steps green.


## Shop-client schema fix CI verification + release-security audit — 19 December 2026

- Windows CI #1656 / run `50366801692` completed successfully on exact code SHA `4da5c2db9260dd3fbaf7abec9ca73d3f2574e094`. All 37 job steps passed: dependency advisory review, automated tests, encrypted SQLite/WAL/wrong-key/backup, Windows installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, and installer/lockfile artifact uploads.
- Installer artifact: `Shekh-Stock-Windows-Installer`, 132,625,829 bytes, SHA-256 `2bb048af795ec60e26bc42ae78880f7b5cb1a48664d2412564a69b8cd2c969f8`. Artifact expires 1 January 2027. This is a CI artifact for controlled verification, not a public customer release.
- Electron window review: `nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`; external navigation denied, webviews denied, DevTools are closed if opened, and privileged IPC checks the trusted main frame. Only `about:blank` popups are allowed, with hardened webPreferences.
- Renderer CSP in `index.html`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-src 'none'`. Existing `tests/csp-hardening.test.cjs` checks non-inline script policy, no inline HTML event handlers, and renderer script parsing.
- Release packaging review: NSIS x64 installer, ASAR enabled, `publish:never`; no `win.certificateFile`, publisher identity, or explicit code-signing configuration is present. Customer-facing release still needs a legitimate code-signing certificate and signature verification plan.
- Repository tree review found no production offline licence/activation or hardware-binding module. Do not claim offline activation, device limit, or hardware lock is implemented. This remains a commercial-release requirement.
- Repository visibility was still reported as public in the prior repository metadata audit; branch-protection status for both `main` and `desktop-foundation` is disabled. Do not change visibility or protection without explicit owner approval. Owner action is required before any commercial-source release: make the repository private and enable appropriate branch protections.
- `main` remains at `5cc743afb1964fdd3efe341bc2e280465e3f3816`; `desktop-foundation` remains at `5f65a6e6b3039231f0c16017351684547074860b` at this checkpoint. Dashboard design untouched.
- Physical shop acceptance W01–W12 remains NOT TESTED; CI success does not replace actual shop PC/LAN/backup and inventory reconciliation.
- Next: complete the commercial release-readiness gap plan (offline activation/hardware binding design, code signing, repository privacy/branch protection owner action) without exposing source or installer publicly; then continue physical acceptance preparation. Do not alter `main` or Dashboard.


## Paired-device security vs commercial licensing distinction — 19 December 2026

- Existing LAN device pairing is implemented and covered by tests: Owner-only pairing-code issuance, 10-minute expiry, single-use redemption (including competing redemption attempts), hashed pairing-code and credential storage on the host, Owner-only device listing/revocation, and rejection after revocation.
- Shop-client credentials are stored through Electron asynchronous safeStorage (Windows DPAPI) and are not saved as plaintext. Host-side device authentication checks the credential verifier and revocation state.
- Pairing configuration includes the host TLS certificate fingerprint for pinned LAN connection. This protects the shop-client connection against connecting to an unexpected host certificate; it is not a commercial licence or Windows hardware lock.
- No maximum paired-device count is enforced in the reviewed pairing service. This is a LAN pairing policy, not evidence of a licence seat limit.
- Keep the distinction explicit in UI/docs: paired-device authentication protects LAN access; commercial offline activation/device binding is still unimplemented.
- Suggested next design (not yet implemented): digitally signed offline licence file verified with an embedded public key; signing private key kept offline; licence claims identify product edition, business/customer reference, permitted host/client seats, issue/expiry policy, and a recoverable activation entitlement. Hardware binding should use a stable, privacy-minimized machine identity with explicit owner reactivation/replacement flow and an audit trail. Never rely on a plaintext secret embedded in the app as the licence-signing key.
- Before implementing licensing, confirm deployment policy for one central host plus the intended number of shop PCs, whether licence expiry/renewal is required, and the PC-replacement allowance. Do not make pairing or database access fail closed on a transient hardware-identity change without a tested recovery route.


## Public-repository installer artifact mitigation — 19 December 2026

- Confirmed repo visibility remains `public`; Windows CI #1656 uploaded a 132.6 MB installer artifact with SHA-256 `2bb048af795ec60e26bc42ae78880f7b5cb1a48664d2412564a69b8cd2c969f8`, expiring 1 January 2027. Because the repository is public, treat that Actions artifact as potentially downloadable by public readers. It is not a customer release, but it must not be treated as private.
- Updated `.github/workflows/windows-build.yml` so the installer upload step runs only when `github.repository_visibility == 'private'`. The installer is still built and smoke-tested in CI; future public-repo runs will not upload it as an artifact. Workflow mitigation commit: `5e82c6577b87020b3a763576842fd9bc28b66264`.
- CI run for the workflow-only mitigation commit had not appeared at checkpoint; verify the workflow parses and that the installer upload step is skipped while repo visibility is public before treating mitigation as verified.
- This integration has no artifact-delete action. Owner must manually delete existing `Shekh-Stock-Windows-Installer` artifact from Actions run `50366801692` (artifact ID `17258302471`) using GitHub UI. Do not share its download URL. It also expires automatically on 1 January 2027 if not deleted.
- Keep repo privacy and branch protection as explicit owner actions; no visibility/protection change was made. Main remains unchanged.


## Installer artifact upload restriction verified — 19 December 2026

- Workflow mitigation commit `5e82c6577b87020b3a763576842fd9bc28b66264` completed Windows CI #1657 / run `50368237286` with conclusion `success`.
- All 37 job steps passed, including dependency advisory review, automated tests, encrypted SQLite/WAL/wrong-key/backup checks, Windows installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- Crucially, the `Upload installer` step completed with conclusion `skipped` while the repository visibility was public. The installer was still built and smoke-tested in CI, but no new installer artifact was uploaded.
- The lockfile review artifact remains uploaded; it contains dependency metadata rather than the application installer.
- Existing installer artifact from run `50366801692` (artifact ID `17258302471`) remains an owner cleanup task. Delete it manually in GitHub Actions; no delete action is exposed through the current integration.
- Newest workflow commit CI link: https://github.com/Aabidshekh/Shekh-stock/actions/runs/50368237286
- Current next engineering task: prepare a signed offline licence architecture (public-key verification, offline signed licence file, host binding/recovery, configurable device seats) as a separate module. Do not enforce a seat count or commercial terms until the owner confirms policy. Existing LAN pairing and TLS certificate pinning must remain distinct from commercial licensing.


## Offline commercial licensing architecture drafted — 19 December 2026

- Added `docs/OFFLINE-LICENSING-DESIGN.md` (commit `d8a28b001fab0dbddc3034fc63e4c246e6c7cc82`).
- Design uses offline Ed25519 signed licence files with the private signing key held outside the repository/application; the app contains only a public verification key.
- Separates staff authentication, LAN device pairing, database encryption, and commercial licence entitlements. Existing LAN pairing/TLS fingerprint pinning is not a commercial hardware lock.
- Proposed host-only installation binding with privacy-minimized identity, Windows DPAPI protection, owner-controlled rehost/recovery, configurable client seats, and no cloud heartbeat.
- Explicitly prohibits locking the Owner out of business data, backup or restore because of licence expiry/mismatch.
- No licence verifier, activation UI, hardware-binding enforcement or commercial seat limit has been implemented yet. The document is design-only.
- Owner policy decisions remain: perpetual vs subscription, client seat count and whether host counts, replacement-PC allowance, offline grace period, and future paid module entitlements.
- Next: implement a standalone Ed25519 licence verifier with test-only keys and strict negative tests, without introducing production signing secrets or enforcing unconfirmed commercial policy. Then integrate persistence and host-side seat checks only after policy is confirmed.


## Offline licence verifier prototype implemented — 19 December 2026

- Added `electron/security/licence-verifier.cjs`: standalone Ed25519 signature verification using Node crypto, canonical JSON claim serialization, strict product/schema/claim validation, issue/expiry checks, optional host binding verification, client-seat bound validation, and unique feature-entitlement validation.
- Added `tests/licence-verifier.test.cjs` with generated test-only Ed25519 keys. Covers valid perpetual/unbound and host-bound licences, tampered payload/signature, wrong signer, wrong product/schema, unknown claims, malformed/oversized envelope, host mismatch, invalid/future/expired dates, seat bounds, duplicate features, wrong key type and canonicalization.
- Prototype does not include or generate a production signing private key. No licence file is installed or enforced in the application yet. No commercial policy (seat count, expiry model, rehost allowance) is assumed.
- Code commit `30a02da4feae6c8de6e798387831f571f046b623`; test commits `be85baa52f72fd5590f3eaf31f076a6e64e1260a` and `cd69383093ac9f31a18e1733dec1b2d158ebd9f1`.
- Windows CI runs for the prototype commits are still in progress at this checkpoint; do not claim the verifier is CI-verified until a run on the latest code SHA passes the full Windows workflow.
- Next: verify latest CI, then continue a code review of licence parsing and design a signed-fixture workflow. Host persistence/UI and commercial seat enforcement remain future steps after owner policy confirmation.


## Latest continuation checkpoint — licence verifier CI fixture fix (19 December 2026)

- Previous CI #1658 / run `50370079891` failed only one of 356 tests (355 passed): invalid-seat test cases omitted the expected host binding. The verifier correctly stopped at host mismatch before seat validation.
- Fixed the two seat-limit test calls to supply the matching host binding; no production code changed. Commit: `29b08079c02884fb597e9a0538c9c06eb53052ed`.
- New Windows CI #1661 / run `50374090423` on that exact SHA is in progress; job `155408333280`. Poll it before proceeding.
- After CI green, review strict envelope parsing (including duplicate JSON key handling) and add focused regression tests. Verifier remains prototype-only; not integrated as production activation.


## Latest checkpoint — duplicate JSON key hardening (19 December 2026)

- Added strict duplicate-key rejection to the standalone offline licence verifier. It checks envelope and nested payload objects, including escaped-equivalent key names, with a 24-level scan depth cap.
- Added focused tests for duplicate envelope key, duplicate claim key, and escaped duplicate key.
- Production change: `0d832673e39a4675245eb48c11737c5c4a32dbd6`; tests: `e24b63b2531974988159d474fb4a70a34b8fe5c1`.
- CI #1662 / `50374501525` targets production change; CI #1663 / `50374509137` targets test commit. Both in progress at last poll; older #1661 / `50374090423` also remained in progress. Poll #1663 first and require full Windows workflow success before marking verified.
- Next task: verify CI #1663, inspect exact failing logs if any, then audit verifier integration boundaries. No commercial licence enforcement has been enabled.


## Follow-up — fixture correction and latest CI (19 December 2026)

- CI #1661 failed at the duplicate-feature assertion because it too omitted the expected host binding; the verifier correctly stopped at host mismatch. Fixed this assertion (no production logic change).
- Latest test commit: `ac9acc3595df1cb413c564d05d352ec029958c69`. Latest CI #1665 / run `50374692000` is queued for this exact SHA.
- Duplicate-key parser production code: `0d832673e39a4675245eb48c11737c5c4a32dbd6`. Added tests cover duplicate envelope keys, duplicate claim keys, and escaped-equivalent key names.
- Poll #1665 first and require full Windows CI success. Earlier runs #1662–#1664 are older SHAs and do not verify the latest test fix.


## User direction — consolidated execution (19 December 2026)

User asked to work across all remaining areas together and finish as much as possible in one coordinated effort. Use parallel work for independent audits/tests/docs/release checks, but preserve dependency order and avoid concurrent writes to the same files. Report only evidence-backed completion; physical acceptance, code signing, public-repository artifact cleanup, and owner-specific commercial licence policy remain external dependencies. Dashboard design and `main` must remain untouched.


## Latest execution checkpoint — parser syntax correction (19 December 2026)

- Latest verified failed run #1665 / `50374692000` on test SHA `ac9acc3595df1cb413c564d05d352ec029958c69` failed because the duplicate-key scanner had been inserted between a JavaScript `try` and its `catch`. This was a syntax integration error, not a licence signature bypass.
- Corrected verifier so duplicate-key scanning and JSON parsing are inside the same `try/catch`, preserving duplicate-key/depth errors and normalizing malformed JSON errors.
- Fix commit: `8cbe3160c773f02d8eef23a78582c09c05c32f76`.
- Latest Windows CI #1666 / run `50375343347` targets this exact code SHA. At last poll automated tests were in progress; no green claim yet.
- Duplicate-key test fixtures and host binding assertions are now present. Poll #1666, inspect logs on failure, and continue parallel safe audits while it runs.
- User requested consolidated execution. Use parallel work for independent tracks; preserve dependency order and do not claim physical acceptance, signing, or production licence activation complete without the required owner actions.


## Parallel security review — renderer CSP and CI progress (19 December 2026)

- Current `index.html` has external script tags only; no inline executable script blocks or inline HTML event-handler attributes. Existing `tests/csp-hardening.test.cjs` enforces this. `script-src 'self'` is active; legacy `style-src 'unsafe-inline'` remains.
- Targeted render-sink review checked dashboard, staff/device/shop option lists, supplier/invoice/stock/return/damage views and product icon markup. Inspected dynamic text uses `esc()`; icons use a fixed SVG path allowlist. Not a full formal XSS audit.
- Updated `docs/SECURITY-AUDIT.md` in commit `7f4e71b5444aafbccf304dff513925152cc4b790`.
- CI #1666 / run `50375343347`: automated tests and isolated encrypted SQLite/WAL/wrong-key/backup suite have passed; previous-version installer build was in progress at last poll. Still require Windows installer, upgrade/reinstall/uninstall, first-run recovery, native SQLite, DPAPI and artifact steps.


## Release docs checkpoint (19 December 2026)

- Reconciled `docs/RELEASE-STATUS-RECONCILIATION.md`: production DB encryption and schema v35 are current; main SHA is `5cc743afb1964fdd3efe341bc2e280465e3f3816`; latest licence verifier CI #1666 is documented. Doc commit: `6eb6485abde53df4cf001ef315f560d863c865c7`.
- CI #1666 / `50375343347`: application tests, isolated encrypted SQLite/WAL/wrong-key/backup checks, and previous-version installer build passed. Current Windows installer build was in progress at last poll.


## Verified checkpoint — Windows CI #1666 completed (19 December 2026)

- Latest verifier code fix: `8cbe3160c773f02d8eef23a78582c09c05c32f76` (`fix: validate duplicate JSON keys inside parser try block`).
- Windows CI #1666 / run `50375343347` completed successfully. Job ID `155412681879`; conclusion `success`.
- All 37 listed steps completed. Passed: dependency advisory review, automated tests, isolated encryption prototype dependency install, encrypted SQLite/WAL/wrong-key/backup tests, previous-version installer build, current Windows installer build, upgrade/reinstall/uninstall smoke test, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage and lockfile review artifact upload.
- Installer upload step completed as `skipped`, as intended while repository visibility is public. This run did not publish an installer artifact.
- The parser integration correction is now verified by full Windows CI on its exact code SHA. Licence verifier remains standalone prototype only; production activation, persistence/UI, host binding and commercial seat enforcement are not implemented.
- Physical shop acceptance W01–W12 remains NOT TESTED. Installer remains unsigned. Repository remains public; old installer artifact ID `17258302471` still requires owner deletion or expiry; owner licence policy decisions remain open.
- Next task: conduct deeper verifier security review and build a signed test-fixture workflow, without adding production signing secrets or enforcing unconfirmed commercial terms. In parallel, prepare physical acceptance and release prerequisites. Do not change `main` or Dashboard.


## Current resume checkpoint — licence expiry boundary hardening (19 December 2026)

- Deeper standalone verifier review found an expiry boundary issue: `now > expiresAtMs` accepted the licence at the exact expiry timestamp. Changed comparison to `now >= expiresAtMs`.
- Added tests for exact-expiry rejection, duplicate keys inside nested JSON objects, and duplicate-key-looking text inside a string (must not be mistaken for actual JSON keys).
- Production commit: `5280e653239d88308e4e9b400f25d5666cb46179`.
- Regression test commit: `086ba3b55f3c783bb168ec3e75e83c3d3b7c8b4d`.
- CI #1667 / run `50376707799` targets production fix; CI #1668 / run `50376734637` targets tests. Both are in progress. Last poll: #1667 automated tests running; #1668 checkout step still running. Do not mark these commits verified until the exact runs complete successfully.
- CI #1666 / `50375343347` remains successful on the prior parser correction SHA `8cbe3160c773f02d8eef23a78582c09c05c32f76`.
- Next exact action: poll #1667 and #1668. If either fails, inspect its job logs and address the specific defect. If green, proceed with signed test-fixture workflow and verifier integration design. Commercial licence policy, production signing key, persistence/UI and enforcement remain unimplemented; physical W01–W12 remains NOT TESTED.


## Current checkpoint — verifier key/clock hardening and transient CI failures (19 December 2026)

- Additional review found Node `crypto.createPublicKey()` accepts a private-key PEM and derives the public component. Verifier now requires `-----BEGIN PUBLIC KEY-----` input and rejects private-key PEM configuration. It also rejects negative/non-safe-integer injected clock values.
- Production commit: `0f3d0b4e0a310516e09c3da39a6820728d31a6f8`; tests: `7cc8bf5e78dd812ee20706ed6ecd15c3eb12e089`.
- CI #1669 / run `50377212153` (production) and #1670 / run `50377232138` (tests) are running; latest poll showed both at automated tests. Do not claim green until each exact run completes.
- CI #1668 / run `50376734637` had a transient checkout failure (`Could not connect to server` while fetching GitHub). Its failed job was retried; latest retry job `155419114605` was still in progress.
- CI #1667 / run `50376707799` passed automated tests but failed previous-version installer build because the hosted runner received `ECONNREFUSED` connecting to GitHub. Failed job retry started; latest retry job `155419834661` was at checkout.
- Earlier #1667 test step had passed; installer build network failure is not evidence of a product defect. Wait for retries and inspect any new failure logs.
- Next: poll #1667/#1668 retries and #1669/#1670. If only network errors persist, retry the failed job; if tests fail, inspect exact log and correct the product/test issue.


## Current resume checkpoint — CI #1668/#1670 green; retry #1667 network-only (19 December 2026)

- #1668 / run `50376734637`, retry job `155419114605`: completed **success**. All applicable Windows installer, upgrade/reinstall/uninstall, Owner recovery, encrypted SQLite/WAL/wrong-key/backup, Electron native SQLite and DPAPI checks passed. Installer upload correctly skipped because repository is public.
- #1670 / run `50377232138`, job `155419384908`: completed **success** with all applicable Windows checks passed; installer upload skipped by the public-repository gate.
- #1669 / run `50377212153`, job `155419316809`: automated tests, encryption checks, previous/current installer builds, upgrade/reinstall/uninstall, first-run recovery, native SQLite and DPAPI steps all passed. At last poll the lockfile review artifact upload was still in progress; poll final conclusion.
- #1667 / run `50376707799`, retry job `155419834661`: all 29 tests passed. Previous-version installer packaging failed because electron-builder could not connect to GitHub (`ECONNREFUSED 140.82.114.4:443`). This is a transient external network failure, not a code/test failure. A further retry was started after log inspection; poll its new job ID.
- Next: poll the new #1667 retry and #1669 final status. Do not change code for a network-only failure. If the retry repeatedly hits GitHub network refusal, document it and rely on the green full Windows coverage from #1668/#1670 for the corresponding verifier/test revisions, while preserving the installer build gate.


## Latest CI status — full Windows checks green on #1668/#1669/#1670 (19 December 2026)

- #1669 / run `50377212153`, job `155419316809`: completed **success**; all 37 steps completed. Automated tests, encrypted SQLite/WAL/wrong-key/backup, prior/current Windows installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage and lockfile artifact upload passed. Installer upload skipped because repo is public.
- #1668 / run `50376734637` retry job `155419114605`: **success**.
- #1670 / run `50377232138` job `155419384908`: **success**.
- #1667 retry job `155419834661` failed at previous-version installer packaging due to GitHub connection refusal (`ECONNREFUSED 140.82.114.4:443`); all 29 automated tests passed. New retry job `155423514904` is active. No code defect is indicated; retain the build gate.
- Latest docs commits: roadmap `16e700c0d62a3e442d62677e149993727796af2c`; handoff `b10c0ad93241bb5da43a6d3c7e62e37763a38309` (subsequent checkpoint update may advance them).
- Next: poll #1667 job `155423514904`; then add an explicit CI assertion for the ephemeral signed Ed25519 test-fixture path and update docs. No production signing key or real licence is to be created or committed.


## Latest task — signed licence fixture CI step added (19 December 2026)

- New test `tests/licence-fixture-roundtrip.test.cjs` generates a test-only Ed25519 keypair in memory, signs a sample licence, writes the signed licence plus public key to a temporary folder, reads both back and verifies the imported file. It asserts the temporary folder contains only the licence and public key, and no private-key PEM is persisted. Cleanup runs even on failure.
- New explicit Windows CI step: `Verify signed offline licence fixture round-trip`.
- Test commit: `3feb2f92cfea03620eb93c6e3c7b628781f25093`; workflow commit: `b9e2e8f5f58abe5ac1cd1d36a8206278f13d62d9`.
- CI #1671 / `50378540099` (test SHA) and #1672 / `50378544713` (workflow SHA) are in progress. #1672 is the exact workflow revision to require green.
- #1669 / `50377212153` now completed success with all 37 steps. #1668 and #1670 also passed all applicable Windows gates. #1667 retry job `155423514904` is still active after a prior GitHub network refusal; tests had passed on the previous attempt.
- Next exact action: poll #1671/#1672 and #1667 retry. If #1672 passes, update Phase 9 signed test-fixture status to DONE + CI; keep activation, licence persistence/UI, host binding and seat enforcement unimplemented until owner policy is confirmed.


## Latest checkpoint — CI #1672 checkout network failure retried (19 December 2026)

- #1672 / run `50378544713`, job `155424275113`, failed at checkout before any project step: Git fetch repeatedly failed to connect to github.com:443. The signed licence fixture test did not run; this is an external network failure, not a test failure.
- Failed checkout job was retried. Poll the new attempt and require the dedicated `Verify signed offline licence fixture round-trip` step to pass before marking it verified.
- #1671 / run `50378540099`, job `155424255815`, was still in progress at checkout; it targets the signed-fixture test commit.
- #1667 retry job `155423514904` passed dependency audit and was at previous-version installer packaging at last poll; await final conclusion.
- Do not change code or weaken the Windows release gate for GitHub runner connectivity. Continue with CI verification only; licence activation policy remains unselected and no production activation is implemented.


## Checkpoint — Windows CI validation and signed-fixture workflow retry (19 December 2026)

- CI #1671 / run `50378540099`, job `155424255815`, completed **success**. Automated tests, encrypted SQLite/WAL/wrong-key/backup checks, previous-version and current Windows installer builds, upgrade/reinstall/uninstall smoke tests, first-run Owner recovery, Electron native SQLite, Windows DPAPI safeStorage, and lockfile review artifact upload all passed.
- Installer upload was correctly skipped because the repository remains public. No installer artifact was published by #1671.
- CI #1667 / run `50376707799`, retry job `155423514904`, completed **success**. This resolves the earlier transient GitHub network failure; all Windows packaging and smoke-test gates passed.
- CI #1672 / run `50378544713` contains the dedicated `Verify signed offline licence fixture round-trip` workflow step. Its first attempt failed during checkout before any project step because the hosted runner could not connect to github.com:443. The retry was queued as job `155431525196`; the fixture step has **not yet been verified**.
- Keep Phase 9 signed-fixture workflow pending until the dedicated step on the updated workflow revision passes. Do not confuse #1671's full Windows pass with execution of the newly-added dedicated step.
- No production signing key, real customer licence, activation persistence/UI, host-binding enforcement or commercial seat enforcement has been added.
- Physical acceptance W01–W12 remains NOT TESTED; installer remains unsigned; repository remains public; old installer artifact cleanup and owner licence-policy decisions remain pending.
- Next: poll #1672 job `155431525196`; if checkout succeeds, require the fixture step and all applicable Windows gates to pass. If checkout fails only from GitHub network, retry without weakening gates. Then continue Phase 9 integration design only where no owner commercial-policy decision is required.


## Checkpoint — signed licence fixture test passed (19 December 2026)

- CI #1672 / run `50378544713`, retry job `155431525196`: checkout and automated tests passed; the dedicated `Verify signed offline licence fixture round-trip` step completed **success**.
- The signed fixture test exercises ephemeral Ed25519 key generation, signed licence serialization to a temporary directory, read-back verification through the production verifier, and confirmation that the private key is not persisted.
- At this checkpoint, the previous-version installer build was in progress. Current Windows installer, upgrade/reinstall/uninstall, first-run recovery, Electron native SQLite and DPAPI safeStorage checks were still pending. Do not mark the entire workflow green yet.
- Phase 9 signed-fixture test itself is now **DONE + targeted step PASS**; full Windows workflow verification remains pending.
- No production signing key or real licence was created. Production activation, persistence/UI, host binding enforcement and commercial seat enforcement remain unimplemented pending owner policy.
- Next: poll #1672 to completion. If all applicable Windows gates pass, update Phase 9 status and move to a safe integration-boundary design/review that does not assume unconfirmed commercial terms.


## Latest verified checkpoint — CI #1672 and licence integration review (19 December 2026)

- CI #1672 / run `50378544713`, retry job `155431525196`: **success**, all 22 steps completed, no failures. Dedicated signed licence fixture test passed along with all applicable Windows installer, upgrade, recovery, encrypted SQLite, Electron native SQLite and DPAPI checks. Installer upload skipped because repository is public.
- Integration-readiness review document committed: `773eff1063b6a287b90ea0f562865edd7b6252ef` (`docs/LICENCE-INTEGRATION-READINESS.md`). It records exact code boundaries and the transaction-safe future seat enforcement point.
- Current branch head will advance with this documentation update; latest code SHA verified remains `b9e2e8f5f58abe5ac1cd1d36a8206278f13d62d9`. Main remains unchanged.
- Next: host-local activation persistence/Owner UI design only; production integration and enforcement wait for owner commercial decisions. W01–W12 physical acceptance, installer signing, private repository and artifact cleanup remain pending.


## Release artifact and branch verification — 19 December 2026

- Rechecked GitHub repository metadata: visibility remains **PUBLIC**, default branch remains `main`; no visibility or branch-protection setting was changed.
- Current `main` SHA remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; work remains isolated to `desktop-foundation`.
- Actions artifact ID `17258302471` (old `Shekh-Stock-Windows-Installer` from run `50366801692`) is still present, size 132,625,829 bytes, with expiry `2027-01-01T19:08:22Z`. It has **not** been deleted. No artifact-delete action is available through the current GitHub connection; Owner must delete it manually or let it expire. Do not share its download URL.
- CI #1672 / run `50378544713` has only the lockfile review artifact (`shekh-stock-package-lock`); installer upload was skipped.
- Compare from workflow commit `b9e2e8f5f58abe5ac1cd1d36a8206278f13d62d9` to current docs head showed 12 commits affecting only the four documentation files; no application code, workflow, Dashboard or `main` changes were introduced by this documentation batch.


## Current in-progress verifier hardening (19 December 2026)

- Hardened the exported licence canonicalizer to reject sparse arrays and arrays with extra enumerable properties. This prevents in-memory non-JSON array shapes from silently collapsing to the same canonical representation.
- Code commit: `744c9d2d2c8a71b9f4e707e767941a3b5b6d4180`; regression test commit: `c4862201ab459f33be8d9347ee4551612e3136a2`.
- CI #1673 / `50382454462` and #1674 / `50382474290` were in progress at the latest poll. #1674 is the exact test SHA. Await complete Windows workflow success before marking verified.
- Next: poll both runs; then continue safe host-local activation design. Production licence enforcement still waits for Owner commercial decisions.


## Checkpoint — host-local activation design and CI #1674 (19 December 2026)

- Added `docs/LICENCE-ACTIVATION-STORAGE-DESIGN.md` (commit `c45d9a85dba86612d3c4eba2cbea926795cf1da8`); design-only, no application code or database changes.
- CI #1674 / run `50382474290` completed success on exact test SHA `c4862201ab459f33be8d9347ee4551612e3136a2`; all 22 applicable Windows steps passed.
- CI #1673 / run `50382454462` for production code SHA `744c9d2d2c8a71b9f4e707e767941a3b5b6d4180` remained in progress at the latest poll.
- Next: finish polling #1673; then implement the design's safe host-local storage and Owner-only UI without activation enforcement. Owner commercial decisions remain mandatory before production enforcement.


## Checkpoint — host-local activation store implementation (19 December 2026)

- Added isolated activation store and 10 focused tests. The clean test suite is commit `21259a79667cd68d916a191ef0812d0aaf8673a1`.
- CI #1683 / `50384424883` is the exact verification for the clean test file; at last poll it was still running automated tests after passing dependency audit.
- Interim test CI failures #1676–#1682 were caused by errors in intermediate test-file edits; final test file was rewritten without escaped source newlines and includes corrected assertions.
- Next action: wait for #1683 full Windows CI. No main/preload/UI integration or production signing keys until Owner policy is confirmed.


## Resume checkpoint — CI #1683 passed (19 December 2026)

- Exact clean test commit: `21259a79667cd68d916a191ef0812d0aaf8673a1`.
- CI #1683 / run `50384424883`, Windows job `155445578926`: **success**. All applicable Windows steps passed, including tests, signed fixture, encrypted SQLite/WAL/backup, Windows installer build and upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite and DPAPI safeStorage.
- Installer upload was skipped because the repository is public; no installer was published.
- Isolated host-local activation store plus 10 tests is **DONE + CI**. Intermediate test-file failures #1676–#1682 were superseded by the final clean test rewrite and #1683.
- Still not integrated into main/preload/UI; no production key, activation/seat/feature enforcement, DB migration or LAN licence exposure. Do not generate a production key before Owner policy and custody are approved.
- Next: ask Owner whether the core licence should be perpetual or subscription. After policy is confirmed, design activation-request/export and Owner-only import/status/rehost UI. Keep main and Dashboard unchanged.
- Release blockers remain: physical W01–W12 acceptance, installer signing, private repository/release prep and old artifact cleanup.



## Resume checkpoint — offline activation request capability (19 December 2026)

- Added createActivationRequest() to electron/security/licence-activation-store.cjs (commit 5862173a0c736418fd7fae313d891631025eba61).
- Added tests in tests/licence-activation-store.test.cjs (commit 269f838d5261ba4a2eb09931fad548815728543b): stable opaque binding and unique request IDs; strict request fields; no secret leakage; invalid clock does not create identity.
- Exact Windows CI for this latest code/test pair is pending; do not mark DONE + CI before it passes.
- No Electron IPC/UI or file export yet. Future Owner-only main-process flow must save the opaque binding inside a local request file and must not return the binding to renderer or LAN clients.
- Next: poll exact CI, then continue independent security audit and documentation. Owner must still choose perpetual vs subscription before production licence integration, key generation or enforcement.
- Preserve main branch and approved Dashboard.



## Security review checkpoint — shop-client licensing isolation (19 December 2026)

- Reviewed main-process trusted-frame IPC, shop-client LAN authorizer, explicit LAN command allowlist, pairing authentication, and role/location service checks.
- No confirmed issue in the reviewed scope. Licence activation store is not wired into IPC or LAN; the LAN allowlist now has regression coverage explicitly denying licence status/request/import/reset/rehost commands.
- Test commit: 4df54c13165989dfd2cc90a08542c47ee32cb59b. Exact Windows CI for the latest batch must be checked before marking DONE + CI.
- Review scope is focused static inspection only; physical LAN and adversarial penetration tests remain pending.



## Exact CI resume point — activation request/LAN isolation batch

- Poll CI #1686 / run 50461261452 for commit 4df54c13165989dfd2cc90a08542c47ee32cb59b. This is the latest exact run and includes the activation-request code and both regression-test additions.
- Earlier CI #1685 / run 50461172140 targets commit 269f838d5261ba4a2eb09931fad548815728543b; dependency audit passed and automated tests were in progress at last poll.
- Do not mark the batch DONE + CI until #1686 has passed all applicable Windows steps. If it fails, inspect the exact failed step/log and fix only a confirmed issue.


## Owner policy decision — Lifetime + Subscription (19 December 2026)

- Owner confirmed both Lifetime and Subscription will be offered at separate prices; customers choose their model.
- Intended differentiation: Lifetime keeps the core perpetual stock workflow; Subscription may include premium modules/services, higher limits, advanced reports, ongoing updates and priority support. Exact features/prices are not yet approved.
- Schema mapping is supported by the current verifier: Lifetime can use `expiresAtMs: null`; Subscription uses finite expiry; feature list is signed. This is not production enforcement or issuance.
- Business data must remain accessible and exportable regardless of subscription expiry/cancellation; never lock backup, restore or export.
- Still required: tier/feature matrix, pricing, seats, host-seat rule, rehost policy, subscription grace/renewal/clock rollback, exact feature IDs.
- Immediate resume: poll CI #1686 / run 50461261452 (latest exact batch) to full Windows completion. Then design Owner-only request-file export and plan claim policy. Do not generate production key or enforce until remaining terms and key custody are approved.

## Checkpoint — 19 December 2026 (activation export integration audit)

- Branch inspected: `desktop-foundation`; starting HEAD for this checkpoint: `15bbeb88caa05302466d21e5bf4ce63026a2443a`. `main` remains out of scope.
- Re-polled Windows CI runs #1685 (`50461172140`) and #1686 (`50461261452`). #1685 has passed installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, and Windows DPAPI safeStorage; only final workflow upload/cleanup steps remained running at poll time. #1686 has passed installer build; upgrade/reinstall/uninstall was running, with later Windows checks pending. These runs are not yet marked fully complete.
- Inspected `electron/main.cjs`, `electron/preload.cjs`, `electron/security/auth.cjs`, `electron/host/shop-client-authorizer.cjs`, `electron/security/licence-activation-store.cjs`, and `tests/ipc-surface.test.cjs`.
- Confirmed existing controls: privileged IPC is wrapped by trusted-main-frame validation; `auth.requireOwner(token)` exists; shop-client requests are separately constrained by `LAN_CLIENT_COMMANDS`; activation request must remain host-local and must not be exposed to renderer or LAN.
- Important integration gap: `licence-activation-store.cjs` currently remains isolated from `main.cjs` and preload. The verifier requires an Ed25519 public key, but no approved production public-key configuration/custody is currently wired into the desktop startup. Do not substitute a test fixture key or invent a production key.
- Decision: do not add activation export IPC or UI until the identity/request service can be initialized with an explicitly approved production verification-key configuration. Next safe implementation slice is to separate host-identity/request-file generation from activation-envelope verification, then test its Owner-only main-process wrapper and prove no request payload can cross the LAN allowlist.
- No source code, database, UI, Dashboard, or `main` branch was changed during this audit checkpoint.
## CI completion update — 19 December 2026

Both previously-running Windows workflows are now fully completed successfully:
- CI #1685, run `50461172140`, tested commit `269f838d5261ba4a2eb09931fad548815728543b`: success.
- CI #1686, run `50461261452`, tested commit `4df54c13165989dfd2cc90a08542c47ee32cb59b`: success; includes the activation-request and LAN-denial regression tests.
- In both runs: automated tests, signed offline fixture, encrypted SQLite/WAL/wrong-key/backup checks, previous/current Windows installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite, and Windows DPAPI safeStorage all passed.
- Installer upload was skipped by the workflow's public-repository safeguard. The installer was built and smoke-tested in CI, but no public installer release/artifact was published.
- After the documentation checkpoint commits, current `desktop-foundation` HEAD is `83a989ada36ed951670b9b35786a9ca3486055cb`; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and unchanged.
## Latest work — request-store decoupling (19 December 2026)

**Current code changes**
- `aa33e4fbe98c486b442d520be13e7e723141b206`: added verifier-independent `createLicenceActivationRequestStore()`. It needs only async safeStorage and the absolute identity path; no verifier, production public key, or activation-file path. Its public API contains only `createActivationRequest()`.
- `e7d7288c7ad26bdc19b4de5dd533cb391846437a`: added regression tests for request-only operation and corrupt-identity preservation.
- CI #1688 / run `50462298729` was in progress when recorded; poll its final result before proceeding to mark CI pass.
- Branch before documentation append: `desktop-foundation`; main branch is not modified.

**Important boundaries remain:** no Electron integration/IPC/preload/UI yet; no production public key or private signing key; no activation enforcement or seat checks; no business DB changes; no licence commands on LAN. Next task after CI: design a main-process-only Owner request export helper that writes the allowlisted request JSON via Save dialog without returning hostBinding to renderer. Test Owner denial, trusted frame, shop-client denial, cancel path, bounded output, atomic write and no LAN exposure before UI work.
## Latest work — Owner request export service (19 December 2026)

- Request-store decoupling: `aa33e4fbe98c486b442d520be13e7e723141b206` (request-only store works without verifier/public key/activation path).
- Request-store tests: `e7d7288c7ad26bdc19b4de5dd533cb391846437a`.
- Export service: `6a3e56404f82b37ee48d73f7e0fbb07be0c3d425`; test: `3c71787ada1543b2a1cc9687dd6760d68996ae93`.
- Date-range guard: `e84255dcfa3114d73a95fe380fcc81aa1458ee14`; boundary test: `3457159fb683e3b34bb4f4818951b06931fd9439`.
- CI #1688 / run `50462298729` covers request-store factory/tests and was still in progress at checkpoint. CI #1692 / run `50462437609` targets the later export service and test files and was also in progress. Poll both; only #1692 can validate the export service.
- Export service contract: owner authorization before Save dialog; cancellation before identity creation; strict request-field allowlist; bounded JSON; exclusive atomic creation; read-back; no overwrite; result contains only canceled/filePath, never request payload or hostBinding.
- Not integrated into Electron main/preload/UI yet. Next step: register host-only trusted IPC, expose one narrow preload method, update exact IPC-surface count, explicitly deny the channel through LAN command policy, and add tests. Shop-client calls must fail locally and never be forwarded.
- No main branch, Dashboard, business database, or production licence configuration changes.
## Electron integration checkpoint — 19 December 2026

**Completed implementation commits (all on `desktop-foundation`):**
- `aa33e4fbe98c486b442d520be13e7e723141b206` — verifier-independent request-only store.
- `e7d7288c7ad26bdc19b4de5dd533cb391846437a` — request-only store tests.
- `6a3e56404f82b37ee48d73f7e0fbb07be0c3d425` — Owner-gated export service.
- `3c71787ada1543b2a1cc9687dd6760d68996ae93` — export service tests.
- `e84255dcfa3114d73a95fe380fcc81aa1458ee14` and `3457159fb683e3b34bb4f4818951b06931fd9439` — timestamp range validation and test.
- `fd4f296dc1d1d1181c4ab73f4f029e5480a675ed` and `163178b3e3b874216d8528afc3c8c028fe83be76` — destination preflight before identity creation and regression test.
- `43cd3a178c639c3d316f9c9347e040e96711939a` — host-only trusted IPC handler.
- `7afb08d79dd88b4df2fe1e4a1e2dcdcf4ff4e04c` — narrow preload method.
- `9f54421776e5d81325550ed2e77e290cc28da938` — IPC-surface test count update.
- `d47018897354cf11d7d4ce50c0148d65397fdf2d` — explicit LAN denial regression.

**Integration contract now in source:** request store is created only in the central host process after Owner auth/database startup; Save dialog and strict request validation are in the export service; IPC uses the trusted-frame wrapper; shop-client mode rejects the channel because it is not in the LAN allowlist; preload returns only cancel/filePath result, never the host binding. No renderer UI has been added yet.

**CI history:** overlapping push workflows #1687–#1698 were triggered by the individual code/test commits. Latest run #1698 (`50462579489`) targets the combined integration/test commit `163178b3e3b874216d8528afc3c8c028fe83be76`; it was still in progress at this checkpoint. Runs #1688 (`50462298729`) and #1689–#1697 also remained in progress when last polled. Do not label this integration CI-verified until #1698 finishes successfully. To avoid repeated builds, batch future code/test changes into one commit before waiting for CI.

**Current branch HEAD when recorded:** `163178b3e3b874216d8528afc3c8c028fe83be76`. **main:** `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
## Test correction and latest verification — 19 December 2026

- CI #1690 / run `50462396459` failed at `npm test` with one test-only error: `tests/licence-request-export.test.cjs` referenced fixture variable `f` inside the options passed to initialize `f` (temporal-dead-zone ReferenceError). The other 381 of 382 tests passed. No production-code failure was reported by that run.
- Fixed the test by creating the fixture first, then constructing the service using its output directory: commit `e1d5dc75060fc19bbd9ee9173113059925d9ce4d`.
- CI #1699 / run `50462710448` targets the corrected latest commit and was queued/in progress when last checked. CI #1698 / run `50462579489` tests the prior combined integration commit and is expected to contain the same pre-fix test issue; do not count it as final verification.
- Latest branch HEAD: `e1d5dc75060fc19bbd9ee9173113059925d9ce4d`; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Next handoff: poll CI #1699; if tests pass, allow all Windows installer/DPAPI/SQLite gates to finish. Then add an Owner Settings UI entry for the already-wired preload method only after CI is green. Do not add production licence verification/enforcement or seat limits.

## Owner activation-request UI checkpoint — 19 December 2026

- CI #1699 / run `50462710448`, attempt 2: dependency advisory review, automated test suite, signed offline licence fixture, and isolated encryption dependency installation completed successfully. Encrypted SQLite/WAL/wrong-key/backup gate was still running at the time this UI batch was prepared; installer, upgrade, Owner recovery, Electron native SQLite, and Windows DPAPI gates remain pending. Do not mark the full Windows validation green until every applicable gate completes.
- Attempt 1 had a Windows native process crash in the test step (exit `3221225477`); attempt 2 completed the automated test step successfully. Treat the first attempt as an intermittent native test-process crash, not as a proven code defect or a resolved root-cause analysis.
- Added an Owner-only Settings control to export the offline activation request using the already reviewed preload API. The UI reports only cancellation or the confirmed saved file path; it never reads or displays the opaque host binding. Export remains host-only and the channel remains excluded from LAN forwarding.
- Added static UI regression coverage to the existing pairing/security UI test file. Existing IPC count remains unchanged because the preload channel was already registered in the earlier integration batch.
- No production signing key, activation enforcement, subscription expiry enforcement, seat enforcement, database schema/data, Dashboard layout, or `main` branch changes.
- Commercial decisions still open: Lifetime major-upgrade entitlement, exact tier feature matrix/prices, shop/device seat rules, rehost allowance, offline subscription grace/clock rollback, and production signing-key custody.
- Next: verify this batch in CI, finish all Windows installer/SQLite/DPAPI/recovery gates, then refresh all three project records with the resulting commit and exact CI status.


## Verified checkpoint — Owner offline activation request UI and Windows CI #1701 (19 December 2026)

- Owner-only Database Security panel now exposes **Export Activation Request** through the trusted preload API. Renderer handles only cancel/saved-path outcomes; it never reads or displays the opaque host binding.
- The request export remains central-host-only, Owner-authenticated, bounded, and excluded from the shop-client LAN command allowlist. Save cancellation and invalid destinations do not create an installation identity.
- UI regression test initially had an assertion mismatch: it expected a positive filePath type-check while production code correctly uses a fail-closed negative guard. Only the test assertion was corrected in `db472b9a39d7edfe025dbee35896a088b06a0336`; no production behavior was changed by that correction.
- Windows workflow **#1701 / run `50464043997`**, exact head `db472b9a39d7edfe025dbee35896a088b06a0336`: **SUCCESS**. Automated tests, signed offline fixture, isolated encryption dependency, encrypted SQLite/WAL/wrong-key/backup checks, previous/current Windows installer builds, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite, and Windows DPAPI safeStorage all passed.
- Installer upload was skipped by the public-repository safeguard. CI built and smoke-tested the installer; no installer was published.
- Browser smoke workflow #400 / run `50463655380` on the preceding UI commit `526394597d5ac3634e47ad2d7797666e81ebfd56` also passed, including the Chromium page checks. The subsequent commit only corrected a static test assertion.
- Current verified branch: `desktop-foundation` at `db472b9a39d7edfe025dbee35896a088b06a0336`. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.
- No production signing key, production activation/seat/feature enforcement, subscription expiry enforcement, database schema/data change, or Dashboard redesign was introduced. Lifetime/Subscription matrix and pricing, seats, rehost, grace/clock policy, Lifetime upgrade policy, and signing-key custody remain open Owner decisions.
- Next: continue policy-neutral security/acceptance work and complete the remaining physical multi-PC/recovery and release-readiness checks. Do not enable production enforcement or generate the production signing key until policy and key custody are approved.


## Resume checkpoint — W01–W12 physical LAN test protocol (19 December 2026)

- Reviewed device pairing, LAN HTTPS server, shop-client authorizer, LAN command allowlist, and existing LAN end-to-end/transport/rate-limit/replay tests.
- Confirmed automated coverage for one-time pairing redemption, TLS fingerprint pinning, paired credential authentication, replay rejection, private IPv4 binding, rate limiting, shop staff authorization/location scoping, and Owner device revocation.
- Added a W01–W12 real-hardware acceptance protocol to docs/LICENCE-INTEGRATION-READINESS.md. It covers host setup/firewall, TLS identity persistence, pairing, invalid/expired/duplicate codes, role isolation, location tampering, replay, revocation, network recovery, and isolated backup/restore.
- Important: W01–W12 have **not** been run physically. CI and automated tests are not proof of two-PC acceptance. Need two Windows PCs on the same private LAN and a disposable test database. Never test restore over the only live business database.
- No application source, DB schema/data, production signing key, licence enforcement, Dashboard layout, or main branch was changed in this documentation checkpoint.
- Latest application CI checkpoint remains #1701 / run 50464043997 success on db472b9a39d7edfe025dbee35896a088b06a0336; documentation-only commit will follow separately.
- Next: run physical W01–W12 when hardware is available; record evidence per case and fix only confirmed failures.


## Resume checkpoint — shop-client scope audit (19 December 2026)

- Reviewed LAN allowlist, Electron host command registrations, shop-client authorizer, inventory service transfer methods, and commerce service read scopes.
- Confirmed staff inventory overview is restricted to their assigned shop and does not expose cost/selling valuation; product listing omits purchase cost; staff locations list intentionally exposes only active location names/types, not GSTIN or stock values.
- Transfer requests require Owner approval; dispatch is restricted to Owner/sending shop and receipt to Owner/receiving shop. Dashboard, sales history, batch reads and device reads are scoped through authorizer/service checks.
- No confirmed authorization bypass or cross-shop inventory disclosure found in this focused review. This is not a penetration test.
- Existing regression suites: security-inventory, transfer-workflow, shop-client-authorizer, lan-client-end-to-end, lan-command-policy. Physical W01–W12 still NOT RUN.
- No application source or database changes made. Latest branch checkpoint before this docs-only update: f32916807a31e4a71ad309376be19766aae0cdd3; main remains unchanged.
- Next: continue security audit and then perform two-PC W01–W12 acceptance when hardware is available.

## 2026-12-19 checkpoint — pairing shop-state race closure

- Reviewed LAN HTTPS request handling, pairing redemption, paired-device credential persistence, replay protection, TLS identity, and rate-limit behavior.
- Closed a narrow pairing race: the assigned shop's active/shop status is now re-checked inside the same database transaction that consumes the one-time pairing code and inserts the paired device. This prevents a shop deactivated between the initial lookup and redemption transaction from receiving a new paired device.
- Added a regression test that deactivates the shop immediately before the redemption transaction begins and verifies that redemption fails, no device is inserted, and the pairing code remains unconsumed.
- Code/test commit: `80599925e35125bdf22089498af8e9de8de8b270` (`fix: recheck shop activation during device pairing`).
- Windows CI run #1702 (`50465383660`) was triggered for this commit and is pending at this checkpoint; do not treat the change as CI-verified until it completes.
- Existing caveats remain: W01–W12 two-PC LAN acceptance has not been physically run; this is a focused source/test audit, not a full penetration test. A command already authorized and in flight may finish around the time its device is revoked; revocation blocks subsequent authentications.

## 2026-12-19 checkpoint — device revocation/authentication race closure

- Further review found a narrow time-of-check/time-of-use gap in paired-device authentication: the credential row was checked for revocation, then a conditional last-seen update ran, but its affected-row count was ignored.
- Authentication now fails closed unless the conditional update confirms exactly one still-unrevoked device row. If revocation wins between the lookup and update, the stale device identity is not returned to LAN authorization.
- Added a regression test injecting revocation between lookup and the conditional update; it verifies authentication rejects.
- Code/test commit: `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb` (`fix: fail closed when device revocation wins authentication race`).
- Windows CI for the preceding pairing shop-state fix (#1702, run `50465383660`) was still running at this checkpoint. The new commit requires its own CI verification; no pass is claimed yet.
- Installer build in run #1702 had completed, but the installer upload step is deliberately disabled for the public repository. No downloadable installer artifact is available from that run. Keep release binaries out of public artifacts; arrange a private delivery route before sharing an installer.
- Physical W01–W12 two-PC LAN acceptance remains NOT RUN.

## 2026-12-19 checkpoint — Windows CI #1702 completed

- Windows workflow run #1702 (`50465383660`), for pairing shop-state race commit `80599925e35125bdf22089498af8e9de8de8b270`, completed successfully.
- Passed: dependency advisory gate, automated tests, signed offline licence fixture, encrypted SQLite/WAL/wrong-key/backup tests, previous-version installer build, Windows installer build, upgrade/reinstall/uninstall smoke, first-run/Owner recovery, Electron native SQLite, and Windows DPAPI safeStorage.
- Installer upload was skipped by the workflow's explicit guard because repository visibility is Public. No installer binary artifact exists from this run; only the package-lock review artifact was uploaded. Do not claim an installer download is available.
- Newer run #1703 is validating device revocation/authentication race commit `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb`; automated tests were still running at this checkpoint.
- Repository metadata currently reports `visibility=public`; this session did not change repository visibility. GitHub metadata alone does not establish who selected Public when the repository was created.
- Safe installer delivery remains open. Do not upload a Windows installer to a public artifact/release location without an explicit security decision. Owner can build locally from source if needed; no claim of binary delivery is made.


## 2026-12-19 checkpoint — restore public Windows installer artifact delivery

- Historical verification: Windows workflow #1578 / run `50309683473` on commit `af6af42544a53bf9ba66a970d4a24437309f4271` successfully uploaded the `Shekh-Stock-Windows-Installer` artifact (artifact ID `17232463753`, 132,624,861 bytes). The repository was Public at the time. This confirms the earlier delivery method was a GitHub Actions artifact, not a private release route.
- The later `if: github.repository_visibility == 'private'` guard was an explicit workflow safeguard, not a GitHub technical limitation. It caused the installer upload step to be skipped on Public runs.
- Restored the previous user-facing delivery behavior: the Windows workflow now uploads the tested installer artifact on both Public and Private repository runs, with 14-day retention. The artifact is publicly downloadable when the repository is Public; this is intentional for the requested test-build delivery and must not be described as private.
- Packaging uses the explicit Electron Builder file allowlist. The installer is a test build of the public application source; it must not contain customer databases, private signing keys, or production secrets. No production licence signing key has been generated or added to the repository.
- This change does not alter repository visibility, production licence enforcement, commercial entitlement policy, database data, Dashboard design, or the `main` branch. It restores installer artifact delivery only; it does not create a signed production release.
- CI #1703 / run `50465969906` has passed automated tests, signed fixture, encryption prototype, SQLite/WAL/backup tests, previous-version installer build, and current installer build. Upgrade/reinstall/uninstall and remaining Windows recovery/native/DPAPI gates were still running when this checkpoint was prepared. The new workflow commit will trigger a fresh run with installer upload enabled; do not mark delivery complete until that run finishes and its artifact is confirmed.


## CI completion update — device revocation race and installer-delivery workflow (19 December 2026)

- Windows CI #1703 / run `50465969906`, exact application commit `6bf2c7cc4ff178463e2d347cac3004a8ce85e4eb`: **SUCCESS**. The device revocation/authentication race fix passed the full Windows workflow, including automated tests, signed offline fixture, encrypted SQLite/WAL/backup, previous/current installer build, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI safeStorage.
- The current #1703 installer upload step was still guarded by the old Private-only condition, so that run did not produce a Windows installer artifact. It did produce the package-lock review artifact only.
- Workflow delivery change commit: `bd84c9bad679487e1bb620dbf3a380dae7083f88`. The Private-only condition has been removed; future Windows runs upload `Shekh-Stock-Windows-Installer` with the existing 14-day retention, including on this Public repository. Public visibility means the artifact is publicly downloadable; no confidentiality is implied.
- Fresh Windows CI #1704 / run `50466520566` is running against the workflow change and will verify the restored artifact upload. Do not mark delivery complete until #1704 succeeds and the installer artifact is present.
- `desktop-foundation` includes the workflow change; `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.


## 2026-12-19 checkpoint — shop-client pending-request concurrency fix

- Focused LAN/client review found a real read-modify-write race in `electron/host/shop-client-bootstrap.cjs`: two simultaneous business requests could both read the same pending-request list and then overwrite one another's encrypted file update. If the lost record belonged to a sale whose host response was lost, a later retry could receive a fresh request ID, weakening duplicate-sale protection.
- Fix commit: `dc41fcdb08bda99043ff1703fabe96970e4a1f24`. Pending request creation, completion, pairing cleanup and reset now use a serialized in-process queue, so each read/modify/write sees the previous completed update.
- Regression coverage: `13be001cfdaea7d89026085a34d06e4166aa5468` adds concurrent sale/return request coverage and verifies all three encrypted receipts remain present, then checks that completing one preserves the other two. Test source was corrected and independently committed after the implementation commit; CI #1706 / run `50466849862` is the run for the corrected regression test and is pending.
- Earlier implementation-only CI #1705 / run `50466815886` was triggered before the test-source correction; do not treat it as the authoritative final test result. CI #1704 / run `50466520566` is separately verifying public installer artifact delivery.
- This is a focused concurrency fix, not proof of full LAN penetration testing. Physical two-PC acceptance W01–W12 remains NOT RUN.
- Current `desktop-foundation` includes this code/test fix. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816` and has not been changed.


## Resume checkpoint — LAN TLS initialization race (19 December 2026)

- Fixed a race in concurrent Owner LAN-start requests: the TLS identity store now shares one in-flight `getOrCreate()` operation, preventing simultaneous certificate generation and persisted-pin mismatch.
- Added a regression test verifying concurrent callers receive the same fingerprint and that the persisted certificate matches.
- Implementation: `2ad1dc706d7976b464eecf1c00206135ee93d651`; test: `3caee703223e7344a266bfaeb396eec9a539959a`. CI is pending.
- Installer artifact from CI #1706 is verified separately. Physical W01–W12 remain NOT RUN; no full penetration test claim. `main` remains unchanged.


## Resume checkpoint — LAN TLS fix verified and installer artifact confirmed (19 December 2026)

- CI #1707 (`50467632884`) and #1708 (`50467636158`) both completed **SUCCESS** for the TLS initialization fix and concurrent-start regression test.
- Latest Windows installer artifact ID `17301668879` is confirmed and downloaded. ZIP SHA-256: `11ebee32f99fde8bb14beac4b102aea13130086862c741844dfb495e8ef978ed`; contained EXE SHA-256: `3cc6050d520d6468bdbec58c4668b1de446bb53c92a9219df34976f8fcb078a8`. Artifact expires 2 January 2027 and is publicly downloadable.
- This is a test build, not a production-signed release. Physical two-PC LAN acceptance W01–W12 remains NOT RUN. `main` remains unchanged.

## Resume checkpoint — CI #1710 green and latest installer verified (19 December 2026)

- Current code/test head: `cc6d4195cc69c9d3d985816f8f4d8f44c8ca842a` on `desktop-foundation`.
- Windows CI #1710 / run `50470137168`: **SUCCESS**. Automated tests and all Windows installer, upgrade/reinstall/uninstall, Owner first-run recovery, encrypted SQLite/WAL/backup, Electron native SQLite and DPAPI safeStorage gates passed. The corrected pending-request write-failure regression fixture now correctly targets the randomized atomic temp file; no production code change was needed for that test correction.
- Latest artifact ID `17303255680` (`Shekh-Stock-Windows-Installer`), expires 2 January 2027. ZIP SHA-256 `0438b464ee08fa78ee16d0932a9ee44be9989663c54868f31af0b48afe348b5f`; extracted EXE SHA-256 `4cdada0340a7ca0aa28458e25494bfbc5d821a86390d8e3b3465fe4fcbeecd42`. EXE PE header verified. Unsigned test build; artifact is public because the repository is Public.
- Reviewed automatic backup/restore recovery, pending shop-client persistence, LAN TLS identity and TLS-pinned client transport. No confirmed new defect in this bounded pass. Do not describe this as full penetration testing.
- Next: continue LAN request lifecycle/body-limit review, then backup destination/removable-drive handling and concise owner recovery instructions. Actual second-HDD restore and two-PC W01–W12 acceptance require physical Windows hardware.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; Dashboard unchanged. Production licence enforcement remains blocked pending Owner policy and production-key custody decisions.

## Owner backup guide added — 19 December 2026

- Added `docs/OWNER-BACKUP-RECOVERY.md`. It documents Owner-only automatic backup configuration to a second drive, manual verified backup, database restore and replacement-PC precautions.
- Physical second-HDD tests remain pending. Next source work is LAN request lifecycle/body-limit review; do not make speculative changes without a confirmed defect and regression test.

## 2026-12-19 checkpoint — LAN command body cap, CI #1711 and shop-isolation review

- Added a regression test for an oversized chunked `/v1/command` body with no Content-Length. The HTTPS host returns 413 and does not call the command adapter.
- Windows CI #1711 / run `50471008622`, source head `be1d06840e3ac68b7cdbf4be9264a47d148dd4a5`: **SUCCESS**. Automated tests, encrypted database/backup checks, Windows installer build, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite, DPAPI safeStorage and artifact upload all passed.
- Latest installer artifact ID `17303266958`, size 132,631,357 bytes, expires 2 January 2027. ZIP SHA-256 `780fc707e1f99890130c45c5918480c14ecd6f53f45a938e3c221c55b92308f9`. Extracted `Shekh Stock Setup 1.0.0.exe` size 132,624,743 bytes; SHA-256 `935078b9e26f8ad522ecd789d2a9eb342ca4408b6c9ff10e7f0c8302f73a135c`; MZ/PE signatures verified. This remains an unsigned test build; artifact is public because repository visibility is Public.
- Reviewed LAN allowlist, shop-client authorizer, commerce queries, sales/returns/damage, inventory overview, and transfer lifecycle. Staff inventory and sales/history/dashboard queries are scoped to the assigned shop; purchase-cost fields are withheld from staff; sale/return/damage writes enforce shop assignment; transfer requests to a shop require Owner approval, dispatch is limited to the sending shop/Owner, and receipt to the receiving shop/Owner. `locations:list` intentionally exposes active location names/types for transfer requests, not GSTINs or other-shop stock. No confirmed new defect found in this bounded source/test review.
- Existing regression coverage includes shop isolation, staff reassignment/session revocation, cross-shop return denial, owner-only stock adjustment and replacement receipt, and transfer approval/dispatch/receipt gates. This is not a full penetration test. Physical two-PC W01–W12 and second-HDD recovery remain pending.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged; Dashboard design unchanged.

## 2026-12-19 checkpoint — restore-journal bound verified; backup-folder hardening in CI

- Windows CI #1712 / run `50472059510`, implementation commit `52d88f47f67cddb9abd4edb63e644c655781308f`: **SUCCESS**.
- Windows CI #1713 / run `50472072027`, regression-test commit `7f6389afef491b859d22cfe203860a810b3c9cdb`: **SUCCESS**. The 16 KB restore-journal bound and regression test passed the full Windows workflow, including encrypted SQLite/WAL/backup, installer, upgrade/reinstall/uninstall, Owner recovery, native SQLite, DPAPI safeStorage and installer upload.
- CI #1713 installer artifact ID `17303219534`, 132,631,574 bytes, expiry 2 January 2027; artifact is a test build and is publicly downloadable because the repository is Public. It predates the subsequent backup-folder cleanup hardening and is not the latest source build.
- Follow-up backup hardening: commit `d9e37ae9e1b3b384f6664067c01690a07acc92b4` limits orphan-temp cleanup to the currently selected backup directory; commit `fc9f31a3588418f1267a0682e0e00cbf7f6df67c` makes legacy plaintext quarantine reject symlinked/non-directory backup paths. Regression tests are in `65e6c3ab91e3ba928914fcce563113d81394ff48` and `a09efc926770e80f36fc993a98ff7740dff76a7a`.
- CI #1714–#1717 are running for these backup changes. At this checkpoint, #1717 has passed automated tests and is building the Windows installer; upgrade/recovery/DPAPI/artifact-upload gates are still pending. Do not call this latest backup hardening fully verified until #1717 completes successfully.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; physical second-HDD and W01–W12 tests remain pending.


## Checkpoint — transfer movement/audit assertions added (19 December 2026)

- Reviewed `electron/inventory/service.cjs` accessory FIFO and mobile IMEI transfer dispatch/partial receipt paths.
- Extended `tests/transfer-workflow.test.cjs` to assert transfer stock movement direction/quantities, audit records and transfer-device status transitions in addition to existing batch-layer and IMEI checks.
- Test-only commit `17a1ec21f294d9f26ee7246033abac56c3292c85`; branch file re-read confirmed the expected content SHA. No CI run/status is available for this commit; do not claim new assertions passed.
- Continue purchase/return, stock-out/adjustment and damage/replacement reconciliation. Preserve `main`, Dashboard and business data; no installer unless requested or a major module is complete.


## Checkpoint — full stock movement-to-ledger coverage expanded (19 December 2026)

- `tests/security-inventory.test.cjs` now checks signed stock-movement totals against `inventory_balances` and batch quantities/valuation per location across purchase, transfer, sale, good return, damage, replacement, stock adjustment, stock-out and supplier return.
- Exact movement references and matching audit rows are asserted. Supporting test commits: `17a1ec21f294d9f26ee7246033abac56c3292c85`, `32fe233cd88db5b4da02f1e5fce93814b842f711`, `bda4183ee58349b9cae49177a5bdb5c6ecb02a02`, `2eef625e140d620e50c27b0689161b4fc2fd7394`.
- `tests/transfer-workflow.test.cjs` separately asserts accessory FIFO layers, partial receipts, mobile IMEI state transitions, movement totals and audit rows.
- No CI run/status is available for the latest test commit. Treat the added tests as pending until full Windows CI passes; no production code was changed.
- Next: obtain full Windows CI verification, fix only reproducible failures, then extend reconciliation to mobile-specific stock-out/returns/replacements and report totals.


## Checkpoint — mobile IMEI movement reconciliation added (19 December 2026)

- Mobile stock-out now has test assertions for movement direction/quantity and audit linkage.
- Good customer return → same-IMEI resale tests now assert return and sale movement/audit records.
- Damaged mobile return tests assert no usable-stock return movement; the replacement receipt must create exactly one inbound movement and audit record.
- Test commit `246c49dc449de843d19aac3d784629e712b9d2dc`; no CI run/status is available yet. Do not mark tests green until full Windows CI passes.
- Next: obtain CI for the latest test commit, then resolve only actual failures and finish the remaining cross-location/IMEI audit.


## Checkpoint — mobile supplier return reconciliation added (19 December 2026)

- Added exact movement and audit checks for purchase → sale → good return → supplier return of the same mobile IMEI.
- Test commit `0440f29b276b85f34a89cfea877348b3bbcca453`; Windows CI #1737 / run `50491188622` in progress. Do not claim green until the full Windows workflow finishes.


## Checkpoint — exact FIFO cost and return allocation (schema v36)

- Added `sale_items.cost_total_minor` and `sale_items.cost_layers_json`, plus `sale_return_items.cost_total_minor` via migration 036. New sales store exact extended FIFO cost and original layer sequence; new returns store exact allocated cost. Historical rows remain NULL and use the legacy quantity × unit-cost fallback.
- Profit summary, dashboard daily profit and operational return history use exact totals. Good accessory returns restore original FIFO cost layers; damaged returns record exact cost and remain separate from usable stock.
- App-code commit `c962141e4191e37a8c34077adc0dfb7048362267`; follow-up commits `41410eaa03be3817bbd4c9de80edc49a81a06d39` and `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951` fix regression fixtures and schema-v36 encrypted migration check.
- CI #1736/#1737 passed; #1738/#1739 found test-fixture mismatches which were corrected. CI #1740 / run `50492998872` PASSED: 401/401 app tests, 29/29 encrypted migration prototype tests, encryption/backup, Windows installer build, upgrade/reinstall/uninstall, first-run Owner recovery, native SQLite and DPAPI.
- Preserve `main`, approved Dashboard and business data. No installer delivered in this checkpoint.


## Final Windows verification — CI #1740 SUCCESS (19 December 2026)

- Verified app/test commit: `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`; run `50492998872`; all 22 workflow steps succeeded.
- 401/401 application tests and 29/29 encrypted migration prototype tests passed. Encrypted SQLite, WAL, wrong-key, backup, previous/current installer builds, upgrade/reinstall/uninstall, first-run Owner recovery, Electron native SQLite and Windows DPAPI all passed.
- Schema v36 exact FIFO cost and partial-return allocation is verified. Software-side purchase/sale/return/damage/replacement/stock-out/adjustment/transfer movement reconciliation and audit assertions are verified.
- Remaining release acceptance is external: physical W01–W12, real scanner/printer, second-HDD backup/restore, two-PC LAN and two-shop transfer drills, production Authenticode certificate, commercial licence policy/key custody, repository privacy decision and representative third-party export data.
- `main` SHA remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; working branch `desktop-foundation`. No installer delivered in this checkpoint, per user preference.
