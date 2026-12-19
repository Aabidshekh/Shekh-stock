# Shekh Stock — Current Release Audit Register

Last reviewed: 18 December 2026
Branch: desktop-foundation
Baseline HEAD before this register: ade414f66d8d51c5420797293f371b0de9df06f2

## Rules
- This register covers the existing Windows Mobile Shop release only. Android, Repairing Workspace, iPhone and multi-business profiles remain future phases.
- Preserve the approved Dashboard theme/layout.
- Work only on desktop-foundation. Do not modify/merge/rebase main without explicit owner approval.
- Status vocabulary: NOT STARTED, IN PROGRESS, BLOCKED, DONE — VERIFIED.
- Mark DONE — VERIFIED only with commit/file + test or workflow evidence + stated limits.
- Commercial licensing requirements below were already approved by the owner; do not ask the owner to decide them again.

## Current module status — supersedes older queue snapshots (19 December 2026)

| Module | Current status | Remaining work / limit |
|---|---|---|
| Windows desktop foundation | IMPLEMENTED + WINDOWS CI VERIFIED | Physical install, offline restart, upgrade/reinstall and data-preservation acceptance W01/W02/W12. |
| Database, migrations and source of truth | IMPLEMENTED + AUTOMATED TESTS | Owner-controlled real business-data staging/reconciliation and acceptance; no live data migration has been performed here. |
| Generic import engine | IMPLEMENTED + AUTOMATED TESTS | Third-party historic purchase/sales adapters wait for a representative redacted export. |
| Product catalogue, categories and locations | IMPLEMENTED | Physical location stock, zero-stock category and role-scope acceptance. |
| Purchases, batches and supplier ledger | IMPLEMENTED; ACCOUNTING RECONCILIATION AUDIT OPEN | Review full ledger balance/tax/return aggregation and reconcile representative purchase/payment/return records. |
| Sales, invoices, discounts and GST | IMPLEMENTED; ACCOUNTING RECONCILIATION AUDIT OPEN | Reconcile real test invoices, inclusive/exclusive GST, discount allocation, invoice print/read-only history and daily reports. |
| Returns, damage and replacements | IMPLEMENTED; REGRESSION FIXES CI VERIFIED | Full movement/cost/IMEI ledger reconciliation and physical return/replacement acceptance. |
| Transfers and partial receipt | IMPLEMENTED; REGRESSION FIXES CI VERIFIED | Reconcile transfer ledger against batches, IMEIs, location balances and movement history; physical two-shop acceptance. |
| Owner/staff permissions | AUTHENTICATION AUDIT VERIFIED | Combined stock/finance scope audit and real staff isolation test W07 remain open. |
| Dashboard, inventory and reports | IMPLEMENTED; VISUAL AUDIT COMPLETED | Final date-range, revenue/profit/returns/damage and location-total reconciliation remains part of the open accounting audit. Do not change approved Dashboard appearance. |
| Barcode and labels | SOFTWARE FLOW IMPLEMENTED | Actual scanner, direct printer and both label-size tests W05/W06/W11. |
| Backup and restore | SOFTWARE AUDIT DONE — VERIFIED | Second physical disk, restore drill, replacement-PC/profile and retention/failure tests W04–W06/W12. |
| LAN host/client | SOFTWARE ARCHITECTURE IMPLEMENTED + CI | Real two-PC pairing, simultaneous writes, offline/reconnect/revoke and shop isolation W10. |
| Browser demo | BASIC SAMPLE-ONLY MODE IMPLEMENTED | Optional phone/browser review and controlled private demo delivery; never use real business data. |
| Commercial licensing | VERIFIER + HOST IDENTITY + OWNER REQUEST EXPORT IMPLEMENTED | Production import/status, production signing-key custody, rehost and enforcement policy remain blocked; no licence enforcement or seat limit is active. |
| Installer and commercial release | WINDOWS TEST BUILDS VERIFIED; PRODUCTION SIGNING BLOCKED | Legitimate Authenticode certificate/secrets, repository privacy decision and owner release approval. |
| Physical shop acceptance | NOT RUN | All W01–W12 require actual owner hardware/actions; no CI result can mark these PASS. |
| Future modules | NOT STARTED — FUTURE SCOPE | Repairing Workspace, Android, iPhone and multi-business profiles begin after current Windows release acceptance. |

**Important distinction:** CI-green means automated/code/build verification only. It does not prove actual shop hardware, accounting approval, real data migration, production licence issuance, private distribution or production signing.

## Confirmed complete gates
| ID | Work | Status | Evidence / limit |
|---|---|---|---|
| AUD-001 | Fresh all-pages visual audit | DONE — VERIFIED | Browser run #393, run ID 50336319569; artifact 17244077843; 20 screenshots manually reviewed across 23 sections. Dashboard unchanged. |
| AUD-002 | Correct screenshot navigation-state harness | DONE — VERIFIED | Commit 9d513e5b44bf543f5d9209dcc18c4af51be2a6f1; run #393 passed. This corrected test capture, not a confirmed product navigation defect. |
| AUD-003 | Windows CI installer/recovery gate | DONE — VERIFIED | Run #1579, ID 50332176931; 335/335 app tests, 29/29 isolated encryption tests, npm audit 0 vulnerabilities, Windows installer/upgrade/reinstall/uninstall, first-run recovery, native SQLite and DPAPI smoke passed. CI is not real-PC acceptance. |
| AUD-004 | Browser smoke/business-flow baseline | DONE — VERIFIED | Run #392, ID 50332439244; artifact 17242666568. Covers demo isolation, navigation, stock-in, product edit, barcode/labels, Dashboard filters, stock-out, returns and related flows. |
| AUD-005 | Commercial requirements continuity | DONE — VERIFIED | Checkpoint commit ade414f66d8d51c5420797293f371b0de9df06f2; requirements and current implementation gap recorded. |

## Current software/release tasks
| ID | Work | Status | Evidence / next action |
|---|---|---|---|
| AUD-010 | Full feature-by-feature audit of all current pages, controls, calculations, roles and workflows | IN PROGRESS | 23 UI sections, 43 test files and 188 repository paths identified. Audit each module against owner requirements; add each gap below before fixing. |
| AUD-011 | Demo isolation and private demo delivery | IN PROGRESS | demo-mode.js uses shekh-stock-demo-v1: namespace; 4 tests in tests/demo-mode.test.cjs verify browser storage isolation/reset/banner and no activation in Electron/normal browser. Still verify test run in current CI, production/demo entry wiring, private delivery and no real data exposure. |
| AUD-012 | Lifetime commercial licensing and activation | NOT STARTED | Approved model: lifetime; multi-shop/shop-device limits; hardware-bound signed license; offline request/response files; PC transfer/replacement; signature/tamper validation. No license/activation/entitlement source module or license-specific tests found in recursive branch tree. |
| AUD-013 | License issuance/signing service | NOT STARTED | Owner-side signing must be separate from customer app; private signing key must not ship in app, installer or repository. Design and test secure issuance/revocation/transfer. |
| AUD-014 | Entitlement enforcement | NOT STARTED | Enforce shop/device counts and licensed capabilities in trusted main/backend services, not renderer-only. Add clone, device-limit and shop-limit tests. |
| AUD-015 | Customer-specific private installer/update delivery | NOT STARTED | Windows NSIS build exists, but no customer licensing gate/update distribution workflow was found in current source audit. Define private delivery and verify authorized build/version per customer. |
| AUD-016 | Windows Authenticode installer signing | BLOCKED | docs/RELEASE-SIGNING.md: requires owner-provided trusted code-signing certificate and GitHub secrets WIN_CSC_LINK / WIN_CSC_KEY_PASSWORD. Do not request PFX/password in chat. |
| AUD-017 | Real Windows owner-PC acceptance W01–W09 | BLOCKED | Requires owner hardware/actions: install, offline restart, recovery, second physical disk backup/restore, replacement profile, staff isolation, stock/accounting and GST acceptance. See docs/OWNER-WINDOWS-ACCEPTANCE.md. |
| AUD-018 | Physical private LAN multi-PC acceptance W10 | BLOCKED | Requires at least two real PCs and shop network; concurrent writes, host restart, revocation, wrong-shop staff, certificate mismatch and retry tests. |
| AUD-019 | Physical barcode scanner/printer acceptance W11 | BLOCKED | Requires actual scanner/printer and both agreed label sizes. |
| AUD-020 | Backup retention/failure physical acceptance W12 | BLOCKED | Verify second-device destination, retention and failed destination behavior on owner hardware. |
| AUD-021 | Third-party purchase/sales history import | BLOCKED / DEFERRED | Roadmap says defer until a real source export format is available for reconciliation. Do not invent a format; revisit when owner supplies a representative redacted export. |
| AUD-022 | Real phone/browser review of browser demo | NOT STARTED | Roadmap records this as optional browser compatibility review; does not replace Windows desktop tests. |

## Initial audit observations
- `desktop-foundation` contains 188 paths and 43 test files. UI currently has 23 main sections (prior browser audit); this is a coverage inventory, not proof that every workflow is complete.
- `demo-mode.js` is loaded by index.html before renderer/storage-bridge.js and app UI scripts. In browser demo mode it installs an isolated localStorage wrapper with a fixed demo namespace; it does not activate when window.shekhDesktop exists. The four demo tests cover key isolation/reset behavior, but a real Windows installed-app demo and controlled customer distribution are separate concerns.
- `electron/main.cjs` and `electron/preload.cjs` expose the installed desktop bridge and business APIs; commercial licensing must be added to the trusted main-process boundary, not as a renderer-only check.
- Current `package.json` private=true is npm package metadata and does not prove GitHub repository visibility. Repository visibility has not been changed.
- `docs/ROADMAP.md` contains stale unchecked notes: Windows run #1579 described as still running; public demo verification; and future-phase modules mixed among current-release unchecked tasks. Reconcile this document so it does not mislead future chats.
- Current GitHub Actions evidence: browser #393 success (50336319569), browser #392 success (50332439244), Windows #1579 success (50332176931).

## Module audit queue
| Module | Status | Audit focus |
|---|---|---|
| Authentication, owner recovery, staff roles | DONE — VERIFIED | Reviewed `auth.cjs`, all 5 focused auth tests, `renderer/auth-ui.js`, trusted IPC/preload contract tests, and paired-LAN shop authorizer. Confirmed scrypt password hashing (12–256 chars), 8-hour in-memory sessions, persistent 5-failure/60-second lockout, dummy hash for unknown users, temporary-password gate, owner-only staff operations, session revocation on reset/reassignment/deactivation, transactional audit rollback, and paired-device shop binding. No concrete defect found. Verification evidence: Windows CI #1579 passed 335/335 app tests; focused source review complete. Limits: not a live penetration test or physical multi-PC acceptance.
| Dashboard, date filters, KPIs and profit | IN PROGRESS | Confirmed chart-scale defect: negative gross profit was mapped against a zero-to-positive-only scale and clipped. Fixed with `renderer/dashboard-chart.js` zero-aware scale; `renderer/app-ui.js` now maps mixed/negative values and the sales area to the zero baseline. Added `tests/dashboard-chart.test.cjs` (4 cases: mixed loss/profit, all-negative, all-positive, empty/unverified) and mapped it in `scripts/test-impact-map.json`. Commits: app `f61a788efbc3e5de523e897892c13743414f7e5f`; helper `44aee9d4ce3c181e15459652209e2fdfdee476d1`; tests `b1bf943a2733faa8c76d8c35a3b7b5f839211d11`; impact map `fb997d4b32b8bf2cb833762e28c88657516f8aad`; script order verified in `index.html` (`b7c604d70d8f72b12f714e3b236cb78b11226926`). Browser smoke #396 passed (run ID 50340348354) on helper commit `44aee9d4ce3c181e15459652209e2fdfdee476d1`. Windows runs #1582–#1584 failed at the same CSP hardening test because its expected external-script list omitted the newly added `renderer/dashboard-chart.js`; application tests otherwise showed 338 passing / 1 failing in #1584. Updated `tests/csp-hardening.test.cjs` to include the helper in both the script-source allowlist and syntax-parse list; fix commit `7f021a5bee51ae2cde9b671239338a8d3a83f6a5`. Fresh Windows CI #1585 passed on run ID `50341874295`; all app tests, isolated encrypted SQLite/WAL/wrong-key/backup tests, Windows installer build, upgrade/reinstall/uninstall, first-run recovery, Electron native SQLite and Windows DPAPI checks passed. Installer and lockfile artifacts uploaded. This verifies the code/test build, not owner physical acceptance. Still audit normalized summary/date filters, location scoping, empty states, profit/returns and damage separation. Preserve design. |
| Product catalog/categories | NOT STARTED | Zero-stock categories, category CRUD, product icons, product visibility/location scope, duplicate codes and deletion safeguards. |
| Purchases/Stock In/suppliers | NOT STARTED | Supplier ledger, GST arithmetic, batch cost/price layers, IMEI and accessory quantity, barcode generation and duplicate prevention. |
| Sales/invoices/barcode | NOT STARTED | Scan-to-cart, batch price selection, FIFO/manual selection, discounts, GST/non-GST, invoice immutability/printing and stock rollback. |
| Stock Out/adjustments | NOT STARTED | FIFO/manual batch, exact IMEI, owner-only adjustments, movement audit and cost correctness. |
| Returns/damage/replacements | NOT STARTED | Original invoice/IMEI matching, good/damaged stock, replacement receipt, separate damage loss and immutable history. |
| Transfers/locations | NOT STARTED | Approval/dispatch/partial receipt, shop/godown scoping, date/history and no cross-shop data leaks. |
| Inventory overview/reports/history | NOT STARTED | Per-location counts/value, purchase vs selling totals, source-of-truth, filters and immutable read/print. |
| Notifications/low stock | NOT STARTED | Owner alerts, per-product limits, language, severity, read state and no misleading notifications. |
| Import/export/migration | NOT STARTED | Preview, validation, backup, idempotency, reconciliation, source preservation and failure rollback. |
| Backup/restore/recovery | IN PROGRESS | Targeted source review started: encrypted SQLite key-store, encrypted backup verification, daily automatic snapshots, 1–365 day retention, symlink/non-regular path rejection, plaintext legacy quarantine, atomic restore staging, pre-restore safety backup, restore journal and startup rollback inspected. Existing tests cover wrong-key/corrupt restore, symlinks, activation failure, crash recovery and unsupported directory flush. Remaining: run targeted/full CI on current HEAD; inspect automatic backup retention/destination-change/error paths and startup key recovery; add any missing regression tests. Physical second-disk, restore drill and replacement-PC checks remain W04–W06/W12.
| Private LAN/client | NOT STARTED | Host/client authorization, device pairing, role/shop scope, replay, retry, host-offline and concurrent transactions. |
| Installer/startup/update | NOT STARTED | Clean install, upgrades, data preservation, app paths, signing, license gating and private updates. |
| Commercial licensing/private demo | IN PROGRESS | AUD-011 through AUD-015. |

## Exact next action
1. Verify fresh Windows CI triggered by CSP test correction commit `7f021a5bee51ae2cde9b671239338a8d3a83f6a5`; confirm dashboard-chart tests and all 335+ app tests pass. Browser smoke #396 passed before the test-only correction.
2. Continue Database & Backup/Restore audit: inspect automatic backup configure/destination changes, retention edge cases, key-store/recovery startup, interrupted restore and backup failure reporting. Add tests only for confirmed coverage gaps.
3. Run focused backup/restore tests and full Windows CI. Preserve existing live data and never claim physical second-drive acceptance from CI.
4. Then complete Permissions/Stock/Accounting audit, then LAN/Multi-PC audit, followed by Dashboard final verification and Product Catalog. Keep the approved Dashboard design unchanged.

## New-chat handoff
Read this register, docs/PROJECT-CONTINUATION.md, docs/ROADMAP.md and docs/OWNER-WINDOWS-ACCEPTANCE.md. Verify live branch HEAD and latest CI. Resume at Exact next action. Authentication/owner/staff audit is DONE — VERIFIED; next module is Dashboard/date filters/KPIs/profit. Do not repeat completed visual/Windows CI or authentication review unless new evidence/regression appears. Do not modify main.

## Checkpoint refresh — 18 December 2026 (owner requested durable continuity)

- Owner explicitly reiterated that checkpoints must be maintained so completed work is not repeated in future chats.
- This register and `docs/PROJECT-CONTINUATION.md` remain the durable source of truth. At every meaningful milestone update both with exact task status, commit SHA, test/CI evidence, limits, all pending gates, and the next concrete action.
- New-chat startup must verify live `desktop-foundation` HEAD, `main` HEAD and latest relevant CI before edits; read the continuation checkpoint, this register, roadmap, owner acceptance, deep audit and release reconciliation. Resume from the exact next action; do not repeat verified work without new regression evidence.
- Backup/Restore source review now includes automatic backup destination validation, configure waits for an active backup, retention validation, legacy plaintext quarantine, failed-integrity preservation, encrypted key-store fail-closed behavior and interrupted restore recovery. No new confirmed code defect found in this pass. Physical second-drive backup/restore remains owner acceptance W04–W06/W12.
- Windows workflow #1585, run ID `50341874295`, latest observed jobs: automated tests, isolated encrypted SQLite/WAL/wrong-key/backup tests, Windows installer build, upgrade/reinstall/uninstall, first-run recovery, Electron encrypted SQLite and Windows DPAPI safeStorage all succeeded. At last check the workflow was still in progress during lockfile/installer artifact upload; do not mark final workflow complete until run conclusion is success.
- Dashboard chart correction commit `7f021a5bee51ae2cde9b671239338a8d3a83f6a5` remains under fresh Windows CI verification. Keep Dashboard audit IN PROGRESS until full CI and remaining KPI/date/location/profit checks are complete.
- **Next exact action:** re-check Windows run `50341874295` final conclusion; then run/verify focused Backup/Restore tests and inspect backup IPC/settings persistence/error reporting. Update both continuity documents before moving to Permissions/Stock/Accounting audit. Continue only on `desktop-foundation`; leave `main` untouched.


## Verification update — Windows CI #1585 completed

- Workflow run: https://github.com/Aabidshekh/Shekh-stock/actions/runs/50341874295
- Branch: `desktop-foundation`; final job conclusion: `success`.
- All workflow steps completed successfully, including application tests, isolated encrypted SQLite/WAL/wrong-key/backup checks, Windows installer build, previous-version upgrade/reinstall/uninstall, first-run owner recovery, Electron encrypted SQLite native module, Windows DPAPI async safeStorage and artifact uploads.
- This closes the CI verification for the Dashboard chart/CSP correction build. It does not close Dashboard business-calculation audit or physical owner acceptance.
- Backup IPC source review: owner checks are present on status/configure/manual backup/restore; settings are written to app_kv only after the chosen directory passes service configuration; failed first backup is returned as backupError while the valid folder/retention preference remains saved for retry. Manual backup waits for automatic backup idle and verifies the produced backup before reporting success.
- Backup/Restore remains IN PROGRESS pending focused restore/IPC coverage reconciliation and real owner hardware acceptance W04–W06/W12.
- **Next exact action:** complete the Permissions, Stock and Accounting audit after closing the backup software-source/test pass. Preserve the distinction between software CI and owner acceptance.


## Permissions, Stock & Accounting audit — checkpoint 18 December 2026

**Status: IN PROGRESS — source/test review underway; no new defect confirmed in this pass.**

Verified source paths:
- `electron/inventory/service.cjs`: owner-only manual stock adjustment and Stock Out; FIFO/manual batch selection; mobile IMEI-level Stock Out; idempotency fingerprinting; shop-scoped barcode/batch lookup; transfer request/approval/dispatch/partial receipt and receiving-location authorization.
- `electron/commerce/service.cjs`: sale location is forced to assigned shop for staff; staff cannot override price, GST settings or discount; saved batch/device selling price is used; GST/non-GST invoice validation; return/damage/replacement records are transactional and stock-aware.
- `electron/commerce/supplier-ledger.cjs`: supplier purchase returns and payments are owner-only, idempotent and audited; purchase returns are tied to original received purchase/batch and original IMEI for mobile.
- `tests/security-inventory.test.cjs`: dedicated regression coverage exists for staff transfer request/owner approval/dispatch/partial receipt, rejected transfer, owner-only adjustment, FIFO and selected batch, stock-out replay safety, shop isolation, purchase/return/damage, IMEI lifecycle, supplier return/payment reconciliation and inventory valuation.

Specific transfer integration test verifies partial receipt then final receipt, sending/receiving balance reconciliation, remaining batch quantities and preservation of different selling-price layers. Mobile transfer tests verify exact IMEI identity through dispatch/receipt.

**Not yet verified/closed:** full cross-ledger reconciliation for purchase/sale/return/damage/replacement/transfer combinations; numeric overflow and malformed input edge cases; all IPC adapters and renderer-to-service mapping; end-to-end CI run on any code changes. No changes made to application code in this review pass because no reproducible defect has been confirmed.

**Next exact action:** continue tracing purchase and sale allocation/cost-layer updates, then compare all movement ledger entries against inventory balances and batch layers in mixed transaction scenarios. Keep Dashboard visuals unchanged.

## Mixed batch selling-price protection — 18 December 2026

**Status: CODE + REGRESSION TEST COMMITTED; Windows CI #1586 IN PROGRESS.**

- Confirmed issue: one accessory sale line used the first FIFO batch's saved selling price while the FIFO cost/quantity loop could consume additional batches with a different saved selling price. This could charge the wrong price for units from a later batch.
- Fix commit: `f8b99ae7547c13c7c5981d668671d443059bf3e7`. `electron/commerce/service.cjs` now rejects a FIFO sale line if its requested quantity crosses into a different saved selling-price layer. The owner can split the invoice into explicit batch-priced lines; each line then uses its own batch selling price and cost.
- Regression test commit: `b6f2295613b301d43f183997801911e089f46530`. New test proves rejected mixed-price sale leaves inventory/batches unchanged and split explicit-batch lines preserve each batch's selling price and cost.
- CI: Windows run #1586, ID `50344516597`, triggered on service fix SHA `f8b99ae7547c13c7c5981d668671d443059bf3e7`; observed status was `in_progress` at checkpoint. Test commit `b6f2295613b301d43f183997801911e089f46530` followed; verify run conclusion and that workflow tests that commit before declaring verified.
- Limitation: this guard intentionally refuses one line spanning differently priced batches; the renderer flow must let owner/staff create separate batch-priced invoice lines when needed. Confirm the UI supports this before marking the end-to-end barcode/price workflow complete.
- Permissions/Stock/Accounting audit remains IN PROGRESS. Next: reconcile purchase/sale/return/damage/replacement/transfer ledgers and check UI/IPC support for split batch lines; then LAN security audit.


## Normalized sale UI role contract — checkpoint 18 December 2026

- Renderer review confirms normalized sale entry is bound from the desktop render flow; it supports automatic FIFO, explicit batch selection, batch barcode scanning that auto-adds an invoice item, and separate invoice lines for separate batches.
- Confirmed integration defect: normalized sale form always sent `unitPriceMinor`, `gstPercent` and `priceIncludesGst` for staff. Backend correctly rejects staff-supplied overrides, so staff could not complete normalized sales through this form.
- Fix commit: `e32a34efdee5febaebbb9bec3023eb6eb148022e`. The renderer now sends these override fields only for owner sessions; staff submissions omit them so the backend derives saved batch/device selling price and product GST configuration. This preserves owner override capability.
- Windows CI #1588 (ID `50344848114`) and browser smoke #397 (ID `50344848116`) were in progress at checkpoint; verify both final results before marking the fix verified.
- UI supports selecting a batch and its price, and quantity validation against selected batch stock. Barcode scanning selects the matching batch, loads its saved price and triggers Add Item.
- Mixed FIFO price-layer protection fix: `f8b99ae7547c13c7c5981d668671d443059bf3e7`; regression test commit `b6f2295613b301d43f183997801911e089f46530`. A sale line cannot silently consume later batches with a different saved selling price; separate explicit batch lines are supported.
- Permissions/Stock/Accounting audit remains IN PROGRESS pending full CI and reconciliation across purchase, sale, customer return, supplier return, damage, replacement and transfer. Physical W08 accounting acceptance remains owner action.


### Staff sale UI restriction follow-up — 18 December 2026

- Follow-up UI hardening commit: `c5b4097a9a2d39b2f0e5b81252e2a5d90919478a`.
- In normalized sale form, staff now see saved selling price and GST fields as read-only; manual discount is read-only and reset to zero. Backend remains authoritative and independently rejects staff overrides/discounts.
- Browser smoke #397 for renderer payload change `e32a34efdee5febaebbb9bec3023eb6eb148022e` passed. Windows CI #1588 for the same commit was still in progress; the follow-up commit requires its own CI verification.


### FIFO mixed-price regression test correction — 18 December 2026

- Windows CI #1587 and #1588 exposed a test-only schema assumption: `sale_items` intentionally has no `batch_id` column. Batch identity is consumed in the transaction; sale line stores the unit price and cost snapshot. The regression test queried a nonexistent column.
- Corrected the test to assert the actual persisted sale-line selling price, unit cost and quantity for each explicit batch line, while separately checking the selected batch IDs through the invoice inputs and final inventory balance.
- Test correction commit: `b59bf80d548d74f89adc58eeca4718d77274616f`. Windows CI #1590 (run ID `50345528514`) was triggered on this commit and must finish successfully before the regression test is marked verified.
- The application fix itself passed Windows CI #1586 (`f8b99ae7547c13c7c5981d668671d443059bf3e7`). Staff UI hardening browser smoke #398 passed; Windows CI #1589 was in progress at checkpoint.


### LAN / multi-PC security review — source pass 1 — 18 December 2026

- Reviewed `electron/host/lan-https-server.cjs`, `lan-https-client.cjs`, `lan-command-policy.cjs`, `shop-client-authorizer.cjs`, `shop-client-bootstrap.cjs`, command dispatcher and focused LAN authorization/end-to-end tests.
- Confirmed source controls: private IPv4 binding and peer filtering; HTTPS TLS 1.2–1.3; SHA-256 pinned host certificate checked before client transmits credentials/commands; paired-device credential required; one-time pairing endpoint with strict body shape and separate low rate limit; bounded request/response sizes, timeouts, connection limits and per-IP request throttling.
- LAN command allowlist excludes owner administration, stock intake/adjustment, supplier/purchase administration, backups, restore, imports, file dialogs and host setup. Host resolves paired device/shop from its own pairing database; client cannot choose device/location context. Staff session must belong to the paired shop; read filters are overwritten with paired shop ID; backend service independently scopes inventory overview and sale details. Device revocation is checked by host authentication.
- Persistent replay guard consumes request IDs only after paired-device and staff authorization. Pending business request IDs are encrypted with Windows secure storage to prevent accidental duplicate writes after network timeouts.
- Existing end-to-end tests cover one-time pairing, assigned-shop staff login, scoped dispatch, replay rejection and device revocation; focused authorizer tests cover cross-shop and owner-session rejection.
- No confirmed source defect found in this pass. This is source/test review, not a live multi-PC penetration test or physical W10 acceptance. W10 remains an owner hardware acceptance step.
- Separate CI note: Windows #1589 failed because it was built from the older test commit that still queried nonexistent `sale_items.batch_id`. Corrected test is on commit `b59bf80d548d74f89adc58eeca4718d77274616f`; Windows #1590 is still running. Do not mark the FIFO regression test verified until #1590 succeeds.


### LAN authorization and transfer-detail edge review — 18 December 2026

- Reviewed `electron/host/lan-command-policy.cjs`, `shop-client-authorizer.cjs`, `shop-client-bootstrap.cjs`, `lan-https-server.cjs`, `electron/inventory/service.cjs`, and focused LAN end-to-end/authorizer tests.
- Confirmed `transfer:details` independently checks that a staff member belongs to either the sending or receiving shop before returning transfer lines/device identifiers; unrelated shops and unknown transfer IDs are rejected. Transfer receipt remains delegated to the receiving-shop check in the inventory service.
- Confirmed LAN request envelope rejects unknown fields/commands, caps JSON payloads, and host resolves paired device/shop from credential rather than client-supplied IDs. Staff session is checked before replay ID consumption. Rate-limit buckets are bounded and fail closed at capacity.
- Reviewed pending-request persistence: request IDs are encrypted with Windows secure storage, validated on read, bounded to 500 records/256 KiB, and unresolved requests older than six days require host-side reconciliation before retry. Re-pair/reset clears pending records. No confirmed security defect found in this review slice.
- Limit: source/test review only; no live multi-PC penetration test or W10 physical acceptance. Location-name listing intentionally exposes active location names, not stock or financial data, as asserted by the E2E test.
- Windows CI #1590 (run ID `50345528514`, SHA `b59bf80d548d74f89adc58eeca4718d77274616f`) remains `in_progress` at this checkpoint; do not mark the corrected FIFO regression test fully verified until its final conclusion is `success`.
- No application code changed in this pass. Next: continue cross-ledger reconciliation (supplier-return tax/cost, damaged customer returns/replacements, duplicate transaction lines and stock-movement invariants), then re-check CI and update this register.


### Exact damage-cost reconciliation fix — 18 December 2026

- Confirmed accounting defect: accessory damage can consume multiple FIFO batches with different unit costs; the old schema stored only a rounded average unit cost, so multiplying it by quantity could misstate damage loss.
- Added schema migration 033 (damage_records.total_cost_minor) with a safe historical backfill from existing quantity × stored unit cost.
- Normal stock damage now stores the exact sum of FIFO batch costs; mobile damage stores its exact device cost; damaged customer returns store the exact sale-line cost total. Legacy unit_cost_minor remains available for existing display/compatibility.
- Operational history and profit summary now read the exact total cost instead of recalculating from a rounded average.
- Added regression test with two FIFO layers costing 100 and 101 minor units: expected damage loss 201, while the legacy rounded average would have reported 202.
- Code/test commits: service 23deea26653a1a9cc7834692e32586224f3c2ec9; migration 3d1a2664f0a815a291f1633a623fb00ccd90684a; database migration registration a78d86e643004f10c79be56be9da30c32e51e738; regression test 8e093e3ff60121ec279b447be531ac2be8c93c56.
- Windows CI runs for sequential commits are in progress/queued; latest test SHA 8e093e3ff60121ec279b447be531ac2be8c93c56 run 50347990382 is queued. Do not mark verified until latest Windows CI completes successfully.
- Code is committed on desktop-foundation; main untouched. No Dashboard redesign. Next: inspect CI result/logs, then continue supplier-return tax and duplicate-line transaction invariants.

- Follow-up fixture correction: the focused in-memory test fixture now applies migration 033 before exercising the new column. Commit b7ea7b623d1e9a9e822363ff758b9144051e1e0f. Earlier CI run 50347990382 targets the immediately prior test SHA and is still in progress; await the workflow triggered by the fixture-correction commit for final verification.


### Customer-return duplicate-line invariant — 18 December 2026

- Found and fixed a real over-return edge case: the return loop checked already-returned quantity against the database for each line, but duplicate entries for the same sale_item_id in one request were not yet persisted during preparation. A repeated invoice line could therefore pass both checks and cumulatively return more than sold.
- Added an early uniqueness guard on saleItemId before creating the return record; SQLite transaction rollback remains an additional safety boundary.
- Added regression test: duplicate return lines for one sold quantity are rejected, no sale_return record remains, and stock balance remains unchanged.
- Commits: service b1f377d6a5109d3c0c57289324a1c27e05470357; regression test e2b55c3f2d1adbab2a82fb253a21dc74e54e332a.
- Exact damage-cost work remains pending Windows CI verification; run 50348102617 targets the previous fixture commit b7ea7b623d1e9a9e822363ff758b9144051e1e0f. Latest duplicate-return test commit has its own CI run expected; verify its status before marking either change fully tested.
- Main branch remains 5cc743afb1964fdd3efe341bc2e280465e3f3816 and was not modified. Continue on desktop-foundation only.


### Schema v33 test-suite alignment — 18 December 2026

- CI for the exact-damage-cost change exposed test-fixture and schema-version assumptions, not a production migration failure: several test fixtures lacked migration 033; schema replay test needed to remove the new column before simulating a v23 database; multiple tests still asserted schema version 32.
- Updated supplier-ledger fixture to apply migration 033, updated taxable-revenue migration replay to drop total_cost_minor before resetting to v23 and expect schema v33, and updated backup/restore, catalog, pairing, encrypted-provider/startup, and security-inventory test expectations to v33.
- Also added duplicate customer-return-line guard and regression test in prior commits: b1f377d6a5109d3c0c57289324a1c27e05470357 and e2b55c3f2d1adbab2a82fb253a21dc74e54e332a.
- Follow-up test-alignment commits: supplier fixture 55297d774b02be9d9aca8f17db89e3a74e6ae101; migration replay 3dcfa3e696cb459f87ffa4258881b4e5e6b97c78; backup restore 6175993afc59af0afe2194f7b0ddeedc127afb0e; catalog e195cbd61c718d28669a76475a857b67c253bd7f; pairing d14bab8226cc4cf56ff33da4982c3d0e3d0792fc; encrypted provider eb7c161357930fdd57be8e60c642a47c96bf3330; encrypted startup 64918e63db3af0521011ce416c5495a0895cbed3; security inventory 0a76c640ea0908acae490b78588cc36fdf6f89f9.
- New Windows CI runs are in progress for the sequential commits; latest currently visible run 50348940258 (SHA 64918e63db3af0521011ce416c5495a0895cbed3) is in progress. The latest security-inventory test update may have a newer run; verify the newest SHA/run before calling green.
- Branch refs at checkpoint: desktop-foundation 0a76c640ea0908acae490b78588cc36fdf6f89f9; main 5cc743afb1964fdd3efe341bc2e280465e3f3816 (untouched). Dashboard remains unchanged.


### Schema v33 CI follow-up — 18 December 2026

- Follow-up CI logs exposed remaining stale schema-v32 test names/assertions in security-inventory and encrypted plaintext-migration checks. Updated them to schema v33.
- Fixed the taxable-revenue migration replay fixture: migration 033 had already been applied by initial openDatabase; dropping its column and then deleting its migration record caused duplicate-column failure. Replay now deletes only migration records 24–32, retains the v33 migration record/column, and sets the legacy user_version to 23 so only missing intermediate migrations replay.
- Windows migration check had a transient Windows EBUSY during temp-directory cleanup; its cleanup now retries EBUSY/EPERM/ENOTEMPTY safely rather than failing immediately.
- Commits: security-inventory schema naming 3112620f3688eb4e01711ecc2ab88a555b9d555e; taxable migration replay 6d91bf039e048d5afc7c3e464bff56a1dbb0f8bb; plaintext migration check c16bed107590d2a0101bc2660771e692570216c5.
- Latest observed CI runs before the last commit: 50349962638 and 50349950976 were in progress; verify CI triggered by c16bed107590d2a0101bc2660771e692570216c5 before marking schema-v33 changes verified. Older runs failed due these stale expectations/fixtures and Windows cleanup lock; not release-green yet.
- Current branch HEAD c16bed107590d2a0101bc2660771e692570216c5; main 5cc743afb1964fdd3efe341bc2e280465e3f3816 unchanged.


### Schema v33 migration replay — fresh-chat continuation 18 December 2026

- Re-checked live refs: working branch `desktop-foundation`; code/test fix commit `cb3086e0bac74db20c76cc4a7cab3d064fde7424`. Main remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`; untouched.
- Latest completed Windows CI before this fix: run #1609 (ID `50350033263`) on `c16bed107590d2a0101bc2660771e692570216c5` FAILED at test 338/342: `tests/taxable-revenue-migration.test.cjs` reported `no such column: taxable_total_minor`. The test fixture had deleted migration records 24–32 but retained migration 33; the migration runner uses MAX(schema_migrations.version), so it saw version 33 and skipped the missing migrations 24–32.
- Corrected the isolated legacy-v23 fixture in commit `cb3086e0bac74db20c76cc4a7cab3d064fde7424`: remove v24–v33 schema artifacts (including v33 damage cost column and tables introduced by migrations 29/31/32), delete all migration records >=24, then reopen so migrations 24–33 replay in order. This is a test-fixture correction; production migration code was not changed.
- Verification status: **NOT YET VERIFIED**. No workflow run was returned for the fix SHA at the time of this checkpoint. Confirm a fresh Windows run includes this exact SHA, inspect the full suite and installer steps, and fix any further reproducible fixture issues before proceeding.
- Next exact action: verify CI for `cb3086e0bac74db20c76cc4a7cab3d064fde7424`; if green, continue supplier-return GST/cost and multi-line purchase/sale/return invariants, then update this register and continuation checkpoint.
- Keep all work on `desktop-foundation`; do not modify, merge or rebase `main`. Preserve the approved Dashboard. Physical W01–W12 acceptance, private commercial licensing/demo, Authenticode signing and future Android/Repairing Workspace/iPhone remain separately tracked.


### Release visibility and CI status update — 18 December 2026

- GitHub API confirms repository visibility is currently **public** (`private: false`). This conflicts with the already-approved commercial requirement not to publish source code, demo or installer publicly. No visibility change has been made; do not change repository visibility without the owner's explicit approval. Treat this as a high-priority release blocker and ask the owner to make the repository private through GitHub Settings, or explicitly authorize a visibility change if supported.
- Windows CI #1610 (run ID `50351123539`) is running against code/test fix `cb3086e0bac74db20c76cc4a7cab3d064fde7424`. At this update, automated tests are still running; no pass/fail conclusion yet. Earlier #1609 failed at migration replay test 338/342 with missing `taxable_total_minor`; see the preceding checkpoint for the fixture correction.
- Current observed refs after documentation checkpoints: `desktop-foundation` head `7c2be5c3c325d2a4e8c7e642bb7a4cbc6e9717e5`; `main` `5cc743afb1964fdd3efe341bc2e280465e3f3816` unchanged.


### Windows CI #1610 live checkpoint — 18 December 2026

- Run `50351123539`, code SHA `cb3086e0bac74db20c76cc4a7cab3d064fde7424`.
- `npm test`: **PASSED**.
- Dependency security advisory gate: **PASSED** (workflow proceeded past the gate).
- Isolated encrypted SQLite/WAL/wrong-key/backup behavior suite: **PASSED**.
- Workflow is currently at **Build previous-version installer for upgrade testing**. Windows installer, upgrade/reinstall/uninstall, first-run recovery, Electron native cipher and Windows DPAPI smoke steps remain pending. Do not mark the release gate complete until all are green.
- Production key path audit: `electron/security/database-key-store.cjs`, `electron/security/encrypted-sqlite.cjs`, `electron/security/encrypted-startup.cjs`, `electron/security/restore-recovery.cjs`. These are production paths; the separate `security-prototype/` directory is CI smoke support and explicitly not app runtime.


## Supplier return/accounting audit checkpoint — 18 December 2026

- Windows CI #1610 (run ID 50351123539) completed with final conclusion **success** on code/test SHA cb3086e0bac74db20c76cc4a7cab3d064fde7424. All workflow steps passed: app tests, dependency advisory gate, encrypted SQLite/WAL/wrong-key/backup checks, previous-version installer build, Windows installer, upgrade/reinstall/uninstall, first-run owner recovery, Electron native encrypted SQLite, Windows DPAPI async safeStorage, and artifact uploads.
- Reviewed electron/commerce/supplier-ledger.cjs, electron/commerce/service.cjs, tests/supplier-ledger.test.cjs and migrations 026/027. Existing tests cover owner-only supplier actions, payment/return idempotency, supplier renaming without losing ledger association, over-return rollback, mobile IMEI return to supplier, rejection of stock-out IMEIs, cumulative partial-return GST paise allocation (credits 119/120/119; GST 55 total), and supplier balance reconciliation.
- Source review confirms purchase-return entries are unique per original purchase item within a request; return quantities are checked against original purchase quantity; original batch and location stock are checked; mobile returns require the original eligible IMEI; stock/batch/device updates, return rows and audit record are within one SQLite transaction. Return credit uses original unit cost plus cumulative GST allocation.
- No new production defect confirmed in this slice; no product code changed. Supplier/accounting audit remains **IN PROGRESS** pending broader cross-ledger mixed transaction and IPC/UI reconciliation. Existing test coverage is not a substitute for real shop accounting acceptance.
- Current branch at start of this checkpoint: desktop-foundation HEAD 0df4da6e6565dd1452d995af2230c52a31b2a604. main remains 5cc743afb1964fdd3efe341bc2e280465e3f3816 and is untouched.
- **Next exact action:** continue cross-ledger audit for purchase/sale/customer return/supplier return/damage/replacement/transfer, then inspect renderer and IPC mappings for those flows. Fix only reproducible defects; run focused tests and full Windows CI for code changes.
- Release blockers remain: repository visibility is public despite the private commercial requirement (owner action required; no visibility change made); commercial licensing/private delivery; Authenticode signing; real owner acceptance W01–W12. Preserve Dashboard design and work only on desktop-foundation.


## Damage write-off idempotency hardening — 18 December 2026

- Confirmed defect: the normalized damage form awaited product loading before disabling submit, allowing two fast submit events to enter the same write-off flow. The damage service had no request idempotency check, so a repeated request could deduct stock and record damage twice.
- Backend fix commit 28c3b679ad5dccf044e356f74be1fd68901c9703: damage requests now validate an idempotency key, persist a request fingerprint in the existing damage_records legacy metadata fields, and replay the original result for the same request. Reuse of a key with a different payload is rejected. The existing unique partial index on damage_records.legacy_source_id prevents concurrent duplicate inserts; no schema migration required.
- Renderer fix commit 40b18f4b2fbc5bfb376ac78ad75b30a68ba817b3: lock submit synchronously before any await, disable button immediately, keep one request key for retries, and clear it when the user changes the form.
- Regression test commit 1387a471062647f32651154429d55b0c39ed7801 verifies replay returns the same damage record, one stock reduction only, and changed-payload key reuse is rejected. UI contract test commit caa5fb0532598eca9b1a2a212a8a4ef178bfbe6a verifies lock-before-await and stable key forwarding.
- Verification pending at checkpoint: Windows #1611 (run 50354371391) on backend commit; Windows #1612 (50354383707) and browser smoke #399 (50354383667) on renderer commit; Windows #1613 (50354419960) on regression test commit. All were in progress at last observation. Do not mark the fix verified until the latest SHA's Windows CI and browser smoke finish successfully.
- Continue on desktop-foundation only. main and approved Dashboard remain unchanged. Repo is still public and remains a commercial release blocker requiring owner action.

## Exact damage-cost and idempotent write-off hardening — 18 December 2026

- Found a reporting discrepancy: owner Profit Summary used exact damage_records.total_cost_minor, while Dashboard dailyProfit calculated damage loss as quantity * rounded unit_cost_minor. For mixed FIFO batch costs these can differ by paise/rupees. Fixed daily_damage to SUM(d.total_cost_minor) in commit f2f2d213b38af4418b79263dee622cfbebcc5f2d.
- Added a regression fixture in tests/security-inventory.test.cjs: exact damage records 400 + 201 must report daily damage loss 601, not rounded 602. Test commits 56c4a9b7bf8e5b86233264266e8cb33deb687fd1, 72f91410b40478d9a22ea7946468505594424827 and f1b7444a347b0f06acc0c079532a6e76d0b0df77 (fixture and reopen assertion corrections).
- Damage double-submit hardening: backend commit 28c3b679ad5dccf044e356f74be1fd68901c9703; renderer immediate in-flight guard/stable request key commit 40b18f4b2fbc5bfb376ac78ad75b30a68ba817b3; idempotency and UI regression tests commits 1387a471062647f32651154429d55b0c39ed7801 and caa5fb0532598eca9b1a2a212a8a4ef178bfbe6a.
- Avoided reusing legacy-import metadata for normal write-off requests. Added migration 034_damage_idempotency.sql with dedicated damage_records.idempotency_key/request_fingerprint fields and a unique partial index (migration commit 8b8c4eec031bcd566057e8ca724be161ae377757); registered schema version 34 in electron/database/database.cjs (ac1af0d00053ef74da1df56f82ee92322da824ca); service uses the dedicated fields (438e9f7f4e564c239dff8f4394f4c6ab6ad57c7b, final fingerprint check 5caa63264f12d5685c7bad494d1605d85fc95421). Fixture and schema version 34 checks updated in b35615f288285fdb1bddfaeb2e46da87d90d7944 and f1b7444a347b0f06acc0c079532a6e76d0b0df77.
- UI browser smoke #399 (run 50354383667) passed on renderer SHA 40b18f4b2fbc5bfb376ac78ad75b30a68ba817b3. Windows CI runs #1611–#1623 are still in progress as of this checkpoint; latest code SHA is 5caa63264f12d5685c7bad494d1605d85fc95421, Windows run #1623 is 50355056724. Earlier CI #1610 (50351123539) remains green on prior code SHA cb3086e0bac74db20c76cc4a7cab3d064fde7424. Do not call the latest damage/accounting changes verified until Windows CI finishes green.
- Broader purchase/sale/customer return/supplier return/damage/replacement/transfer source and IPC mapping review continues. Existing purchase return GST rounding, supplier ledger, customer return idempotency, replacement idempotency and stock transfer controls have been inspected; no further defect confirmed in those flows in this pass.
- Keep desktop-foundation only. main remains 5cc743afb1964fdd3efe341bc2e280465e3f3816 and untouched. Preserve Dashboard design. Commercial release blockers remain public GitHub visibility (owner must make repo private), licensing/private delivery, code signing and physical W01–W12 acceptance.

## Schema 34 regression follow-up — 18 December 2026

- CI Windows run #1631 (50355834126), SHA 09f0a944fc64e0049c341c7e083ad287ca3ebbec: full automated suite passed 343/343. Its separate encrypted SQLite/WAL/wrong-key/backup smoke suite then failed only because security-prototype/plaintext-migration-check.cjs still asserted schema version 33 after migration 034. Updated that isolated test fixture to schema 34 in commit 808bc22c775c557fb13de5f953ec317cbe586406; latest Windows run #1633 (50356462244) is queued/in progress.
- Added schema-upgrade assertions for damage_records.total_cost_minor, idempotency_key, request_fingerprint and unique partial index in commit ee2f7f087e83252cd62722738398f65903c97cea.
- Fixed customer-return replay comparison: request fingerprint is stored inside legacy_metadata_json for sale_returns, so replay must parse that JSON instead of reading a nonexistent request_fingerprint column. Fix commit 4eb8ae2d6b11880acc8e261e125e4947cb0c59fe.
- Updated schema 34 expectations across encrypted startup, backup/restore, category, device pairing, encrypted database provider and migration tests. Taxable revenue migration fixture now removes the migration-034 idempotency index/columns before replaying historical migrations. The full suite reached 343/343 on run #1631.
- Do not call the current build fully verified until run #1633 and the follow-on Windows installer steps complete successfully.

## Windows installer green gate and supplier ledger audit — 18 December 2026

- Windows CI #1633 (run 50356462244) succeeded on code SHA 808bc22c775c557fb13de5f953ec317cbe586406. All steps passed: automated tests; encrypted SQLite/WAL/wrong-key/backup; previous-version installer; Windows installer; upgrade/reinstall/uninstall; first-run owner recovery; native encrypted SQLite under Electron; Windows DPAPI safeStorage; artifact uploads. This verifies that exact SHA only.
- Added supplier-return GST cumulative allocation regression: purchase line total 3 minor units at 18% GST, split into three single-unit returns, credits must be [1,2,1], total 4 with no paise loss. Test commit ac5606987a35cd9db52367b54be6b9e4c1df873f.
- Fixed supplier ledger omission of legacy supplier payments whose supplier_id is null but supplier_name_snapshot matches; summary already included these. Code commit 877af2208077ebfae76608aa214ccff3e5dcc7b1; regression commit 19be691345fba6d1fd7c86ec48ea064c50506689.
- Supplier rename now atomically attaches legacy name-only purchases, purchase returns and payments to the stable supplier_id before changing the name. Code commit dba2ba28f05fa58b2c5a66159b1db44ab578731c; regression commit 72fbd95197485871985d50270fb152cd22672e28.
- Supplier return ledger name fallback now applies only when supplier_id IS NULL, so an old name snapshot cannot override a stable supplier_id. Code commit 148219a97923472f2aa691dc9888f4c72c1f5cd7; regression commit 5fd87c843b1d119eedebd1a9578b94ba35133cc6.
- Windows CI runs #1634–#1640 were in progress at this checkpoint; run #1640 targets the latest test SHA 5fd87c843b1d119eedebd1a9578b94ba35133cc6. Do not claim these latest supplier ledger changes verified until a run on latest SHA completes all gates.
- Main branch remains unchanged at 5cc743afb1964fdd3efe341bc2e280465e3f3816. Dashboard theme/layout unchanged. Public repository visibility, commercial licensing/private delivery, code signing and physical W01–W12 shop acceptance remain release blockers.


## Checkpoint update — 19 December 2026 (LAN queue CI + Backup/Restore continuation)

- Windows CI #1709 (run ID 50469753094) on checkpoint commit `eb0ac42daac64586e0b7a074c3f36a9c3d70dfd9` failed in automated tests: 388/389 passed; test 355, `shop client pending-request queue recovers after a failed file write`, failed with `Missing expected rejection`. Installer and downstream Windows smoke steps were skipped. This is a test-fixture interception mismatch: production writes to a UUID-suffixed temporary file (`shop-client-pending-requests.json.<uuid>.tmp`), while the failing test revision intercepted only the final path.
- Current `desktop-foundation` version of `tests/shop-client-bootstrap.test.cjs` now intercepts paths beginning with `pendingPath + "."`, which covers the actual temporary file. This is source inspection only; the corrected test has NOT been verified by a fresh green Windows workflow. Keep LAN queue regression/CI status IN PROGRESS until the exact corrected branch head completes full CI.
- Continued Backup/Restore source audit: reviewed `electron/backup/automatic.cjs`, `electron/backup/restore.cjs`, `electron/security/database-key-store.cjs`, `electron/security/restore-recovery.cjs`, `electron/main.cjs` backup IPC and `electron/preload.cjs` bridge, plus `tests/backup-restore.test.cjs`. Existing coverage includes encrypted/SQLite integrity and foreign-key verification, corrupt/wrong-key rejection, safety backup before restore, staged restore and rollback, crash recovery, unsupported directory flush preserving older snapshots, symlink rejection, changed backup destination, retention and partial-file cleanup. No new reproducible production defect confirmed in this pass.
- Backup/Restore remains IN PROGRESS: remaining source/test reconciliation is automatic backup status/configure failure reporting, startup recovery/key-loss paths and exact coverage for retention/destination/error cases. Physical second-disk and replacement-profile acceptance remain W04–W06/W12 and cannot be closed by CI.
- No application code changed in this pass. Dashboard/theme unchanged. Continue only on `desktop-foundation`; keep `main` untouched.

## Exact next action
1. Verify the fresh Windows workflow for the corrected pending-request test (must include the current branch test content); inspect all steps through installer, upgrade/reinstall/uninstall, owner recovery, encrypted SQLite and DPAPI. Do not call it green based only on the test file.
2. Finish Backup/Restore audit by reconciling the remaining automatic backup status/configure/error paths and startup recovery/key-loss coverage against tests; add a regression only for a confirmed gap.
3. Run focused backup/restore tests and full Windows CI for any code change; then update this register, roadmap and continuation checkpoint with exact SHA and results.


## Checkpoint update — 19 December 2026 (owner recovery-record validation)

- Confirmed source defect in `electron/security/encrypted-startup.cjs`: `ensureRecoveryCode` treated any JSON recovery record with only `version=1` and `algorithm=aes-256-gcm` as valid once the owner-confirmation marker existed. A truncated/structurally malformed record with those two fields could therefore suppress the recovery-code prompt while DPAPI key storage still worked. This could leave the owner believing recovery was configured when the record could not be used after Windows-protected key loss.
- Fixed by validating canonical base64 field lengths before accepting the confirmed record: salt 16 bytes, nonce 12 bytes, ciphertext 32 bytes, authentication tag 16 bytes. Invalid records now trigger the existing owner recovery-code confirmation flow; cancellation preserves the old file, confirmation atomically replaces it.
- Added regression test `startup does not treat a malformed confirmed recovery record as a valid owner recovery backup`, covering cancel/preserve and confirm/repair behavior.
- Commits on `desktop-foundation`: source fix `21c5e4daf77cfd1441526ade61637b3ffc2be1c0`; regression test `3292855dd4a163fa015532f4e6f1dde73955fa83`. Source blob `1ccf7ceef893012c31d8e19eabdaf7cd54931532`; test blob `57fb677d62f485feab485a025e76199f18477ce6`.
- Verification status: commit and changed-file diff verified through GitHub. No workflow run is currently returned for the new test commit; the regression test and full Windows build are NOT yet CI-verified. Do not mark this item DONE — VERIFIED until Windows workflow passes.
- Previous Windows CI #1709 / run ID `50469753094` remains failed (388/389 tests; pending-request queue failure); its downstream installer/smoke checks were skipped. The corrected temporary-file interception in the branch test source still needs a fresh workflow result.

## Exact next action
1. Obtain a fresh Windows workflow result for the current `desktop-foundation` code and inspect all jobs through installer, upgrade/reinstall/uninstall, first-run owner recovery, encrypted SQLite and DPAPI checks. If no workflow is triggered, safely trigger the existing `windows-build.yml` workflow on this branch.
2. If the new recovery-record regression fails, fix the reproducible issue and rerun focused tests plus full Windows CI.
3. Continue Backup/Restore automatic status/configure/error reporting and physical acceptance mapping; update all checkpoint documents with exact evidence.


- **Live verification update:** Windows workflow #1719 / run ID `50475801858` has now started for regression-test commit `3292855dd4a163fa015532f4e6f1dde73955fa83`. Dependency advisory step completed successfully; automated test step is currently running. No pass/fail conclusion yet. Installer and downstream Windows checks remain pending.


## Automatic backup error reporting — 19 December 2026

- Windows CI #1719 / run 50475801858 on recovery-record regression SHA 3292855dd4a163fa015532f4e6f1dde73955fa83 completed SUCCESS. All 19 workflow steps passed, including automated tests, encrypted SQLite/WAL/wrong-key/backup checks, installer build, upgrade/reinstall/uninstall, first-run owner recovery, Electron native encrypted SQLite and Windows DPAPI safeStorage.
- Continued automatic-backup audit found a real status-reporting defect: failures in backup-directory preflight and orphan-temp cleanup occurred before the service's error-recording catch, so the backup operation rejected while getStatus().lastError could remain empty.
- Fixed in 40a055a472280901ff97878d88bd4875ed9243f7: preflight failures now populate lastError before propagating. Added regression test in a625a2c719a388bef56b8c2f63d2449d95a5eda8 for an EACCES orphan-temp cleanup failure, asserting the status retains the error.
- Verification for the new fix/test is pending: Windows CI #1720 / run 50477468819 (source commit) and #1721 / run 50477471616 (test commit) were in progress at checkpoint. Do not mark this defect VERIFIED until the latest workflow completes successfully.
- Continue review of backup/restore owner UI and IPC status mapping after CI; physical second-drive and replacement-profile checks remain owner acceptance items.


## Backup & Restore owner UI checkpoint — 19 December 2026

- Windows CI #1720 (run 50477468819) and #1721 (run 50477471616) completed successfully. #1721 includes the automatic-backup preflight error regression test.
- Owner-only Backup & Restore UI and IPC were traced: owner login binds the SQLite controls; staff login does not bind/show them; preload exposes backup/status/configure/restore calls; main-process handlers enforce `auth.requireOwner`.
- Additional confirmed UI gap: the automatic-backup status service returned a filesystem durability warning and count of quarantined legacy plaintext snapshots, but the Owner UI did not display either. Fixed in `renderer/auth-ui.js`; shared status formatting now displays folder, retention, last verified snapshot, last error, durability warning and quarantined legacy snapshot count in the Backup page and owner sidebar controls.
- Regression assertions added in `tests/ipc-contract.test.cjs`.
- Commits: UI change `4f778bd84139e298e77cfd3c019fc14600031787`; corrected newline/test assertions `3d116a1c14910a5eb45756e2d70aea718bb17c17`.
- Verification pending at checkpoint: Windows CI #1722/#1723 and browser smoke #401/#402. Do not close the UI fix until these pass.
- Physical second-disk backup/restore and replacement-PC checks remain owner acceptance W04–W06/W12.


## Backup & Restore software audit closure — 19 December 2026

- Latest code commit `3d116a1c14910a5eb45756e2d70aea718bb17c17` passed Windows CI #1723 / run `50478249361`: all 22 steps successful, including 372-test suite, encryption/SQLite, installer, upgrade/reinstall/uninstall, first-run recovery, native module and DPAPI checks.
- Browser smoke #402 / run `50478249358` passed all 10 steps on the same code commit. Browser smoke #401 / run `50478198037` also passed.
- Earlier intermediate CI #1722 / run `50478198157` failed because an over-escaped test regex caused a JavaScript SyntaxError in `tests/ipc-contract.test.cjs`; corrected in the final commit above and verified by #1723. No production runtime defect was implicated.
- Software-side Backup & Restore audit is now **DONE — VERIFIED** for the reviewed code paths: automatic backup preflight error reporting, Owner UI durability/legacy quarantine status visibility, owner-only UI/IPC authorization and restore/backup flows. This is not a physical hardware acceptance sign-off.
- Still open: owner acceptance W04–W06/W12 (real second physical disk, restore drill, replacement PC/profile recovery). CI cannot close those.
- Next audit module: Permissions, Stock & Accounting. Continue on `desktop-foundation`; keep `main` and approved Dashboard unchanged.


## Permissions, Stock & Accounting audit — 19 December 2026 (in progress)

- Backup & Restore software audit closed DONE — VERIFIED: Windows CI #1723 / run 50478249361 passed all 22 steps and browser smoke #402 / run 50478249358 passed all 10 steps on code SHA 3d116a1c14910a5eb45756e2d70aea718bb17c17. Physical W04–W06/W12 remains owner acceptance.
- Started role/location and stock transaction review across `electron/security/auth.cjs`, `electron/inventory/service.cjs`, `electron/commerce/service.cjs`, `electron/commerce/supplier-ledger.cjs`, and their auth/inventory/transfer/supplier regression suites.
- Confirmed existing coverage includes owner-only purchasing and manual stock adjustments, staff shop scoping, owner-only cost/profit/supplier ledgers, staff cost redaction, exact IMEI workflows, FIFO/manual batch selection, transfer approval/partial receipt, return/damage/replacement handling, audit atomicity, session revocation and idempotency.
- Found a concrete arithmetic-safety gap: stock-out and normalized stock-adjustment cost aggregation could exceed JavaScript's safe-integer range even when each unit cost and quantity were individually valid. Such a transaction could write inventory while returning/logging an imprecise total cost.
- Fixed in `electron/inventory/service.cjs` and added atomic no-write regression in `tests/security-inventory.test.cjs`: safe-integer checks now cover mobile/accessory stock-out totals and positive/negative normalized stock adjustment totals. Commit: `e1338cf8fdaaddff0c30e1257bbec286b9c9599c`.
- Verification pending: focused inventory tests, Windows CI and browser smoke for this commit. Do not mark this module verified until CI passes.


## Transfer FIFO cost safety — 19 December 2026 (verification pending)

- Added a safe-integer guard around accumulated FIFO batch costs during transfer dispatch in `electron/inventory/service.cjs`.
- Added regression `transfer dispatch rejects unsafe extended batch cost totals without changing stock` in `tests/transfer-workflow.test.cjs`; it asserts the transfer remains approved and both location balances and source batch quantity remain unchanged after rejection.
- Commit `bab8e507226ccb992863e433b502aeefb2b9df8f`; full 209-entry project tree preserved in follow-up `2a81eb64183e0f120d991e73bf563834ae41db1f`.
- [ ] Windows CI and browser smoke for this exact code commit. Existing CI #1724 targets earlier commit `e1338cf8...` and cannot verify this addition.


## Permissions, Stock & Accounting — arithmetic safety verification checkpoint (19 December 2026)

- Transfer dispatch FIFO cost aggregation: safe-integer guard and atomic regression are verified by Windows CI #1725 / run 50484530133 (22/22) and browser smoke #403 / run 50484530075 (10/10), on code tree 2a81eb64183e0f120d991e73bf563834ae41db1f.
- Customer-return damaged-item extended cost: added a safe-integer check before writing the damage record; transaction rollback regression included. Commit 63353455c8b658515e31f8e3ef08ced7f2c6433b.
- Stock-out and normalized stock-adjustment aggregates: added safe-integer checks for combined cost and quantity totals before writes; regression verifies multi-product overflow leaves all stock/ledger rows unchanged. Commit 81bcc9a960bbe868cef532c72cda7035d37d3f7a.
- Test fixture correction: the damaged-return overflow test now drops and recreates completed_sale_items_readonly_update only around its synthetic legacy-cost seed. Production immutability trigger remains active for the actual return test. Commit 897d741529751b642d9b0bddabc9b12803d7c3ee.
- Windows CI #1728 / run 50485788209 passed all 22 steps on 897d741529751b642d9b0bddabc9b12803d7c3ee; automated suite: 399 passed, 0 failed. Installer, upgrade/reinstall/uninstall, first-run recovery, encrypted SQLite/WAL/wrong-key, native module and Windows DPAPI checks passed.
- The earlier CI #1726 failed only because its test fixture attempted to update an immutable completed sale item. The fixture was corrected; #1728 passed. Do not classify this as a production immutability failure.
- Module status: IN PROGRESS — NOT CLOSED. Continue full ledger reconciliation and authorization/transaction review. Physical Backup & Restore owner acceptance W04–W06/W12 remains separate and open.


## Stock adjustment quantity boundary — 19 December 2026

- Confirmed positive normalized stock adjustment computed before + quantityDelta without checking whether the result remained a JavaScript safe integer. Fixed by rejecting unsafe resulting quantity before writes in electron/inventory/service.cjs.
- Added regression to the multi-product stock transaction safety test: an existing MAX_SAFE_INTEGER balance/batch plus one unit must reject and preserve balance, batch quantity and empty adjustment ledger.
- Code commit c31e435e4a910edf5fd132557711d161644695db.
- Windows CI #1729 / run 50486482192 passed all 22 steps on this exact commit. Automated suite: 399 passed, 0 failed; installer, upgrade/reinstall/uninstall, first-run owner recovery, encrypted SQLite/WAL/wrong-key, native SQLite and Windows DPAPI checks passed.
- Module remains IN PROGRESS; continue remaining stock/device/financial ledger reconciliation.


## Returned mobile resale defect — 19 December 2026

- Found that a good customer return restores a mobile device with status returned, and inventory/transfer/stock-out workflows treat returned as usable, but sale price lookup and sale consumption only accepted status in_stock. This prevented a good returned phone from being resold.
- Fixed both sale queries to accept status IN ('in_stock','returned'); sold state and batch/balance decrement remain unchanged.
- Regression: a purchased IMEI is sold, returned in good condition, and resold using the same IMEI; verifies returned → sold, batch quantity 1 → 0 and shop balance 1 → 0.
- Code commits: 80bdbef6bc463406a6b9a5a8fce122fa5fd16c93 and follow-up 138ef353c91a4c15573b3674327c24b4d6b42500 (both sale lookup and sale-consumption paths).
- Windows CI #1730 / run 50487329573 passed all 22 steps on 138ef353c91a4c15573b3674327c24b4d6b42500; automated suite 400 passed, 0 failed.
- Permissions, Stock & Accounting remains IN PROGRESS; continue remaining balance/batch/device/ledger reconciliation.
