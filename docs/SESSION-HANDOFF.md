# SHEKH STOCK — SESSION HANDOFF

> Single source of truth: `docs/MASTER-PROJECT-ROADMAP.md`. Detailed evidence: `docs/CURRENT-AUDIT-REGISTER.md`. Owner blockers: `docs/OWNER-RELEASE-DECISIONS.md` and `docs/LICENCE-INTEGRATION-READINESS.md`.

Last updated: 21 December 2026 — schema v38 / Windows CI #1785 reconciled; software-only release audit closed; exact next-chat resume point recorded.

## Current verified application checkpoint

- Repository: `Aabidshekh/Shekh-stock`.
- Work branch: `desktop-foundation` only.
- Latest verified application-code SHA: `de03ab9369067de2f4fa70c5220b932b7c230aae`.
- Latest Windows CI: #1785 / run `50756039274` — SUCCESS, 22/22 workflow steps.
- Test evidence: 408/408 application tests; signed offline licence fixture 1/1; encrypted-storage suite 29/29; dependency audit 0 known vulnerabilities.
- Schema v38 passed migration and encrypted-migration fixture checks. v38 stores the product name snapshot on each new sale line so later product-master renames do not rewrite historical invoice descriptions.
- CI Windows gates passed: installer build, previous-version upgrade, same-version reinstall, uninstall/data-preservation smoke, first-run Owner recovery, encrypted SQLite native module and Windows DPAPI safeStorage. These are CI checks, not physical PC acceptance.
- Current documentation branch HEAD after this documentation batch: `a841fc0d08c8249e40685a5553d0da58561f07aa` (refresh live before continuing). Later documentation commits update project records only; they do not change the tested application code. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.

## Software-only audit closeout

The following source/test audits have been reviewed and are CLOSED for the current Windows release unless a new code change or reproducible discrepancy appears:

1. Sales, invoice immutability, GST/non-GST snapshots, inclusive/exclusive and mixed-rate tax, discounts, rounding, profit/COGS and returns.
2. Inventory lifecycle: purchase, supplier ledger/payments/returns, FIFO and manual batch selection, batch selling-price boundaries, stock adjustment, transfers/partial receipt, customer good/damaged returns, damage loss and replacements.
3. Barcode scan-to-cart: recognised 15-digit IMEI, batch barcode and product SKU; successful scans auto-add to the invoice cart. Selected mobile device and batch saved prices are used. Physical scanner behavior is still untested.
4. Dashboard Today default, manual DD-MM-YY/ISO date lookup, Asia/Kolkata business dates, selected Shop/Godown scope, sales history, inventory valuation and profit. Approved Dashboard theme/layout was not changed.
5. Owner/Staff permissions, trusted-frame IPC, shop-specific scope, sensitive purchase-cost/profit redaction, session revocation, LAN paired-device scope, command allowlist and replay protection.
6. Automatic backup and restore source review: safe destination/path validation, symlink rejection, verified encrypted snapshots, cleanup, retention fallback, integrity/key/schema checks, pre-restore safety backup, journaled replacement, rollback and interrupted-restore recovery. The backup/restore suite has 18 named regression tests.
7. Licensing integration boundary: standalone Ed25519 verifier and request-only DPAPI/safeStorage installation identity plus Owner activation-request export are implemented. Production activation is intentionally not integrated because production key custody and commercial policy are not approved.

No confirmed new software defect was found in the latest bounded review, so no application-code change was required. Do not repeat these audits without new evidence.

## Exact next task — continue from here in the next chat

1. Read the Master Roadmap and Current Audit Register first.
2. Verify live `desktop-foundation` HEAD, `main` SHA and latest relevant Windows CI. Treat `de03ab9...` / CI #1785 as the latest verified application baseline until a newer application commit/run is confirmed.
3. There is currently **no remaining unblocked release-critical application-code task** identified in this software-only audit. Do not invent work or make speculative changes. Only fix a newly reproducible defect, add its regression test, run full Windows CI, then update all project records.
4. The next actual release gate is Owner physical acceptance W01–W12 using the intended Windows PC(s), second HDD, actual LAN, scanner and printer. The Owner has deferred all PC testing; keep every W01–W12 item PHYSICAL TEST PENDING. Do not ask the Owner to begin testing or mark any physical item PASS until the Owner resumes.
5. Owner/commercial blockers: repository privacy and old-artifact cleanup decision; legitimate Authenticode certificate and protected signing secrets; final Lifetime/Subscription prices and feature matrix; client-seat count/host-seat treatment; replacement-PC/rehost policy; offline grace/renewal/clock policy; production Ed25519 key custody. Do not guess or enforce these.
6. Production activation import/status/startup verification, production public key, seat enforcement and feature enforcement remain NOT IMPLEMENTED / OWNER-BLOCKED. Never ship a test key or let licence state block business data, invoices, backup, restore or export.
7. Public test artifact upload was explicitly approved by the Owner. Latest artifact from CI #1785 is ID `17419141620`, expires 4 January 2027; repository is PUBLIC and installer is UNSIGNED. This is a test build, not a commercial release. Do not provide installers repeatedly; only at a major milestone or when asked.
8. Keep `main` untouched, preserve the approved Dashboard theme/layout and all business data. Android, Repairing Workspace, iPhone and multi-business profiles remain future phases.

## Non-negotiable guardrails

- Work only on `desktop-foundation`; do not modify, merge or rebase `main` without explicit approval.
- Do not change repository visibility, branch protections or delete artifacts without explicit approval.
- Do not enable production licence enforcement, generate/provision a production key or sign an installer without the required Owner decisions and credentials.
- The product is Windows-installed Electron desktop software, offline-first; browser demo is not the final product.
- No photos are stored in the business database.
- CI success never counts as physical shop, scanner, printer, LAN, accountant or second-drive acceptance.
- User saying **OK** means continue the next safe task without asking again. Ask only when a real Owner decision, physical action or missing input blocks progress.
- After every meaningful batch update the Master Roadmap, Current Audit Register and Session Handoff with exact status, evidence, limitations and next task.
- Report briefly as **Complete / Pending / Next**.

