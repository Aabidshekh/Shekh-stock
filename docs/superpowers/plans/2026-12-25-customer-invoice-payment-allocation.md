# Customer Invoice Payment Allocation — Implementation Plan

**Goal:** Every customer receipt is allocated to outstanding customer-account debits in oldest-first order, scoped to the selected shop when supplied. The allocation ledger makes invoice-level outstanding balances auditable without rewriting the original sale or receipt.

**Constraints**
- Work only on `desktop-foundation`; leave `main` untouched.
- Dashboard and Sale page markup, layout, renderer and workflow remain unchanged.
- All amounts are integer paise.
- Receipt posting and its allocations must be one SQLite transaction and idempotent.
- FIFO is by entry date, created timestamp and stable ID.
- A location-specific receipt only allocates to that location. An all-location receipt allocates across the customer's locations in FIFO order.
- A return credit is first applied to its originating sale invoice; any excess remains an unapplied customer advance.
- Existing aggregate customer balances and historical entries remain unchanged.

## Task 1 — Allocation ledger and FIFO receipts
- [ ] Add failing regression coverage for two unpaid invoices and one partial receipt.
- [ ] Verify the test fails because invoice allocation persistence is missing.
- [x] Add migration 040 with an allocation table, unique credit/debit pair, positive paise amount, allocation kind, creator and indexes.
- [x] In the receipt transaction, allocate the credit against oldest open debit entries, never exceeding each debit's remaining amount.
- [x] Keep excess as an unapplied advance and preserve explicit overpayment confirmation.
- [ ] Verify idempotent receipt retries do not duplicate allocations.
- [ ] Add tests for shop scope, FIFO ordering, partial allocation, overpayment and rollback safety.

## Task 2 — Customer return credits
- [x] Allocate each sale-return credit against its originating sale debit first.
- [ ] If the invoice was already paid, leave the unapplied portion as customer advance/credit.
- [ ] Test full-due, partially-paid and fully-paid return scenarios.

## Task 3 — Read API and UI
- [x] Expose per-invoice original amount, allocated amount and outstanding amount in the trusted customer-account API.
- [x] Add an invoice-balance view inside Customer Accounts only; no Sale or Dashboard redesign.
- [ ] Show allocation references in the customer statement where useful.
- [ ] Add UI tests and browser smoke.

## Completion
- [ ] Run full Windows CI and browser smoke on the latest commit.
- [ ] Update Customer Accounts design, master roadmap, audit register and session handoff with exact CI evidence.
- [ ] Review the complete change set before marking complete.


## Checkpoint — 25 December 2026
- Implemented migration 040, FIFO receipt allocation, location scoping, unapplied advances, idempotency guardrails, original-sale return credit allocation, trusted invoice-balance API and Customer Accounts invoice table.
- Added backend/UI regression coverage for FIFO partial payment, replay, shop scope, overpayment advance and return-credit totals. Additional explicit return scenarios and full CI are still pending.
- Current branch head at this checkpoint: `e927653f4f831231fa7c7999d32cb944394aab1f`.
- Windows CI run `51663936613` and browser smoke run `51663936536` are IN PROGRESS. Do not mark the milestone complete until both finish successfully and all failures are resolved.
- Dashboard and Sale renderer `renderer/app-ui.js` remains unchanged against the pre-allocation baseline. `main` untouched.
