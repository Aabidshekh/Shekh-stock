# Customer return credit integration plan

## Goal
Link new customer return transactions to the existing Customer Accounts ledger so invoice receivables are reduced by the exact amount of the returned invoice lines.

## Accounting behavior
- A return for a sale with `sales.customer_id` creates one `sale_return` credit entry in the same SQLite transaction as the stock return.
- Credit is a customer credit note/store credit, not proof that cash was refunded. If the original invoice has already been paid, the credit appears as a customer advance.
- No automatic cash refund, payment outflow, supplier-ledger change or sales-page redesign.
- Sales without a linked customer keep the existing return behavior; never match a customer from name/phone snapshots automatically.
- Amount is based on each sold line's saved `line_total_minor` (discounted, tax-inclusive invoice line total). Partial quantities use cumulative integer rounding so the sum of all partial credits equals the original line total exactly.
- Both good and damaged returned goods create the same invoice credit; their inventory/damage treatment remains unchanged.
- The existing return idempotency key also protects the associated ledger credit, which is inserted atomically with the return.

## Tasks
1. Add regression tests for partial returns, cumulative paise rounding, invoice balance reduction, idempotent replay and stock preservation.
2. Run tests first and confirm the new test fails because return ledger integration is absent.
3. Implement the credit posting in `createReturnTx` using a safe integer/BigInt proportional rounding helper.
4. Verify the full Windows test suite, encrypted DB/installer pipeline and browser smoke.
5. Update the Customer Accounts design, master roadmap, audit register and session handoff with exact CI results and remaining limitations.

## Constraints
- Work only on `desktop-foundation`; do not touch `main`.
- Dashboard and Sale page HTML, renderer and workflow remain unchanged.
- Do not alter the existing good/damaged return inventory behavior.
