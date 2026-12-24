# Shekh Stock — Customer Accounts Design Specification

Status: Owner-approved requirements; implementation pending source audit and engineering.
Date: 25 December 2026
Branch: desktop-foundation

## Product direction
Build a dedicated Customer Accounts / Receivables module. It is not part of Supplier Accounts and must never net customer receivables against supplier payables. Visual references: Zoho Books for clean reporting hierarchy; Vyapar for retail workflow; Khatabook for simple udhaar entry; TallyPrime and Marg ERP for accurate party ledgers/outstanding reports; myBillBook for ease of use. Use Shekh Stock's approved premium purple/white operational workspace design. Preserve the approved Dashboard and Sale layouts.

## User workflows
1. Sale-linked credit: At sale time, select an existing customer or create/select a customer identity. Record total, amount received, and balance due. Save the sale and corresponding ledger entries atomically. Partial payment must be supported. Do not count GST or totals twice.
2. Direct udhaar: From Customer Accounts, select a customer and record a debit/credit receivable amount, date, due date, note/reason and optional reference. This creates no sale, invoice, stock movement or sales total.
3. Receive payment: From the customer profile/list, record any amount received, payment date/mode/reference/note. This creates no sale or stock movement. Allow partial receipts and advance balances; prevent accidental over-allocation and show unapplied advance explicitly.
4. Opening balance: Controlled opening receivable/advance entry with date, note and audit event; never silently overwrite an existing ledger.
5. Statement: Customer-wise chronological ledger with opening balance, sale invoices, direct udhaar, receipts, returns/credits and adjustments, running balance, source reference and printable/exportable statement.
6. Reports: Total receivable, overdue, due soon, customer-wise outstanding, shop-wise balances, date filters and search. Dashboard additions only if separately approved; do not alter current Dashboard design.

## Accounting and data safety
- Use integer minor units (paise), never floating-point rupees for persisted balances.
- Define debit/credit direction and running-balance rules explicitly. Receivable increases on credit sale/direct udhaar; decreases on receipt/approved credit/return. Advances are displayed separately or as clearly labelled customer credit, not hidden as negative due.
- Sale completion and sale-linked ledger entries must be one database transaction and share an idempotency key/fingerprint so retries cannot double-charge or double-receive.
- Direct udhaar/payment writes must be audited and idempotent. They must not create a sales invoice, affect inventory, alter profit/sales reports, or be mixed with supplier payments.
- Each transaction carries customer_id, shop/location scope where applicable, transaction type, amount_minor, date/time, due date, payment mode/reference, note, source_type/source_id, created_by and audit metadata. Exact schema is subject to the pre-implementation schema audit.
- Customer identity migration must preserve old customer_name/customer_phone snapshots on historical invoices. Do not merge customers automatically on name alone; phone duplicates/normalization need a reviewed matching strategy and owner-confirmed merge process.
- Sale returns/credit notes must reduce receivable only once and link to the originating invoice/return. Refunds and cash paid back to customers must be modelled distinctly from payment receipts.
- Customer and supplier ledgers, totals, permissions, reports and UI navigation stay separate.

## UI structure
- Customer Accounts overview: KPI cards for total receivable, overdue and due soon; searchable customer list with due/advance status; filters for shop, date and outstanding status.
- Customer profile: contact details, balance summary, Add Udhaar and Receive Payment actions, chronological ledger, source/invoice links, statement print/export.
- Forms: concise grouped fields, clear amount/date/mode/reference/note, confirmation of resulting balance, success/error/empty/loading states and responsive layout.
- No fake sales. Direct ledger actions remain available outside Sale page. Sale page only creates sale-linked receivable entries when amount received is less than bill total.

## Permissions and testing gates
- Enforce permissions in main-process services, not just renderer. Owner-only financial controls remain default until the role matrix is explicitly reviewed. Staff visibility must remain shop-scoped and must not expose other shops' balances.
- Tests: full payment, partial payment, unpaid sale, direct udhaar without stock/sales changes, direct receipt without sale, partial receipts, advance, opening balance, return/credit, duplicate retries, invalid/overpayment handling, customer identity, shop scope, staff/owner authorization, audit trail, backup/restore and legacy migration.
- Add UI/browser E2E tests for sale-linked dues, direct udhaar and payment receipt. Run the full Windows CI and inspect page screenshots before acceptance.

## Verified existing baseline / gap
- Migration 014 creates a customers directory with name, phone, address, note and active status.
- Current normalized sales store customer name/phone snapshots and payment method/reference. The reviewed sale creation contract has no amount-received field and no normalized customer_id link.
- No dedicated customer ledger IPC methods or normalized Customer Accounts page were found in the reviewed source. This is a planned module, not a completed feature.
