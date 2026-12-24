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
- [ ] Add migration 040 with an allocation table, unique credit/debit pair, positive paise amount, allocation kind, creator and indexes.
- [ ] In the receipt transaction, allocate the credit against oldest open debit entries, never exceeding each debit's remaining amount.
- [ ] Keep excess as an unapplied advance and preserve explicit overpayment confirmation.
- [ ] Verify idempotent receipt retries do not duplicate allocations.
- [ ] Add tests for shop scope, FIFO ordering, partial allocation, overpayment and rollback safety.

## Task 2 — Customer return credits
- [ ] Allocate each sale-return credit against its originating sale debit first.
- [ ] If the invoice was already paid, leave the unapplied portion as customer advance/credit.
- [ ] Test full-due, partially-paid and fully-paid return scenarios.

## Task 3 — Read API and UI
- [ ] Expose per-invoice original amount, allocated amount and outstanding amount in the trusted customer-account API.
- [ ] Add an invoice-balance view inside Customer Accounts only; no Sale or Dashboard redesign.
- [ ] Show allocation references in the customer statement where useful.
- [ ] Add UI tests and browser smoke.

## Completion
- [ ] Run full Windows CI and browser smoke on the latest commit.
- [ ] Update Customer Accounts design, master roadmap, audit register and session handoff with exact CI evidence.
- [ ] Review the complete change set before marking complete.
