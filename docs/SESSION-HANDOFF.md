# SHEKH STOCK — SESSION HANDOFF

> Single source of truth: `docs/MASTER-PROJECT-ROADMAP.md`. Detailed evidence: `docs/CURRENT-AUDIT-REGISTER.md`. Owner blockers: `docs/OWNER-RELEASE-DECISIONS.md` and `docs/LICENCE-INTEGRATION-READINESS.md`.

Last updated: 21 December 2026 — schema v38 / Windows CI #1785 reconciled; README, Windows 1.0.0 test release notes, Owner acceptance, backup/recovery, signing and historical-doc notices refreshed.

## Current verified application checkpoint

- Repository: `Aabidshekh/Shekh-stock`.
- Work branch: `desktop-foundation` only.
- Latest verified application-code SHA: `de03ab9369067de2f4fa70c5220b932b7c230aae`.
- Latest Windows CI: #1785 / run `50756039274` — SUCCESS, 22/22 workflow steps.
- Test evidence: 408/408 application tests; signed offline licence fixture 1/1; encrypted-storage suite 29/29; dependency audit 0 known vulnerabilities.
- Schema v38 passed migration and encrypted-migration fixture checks. v38 stores the product name snapshot on each new sale line so later product-master renames do not rewrite historical invoice descriptions.
- CI Windows gates passed: installer build, previous-version upgrade, same-version reinstall, uninstall/data-preservation smoke, first-run Owner recovery, encrypted SQLite native module and Windows DPAPI safeStorage. These are CI checks, not physical PC acceptance.
- Documentation-only commits follow the tested application SHA; do not rely on a fixed documentation HEAD. Recheck the live `desktop-foundation` ref whenever continuing work. These commits do not change the tested application code. `main` remains `5cc743afb1964fdd3efe341bc2e280465e3f3816`, untouched.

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

## New Windows installer packaging fix — CI pending

- Found a concrete packaging gap: `index.html` references four `renderer/` scripts, but the explicit electron-builder allowlist omitted the directory.
- Added `renderer/**/*` to `package.json` and a regression test `tests/package-assets.test.cjs` that checks all local scripts/links referenced by packaged HTML against the file allowlist.
- Packaging fix commit `aef23cc35e1c962605a95aca002e8a3adc7eaa62` passed full Windows CI #1786 / run `50785736784` (408/408 app tests; 22/22 steps) and produced Owner-approved test artifact `17431941923`. Regression test and matcher correction commit `1e4b1493450e8f6e980ca35cd3843038cdb8daa6` is under Windows CI #1789 / run `50786160245` (IN PROGRESS). #1787/#1788 were pre-correction test failures and are not authoritative.
- The package fix itself is DONE + CI #1786; the new packaging regression test is not yet verified. Do not close the test addition until #1789 succeeds.

## Current release-documentation batch completed — 21 December 2026

- `README.md` now reflects schema v38, 85 reviewed invoke channels, the current 408/408 + 29/29 + fixture CI #1785 evidence, and current private-LAN/physical acceptance boundaries.
- `docs/RELEASE-NOTES-1.0.0.md` now documents the Windows x64 Owner test build and clearly states unsigned, physical-test and commercial-licensing limitations.
- Owner Windows acceptance, backup/recovery and Authenticode signing guidance are reconciled to CI #1785. Historical architecture/module/security/roadmap/release-status documents carry supersession notices.
- Documentation-only changes do not trigger the Windows workflow's app-code path filters. No new application-code CI result is claimed; CI #1785 remains the tested application baseline.
- Continue in this chat. Verify the live branch and CI before the next code change. Only change application code for a reproducible defect with a regression test.


## Exact continuation point — continue from here in this or the next chat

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

