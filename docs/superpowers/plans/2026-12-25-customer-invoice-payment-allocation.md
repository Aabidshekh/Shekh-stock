# Customer Invoice Payment Allocation — Implementation Plan

**Goal:** Every customer receipt is allocated to outstanding customer-account debits in oldest-first order, scoped to the selected shop when supplied. The allocation ledger makes invoice-level outstanding balances auditable without rewriting the original sale or receipt.

**Constraints**
- Work only on `desktop-foundation`; leave `main` untouched.
- Dashboard and Sale page markup, layout, renderer and workflow remain unchanged.
- All amounts are integer paise.
- Receipt posting and its allocations must be one SQLite transaction and idempotent.
- FIFO is by entry date, creation timestamp and SQLite row insertion order for deterministic same-second entries.
- A location-specific receipt only allocates to that location. An all-location receipt allocates across the customer's locations in FIFO order.
- A return credit is first applied to its originating sale invoice; any excess remains an unapplied customer advance.
- Existing aggregate customer balances and historical entries remain unchanged.

## Task 1 — Allocation ledger and FIFO receipts
- [x] Add regression coverage for two unpaid invoices and one partial receipt.
- [x] Verify the initial regression exposed missing allocation persistence before implementation.
- [x] Add migration 040 with an allocation table, unique credit/debit pair, positive paise amount, allocation kind, creator and indexes.
- [x] In the receipt transaction, allocate the credit against oldest open debit entries, never exceeding each debit's remaining amount.
- [x] Keep excess as an unapplied advance and preserve explicit overpayment confirmation.
- [x] Verify idempotent receipt retries do not duplicate allocations.
- [x] Add tests for shop scope, FIFO ordering, partial allocation, overpayment, all-location settlement and rollback safety.

## Task 2 — Customer return credits
- [x] Allocate each sale-return credit against its originating sale debit first.
- [x] If the invoice was already paid, leave the unapplied portion as customer advance/credit.
- [x] Test partial-due, fully-paid and fully-due return scenarios.

## Task 3 — Read API and UI
- [x] Expose per-invoice original amount, allocated amount and outstanding amount in the trusted customer-account API.
- [x] Add an invoice-balance view inside Customer Accounts only; no Sale or Dashboard redesign.
- [ ] Show allocation references in the customer statement where useful.
- [x] Add UI tests and browser smoke (#439 passed).

## Completion
- [x] Run full Windows CI (run `51665392991`, CI #1878) and browser smoke (#443 / run `51663936536` for the UI build).
- [x] Update Customer Accounts design, master roadmap, audit register and session handoff with final passing CI evidence.
- [x] Review the complete change set: after tested SHA `0968b39724226aa1020172692118c00e52944e26`, only documentation files changed through the current branch head.


## Checkpoint — 25 December 2026
- Implemented migration 040, FIFO receipt allocation, location scoping, unapplied advances, idempotency guardrails, original-sale return credit allocation, trusted invoice-balance API and Customer Accounts invoice table.
- Added backend/UI regression coverage for FIFO partial payment, replay, shop scope, overpayment advance and return-credit totals. Additional explicit return scenarios and full CI are still pending.
- Current branch head at this checkpoint: `e927653f4f831231fa7c7999d32cb944394aab1f`.
- Windows CI run `51663936613` and browser smoke run `51663936536` are IN PROGRESS. Do not mark the milestone complete until both finish successfully and all failures are resolved.
- Dashboard and Sale renderer `renderer/app-ui.js` remains unchanged against the pre-allocation baseline. `main` untouched.


## Checkpoint — 25 December 2026, latest
- The backend regression suite now also covers all-location receipt allocation, explicit overpayment confirmation, atomic rollback, partial-return allocation, and fully-paid invoice return credits remaining unapplied. The Customer Accounts UI static test covers the new invoice balance table and trusted IPC bridge.
- Browser smoke #439 / run 51663936536 completed SUCCESS for the UI build. Later changes in the sequence are backend/test/documentation only; no Dashboard or Sale renderer changes.
- Windows CI repeatedly found stale schema-v39 expectations after migration 040. The remaining encrypted migration fixture was updated to expect v40 in commit 0968b39724226aa1020172692118c00e52944e26. Run 51665392991 is currently validating that correction.
- Documentation checkpoints updated in Customer Accounts design, master roadmap, audit register and session handoff. Do not mark this milestone complete or issue an installer until full Windows CI succeeds.
- Dashboard and Sale remain locked and unchanged. main untouched.


## Final verification — 25 December 2026
- Windows CI #1878 / run `51665392991` on `0968b39724226aa1020172692118c00e52944e26`: SUCCESS, all 22 workflow steps passed; automated app tests 431/431, signed offline licence fixture 1/1, encrypted-storage tests 29/29, 0 known dependency vulnerabilities. Windows installer build, upgrade, reinstall, uninstall, Owner recovery, native SQLite and Windows DPAPI checks passed. Installer artifact was uploaded by CI but is intentionally not being distributed in this incremental milestone.
- Browser smoke #443 / run `51663936536` on UI commit `e927653f4f831231fa7c7999d32cb944394aab1f`: SUCCESS. Subsequent application change before Windows CI was limited to backend FIFO ordering / validation; UI static coverage passed in the 431-test Windows suite.
- Current branch head is documentation-only beyond the Windows-tested SHA. `main` remains unchanged at `5cc743afb1964fdd3efe341bc2e280465e3f3816`.
- Dashboard and Sale renderer `renderer/app-ui.js` is unchanged versus the pre-allocation baseline. Physical W01–W12 acceptance remains Owner-deferred and is not claimed by CI.
- Allocation references inside the printed statement remain a non-blocking follow-up; invoice balances and the existing ledger/receipt references are visible in Customer Accounts.
