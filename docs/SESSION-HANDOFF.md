# SHEKH STOCK — SESSION HANDOFF

> Full ordered plan: `docs/MASTER-PROJECT-ROADMAP.md`. Current verified release status: `docs/CURRENT-AUDIT-REGISTER.md`.

Last updated: 19 December 2026 — Godown Dashboard scope fix committed; CI pending

## Mandatory continuation

1. Check `desktop-foundation` HEAD and the latest Windows CI for the latest application-code SHA.
2. Continue from the exact next task in the master roadmap; do not restart completed audits without a new failure or discrepancy.
3. User saying **OK** means continue the next task without asking again. Ask only when an Owner decision, physical action or missing input genuinely blocks progress.
4. After each meaningful batch, update roadmap and handoff with commit, tests, CI evidence, limits and next task.
5. Report concisely: **Complete / Pending / Next**.

## Guardrails

- Repository: `Aabidshekh/Shekh-stock`.
- Work branch only: `desktop-foundation`.
- Never modify/merge/rebase `main` without explicit approval.
- Preserve the approved Dashboard theme/layout.
- Final current product is Windows-installed Electron desktop software, offline-first; not browser-only.
- No photos in the business database.
- Do not change repository visibility, branch protections or delete public artifacts without Owner approval.
- Do not deliver installers repeatedly; only after a major milestone or when Owner asks to test.
- Never call CI checks physical shop acceptance.

## Current branch and verification

- Current `desktop-foundation` HEAD: `12e9610448750067ee2330ceff64dc6971ec463b` (application-code commit; documentation checkpoint will follow).
- Latest fully CI-verified application code: `806b7ee962bc65407448a1bbfbd0ad5c8e1fe951` (CI #1740). New code commit `12e9610448750067ee2330ceff64dc6971ec463b` is pending CI #1741 and browser smoke #404.
- Windows CI #1740 / run `50492998872`: SUCCESS, 22/22 workflow steps.
- Application tests: 401/401 passed; encrypted migration prototype: 29/29 passed.
- Schema v36 exact FIFO cost-layer migration and partial-return allocation regression are included.
- Encrypted SQLite/WAL/wrong-key/backup, installer build/upgrade/reinstall/uninstall, Owner first-run recovery, native SQLite and Windows DPAPI safeStorage checks passed.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, unchanged.

## Completed in latest engineering batches

- Exact extended FIFO cost is stored per sale line with original cost layers; partial good/damaged returns allocate the original batch costs without average-cost rounding drift.
- Dashboard daily profit, profit summary and return history consume the exact cost totals with historical fallback for older rows.
- Supplier immutable-history association, supplier ledger stable-ID priority and purchase-return/payment idempotency protections have regression coverage.
- Transfer dispatch/partial receipt preserves accessory batch layers and exact mobile IMEI state.
- Dashboard chart zero-baseline handling preserves negative gross-profit values.
- Windows CI #1740 verified the combined code checkpoint.

## Current code batch — verification pending

- Fixed Godown Dashboard scope: selected Godown location ID is now used for sales, profit and inventory instead of aggregating all shops and godowns.
- Added a regression in `tests/security-inventory.test.cjs`.
- Code commit: `12e9610448750067ee2330ceff64dc6971ec463b`.
- Windows CI #1741 / run `50502792865` and browser smoke #404 / run `50502792951` are running. Do not mark verified until both pass.

## Pending for current Windows release

- Remaining supplier ledger balance/tax/return reconciliation and staff read/write scope audit.
- Owner physical acceptance W01–W12: Windows install/offline restart, recovery, second HDD backup/restore, replacement profile/PC, staff isolation, stock/accounting, GST, two-PC LAN, scanner/printer and retention/failure.
- Repository privacy decision, Authenticode certificate/signing, and production licence policy/key custody.
- Third-party history adapters require a representative redacted export if they are needed.
- Android, Repairing Workspace, iPhone and multi-business profiles remain future phases.

## Exact next task

Verify CI #1741 and browser smoke #404 for commit `12e9610448750067ee2330ceff64dc6971ec463b`, then continue the remaining supplier ledger and staff read/write boundary review. Fix only confirmed defects with focused regression tests and full Windows CI. When that is clean, move to W01–W12 physical acceptance; do not mark those checks complete until Owner hardware tests are actually performed.

Never enable production licence enforcement without the Owner's policy choices and production key custody. Licence state must never block access to business data, inventory, invoices, backup, restore or export.
