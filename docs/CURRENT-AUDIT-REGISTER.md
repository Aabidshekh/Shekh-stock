# Shekh Stock — Current Release Audit Register

Last reviewed: 19 December 2026
Branch: desktop-foundation
Latest tested application code: 138ef353c91a4c15573b3674327c24b4d6b42500 (Windows CI #1731 SUCCESS; 400/400 application tests; 22/22 workflow steps).
Latest documentation checkpoint before this reconciliation: dacd986ee27a6b4cd0a66a6968d2064256323ff5.
Main remains 5cc743afb1964fdd3efe341bc2e280465e3f3816 (unchanged).

## Rules
- This register covers the existing Windows Mobile Shop release only. Android, Repairing Workspace, iPhone and multi-business profiles remain future phases.
- Preserve the approved Dashboard theme/layout.
- Work only on desktop-foundation. Do not modify/merge/rebase main without explicit owner approval.
- Status vocabulary: NOT STARTED, IN PROGRESS, BLOCKED, DONE — VERIFIED.
- Mark DONE — VERIFIED only with commit/file + test or workflow evidence + stated limits.
- Confirmed commercial direction: offer Lifetime and Subscription. Exact seat limits, host-seat treatment, rehost allowance, subscription grace/clock policy, feature entitlements and production key custody are still open; do not invent these values.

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

## Historical initial software/release task snapshot — superseded by Current module status above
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

## Historical initial audit observations — 18 December snapshot (superseded)
- `desktop-foundation` contains 188 paths and 43 test files. UI currently has 23 main sections (prior browser audit); this is a coverage inventory, not proof that every workflow is complete.
- `demo-mode.js` is loaded by index.html before renderer/storage-bridge.js and app UI scripts. In browser demo mode it installs an isolated localStorage wrapper with a fixed demo namespace; it does not activate when window.shekhDesktop exists. The four demo tests cover key isolation/reset behavior, but a real Windows installed-app demo and controlled customer distribution are separate concerns.
- `electron/main.cjs` and `electron/preload.cjs` expose the installed desktop bridge and business APIs; commercial licensing must be added to the trusted main-process boundary, not as a renderer-only check.
- Current `package.json` private=true is npm package metadata and does not prove GitHub repository visibility. Repository visibility has not been changed.
- `docs/ROADMAP.md` contains stale unchecked notes: Windows run #1579 described as still running; public demo verification; and future-phase modules mixed among current-release unchecked tasks. Reconcile this document so it does not mislead future chats.
- Current GitHub Actions evidence: browser #393 success (50336319569), browser #392 success (50332439244), Windows #1579 success (50332176931).

## Historical module audit queue — 18 December snapshot (superseded by Current module status above)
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

## Next exact action — current

1. Continue the final software-side movement reconciliation: purchase receipt/returns, sale/returns, stock-out/adjustment, damage/replacement and transfer dispatch/partial receipt must reconcile across batch layers, IMEIs, location balances, stock movements and audit records.
2. For each concrete discrepancy, add a regression test, fix it atomically, and verify focused tests plus full Windows CI. Do not change a calculation that matches the documented Owner policy.
3. Once software-side ledger reconciliation is closed, run the combined final software audit. Record all external gates separately: physical W01–W12, production licence policy/key custody, code signing, repository privacy and real third-party export files.
4. Preserve `main`, the approved Dashboard design and all business data. No installer unless a major module is complete or the Owner requests a test build.

## Current handoff

Read the **Current module status** section first, then `docs/MASTER-PROJECT-ROADMAP.md`, `docs/ROADMAP.md` and `docs/SESSION-HANDOFF.md`. Verify the live `desktop-foundation` HEAD and latest CI before editing. Continue the open Permissions/Stock/Accounting reconciliation audit only where a concrete path remains unreviewed or a reproducible defect is found. Backup & Restore software audit is DONE — VERIFIED; do not repeat it without new evidence. Physical W01–W12, commercial policy/key custody, code signing and repository privacy are external/Owner-dependent blockers. Keep `main` and the approved Dashboard unchanged.


## Accounting source review pass — 19 December 2026

- Reviewed normalized supplier purchase/return/payment writes and ledger reads in `electron/commerce/supplier-ledger.cjs`, supplier summary aggregation in `electron/commerce/service.cjs`, and Owner ledger rendering in `renderer/app-ui.js`.
- Confirmed stable supplier-ID matching takes precedence over legacy name snapshots; supplier rename attaches legacy rows before changing the name; purchase returns include allocated GST; payments and returns are reflected in both summary and chronological ledger. Existing regression tests cover legacy payment matching, supplier rename, conflicting supplier snapshots, owner-only access, invalid/over-return rollback, mobile IMEI supplier returns, and cumulative GST paise allocation.
- Reviewed profit/report treatment for GST-exclusive taxable revenue, cumulative partial customer-return allocation, returned cost credits, and damage-loss separation. Existing test coverage explicitly asserts a damaged customer return reverses the sale and returned cost credit while retaining a separate damage-loss amount; this matches the Owner requirement that damage loss be shown separately rather than deducted again from gross profit. No code change was made because the behavior is intentional and tested.
- Reviewed inventory valuation source: Owner purchase/selling valuation is derived from remaining batch layers, while staff receive only their assigned shop quantities and no purchase valuation. Dashboard inventory totals are filtered to the selected/assigned location.
- Latest full verification covering these source files: Windows CI #1731 / run `50487329573`, application suite 400/400 and 22/22 workflow steps passed on application code `138ef353c91a4c15573b3674327c24b4d6b42500`.
- No additional reproducible accounting defect was confirmed in this pass. Permissions/Stock/Accounting audit remains IN PROGRESS until the remaining movement-to-ledger reconciliation is completed; physical W07–W10 acceptance remains separate.



## Transfer movement/audit reconciliation coverage — 19 December 2026

- Reviewed `electron/inventory/service.cjs` dispatch/receipt behavior for accessory FIFO layers and exact mobile IMEI assignment. Dispatch and receipt update location balances through the shared movement writer; batch layers and device transit/receipt records are handled in the same database transaction.
- Extended `tests/transfer-workflow.test.cjs` to assert dispatch/partial/final receipt stock movement quantities, source/destination locations, audit entries and transfer-device item states, alongside existing batch-layer and IMEI assertions.
- Test-only commit: `17a1ec21f294d9f26ee7246033abac56c3292c85`. The branch file was re-read and its blob SHA matches the committed content. No CI run/status is available for this commit yet; these new assertions are NOT VERIFIED until the full Windows workflow passes.
- No production code changed in this checkpoint. Transfers remain IMPLEMENTED; movement reconciliation remains IN PROGRESS. Continue with purchase/return, stock-out/adjustment and damage/replacement movement-to-ledger coverage. Preserve `main` and the approved Dashboard.


## Expanded stock movement-to-ledger regression coverage — 19 December 2026

- Extended the existing full accessory lifecycle test in `tests/security-inventory.test.cjs` to reconcile, per location, the signed net of stock movement rows against `inventory_balances` and remaining batch quantities/valuation.
- The lifecycle now includes purchase receipt, transfer dispatch/receipt, sale, good customer return, damage write-off, company replacement, positive stock adjustment, manual stock-out and supplier purchase return. It asserts each source reference has exactly the expected movement row and each operational action has exactly one corresponding audit record.
- Related test-only commits: transfer movement/audit checks `17a1ec21f294d9f26ee7246033abac56c3292c85`; purchase receipt/return movement checks `32fe233cd88db5b4da02f1e5fce93814b842f711`; full accessory lifecycle reconciliation and replacement inclusion `bda4183ee58349b9cae49177a5bdb5c6ecb02a02` / `2eef625e140d620e50c27b0689161b4fc2fd7394`.
- Branch file re-read confirms the latest regression content is present. GitHub returned no CI run/status for the new test commit; all new assertions remain NOT VERIFIED pending a full Windows CI run. No production code changed and no accounting policy was altered.


## Mobile IMEI movement reconciliation coverage — 19 December 2026

- Extended mobile stock-out tests to assert the stock-out movement direction, quantity and audit record.
- Extended good-return/resale tests to assert the return movement and both sale movements/audit entries while preserving the same IMEI and original batch lifecycle.
- Extended damaged mobile return/replacement tests to assert that a damaged return creates no usable-stock return movement, while the company replacement creates exactly one inbound movement and audit record.
- Test-only commit: `246c49dc449de843d19aac3d784629e712b9d2dc`. Latest code/test blob was written to `desktop-foundation`; no CI run/status is available for this commit yet. These assertions remain NOT VERIFIED until full Windows CI passes.


## Mobile supplier-return movement reconciliation — 19 December 2026

- Extended the mobile supplier-return lifecycle test: purchase → sale → good customer return → supplier return of the same original IMEI. It now checks sale, customer-return and purchase-return movement references, final original-batch/location quantities, and both customer-return and supplier-return audit records.
- Test-only commit: `0440f29b276b85f34a89cfea877348b3bbcca453`.
- Windows CI #1737 / run `50491188622` was observed in progress for this commit. Do not mark this regression verified until all 22 workflow steps and automated tests complete successfully.


## Exact FIFO cost and partial-return accounting — schema v36 (19 December 2026)

- Added migration `036_exact_sale_cost_layers.sql`: sale lines now retain exact extended FIFO cost and their original cost layers; return lines retain the exact allocated cost. Historical rows remain NULL and use the previous quantity × unit-cost fallback without rewriting business data.
- Sale COGS, profit summary, dashboard profit and operational return history now use exact extended costs. Good accessory returns restore original FIFO cost layers as separate batches; damaged returns record exact layer cost and remain separate from usable stock.
- Added mixed-cost FIFO + sequential partial-return regression coverage, migration compatibility checks and overflow/corrupt-layer fallback checks.
- App-code commit: `c962141e4191e37a8c34077adc0dfb7048362267`; follow-up regression fixes: `41410eaa03be3817bbd4c9de80edc49a81a06d39` and encrypted migration fixture update `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`.
- Windows CI #1736 and #1737 passed. CI #1738/#1739 exposed schema-version fixture mismatches; those were corrected. CI #1740 is currently running; do not mark schema v36 or the new accounting regression suite fully verified until its complete Windows workflow passes.


## Schema v36 and movement-to-ledger verification closed — 19 December 2026

- Windows CI #1740 / run `50492998872` completed SUCCESS on app/test commit `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951`: 401/401 application tests and 29/29 encrypted migration prototype tests passed; all 22 workflow steps succeeded.
- Windows verification included licence fixture round-trip, encrypted SQLite/WAL/wrong-key/backup, previous-version and current installer builds, upgrade/reinstall/uninstall, Owner first-run recovery, Electron encrypted SQLite native module, Windows DPAPI and installer artifact upload.
- Schema v36 exact FIFO cost/partial-return accounting and software-side stock movement/audit reconciliation are now CI-VERIFIED. The full project is NOT yet release-accepted: physical W01–W12, production Authenticode signing, commercial licence policy/key custody, repo privacy decision and real-world hardware/data acceptance remain open.
- Current branch: `desktop-foundation`; `main` remains unchanged. No installer delivered to the user in this checkpoint.
