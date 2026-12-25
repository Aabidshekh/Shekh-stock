# Shekh Stock — Customer Accounts Design Specification

Status: Backend, Customer Accounts workspace, Credit / Due sale linkage and statement print/CSV committed; Windows CI #1838 passed all gates.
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


## Implementation checkpoint — 25 December 2026
- Backend commit `8504e7967a6766c7f20dbd4001e3931bdac48c05` adds migration 039 (schema v39), a separate customer-account ledger, owner-only customer account service methods, trusted IPC/preload methods and four regression tests.
- Supported now in backend: customer create/update/list, shop-filtered balance summary, chronological ledger with running balance, direct udhaar, receipts, opening due/advance, idempotency, audit events and explicit advance confirmation for receipts above outstanding.
- Direct udhaar and receipts are independent of sales and inventory. Supplier accounts remain separate. Existing customer/invoice snapshots are preserved.
- CI #1815 passed for the prior test-only fix; CI #1816 for this backend commit is still IN PROGRESS. Do not mark the new tests or migration verified until it passes.
- Still pending: Customer Accounts page/navigation, premium UI, browser E2E/screenshots, sale-linked unpaid balance and partial received amount integration, invoice allocations, return/refund linkage, due/overdue allocation reporting and legacy customer reconciliation. Dashboard and Sale pages remain locked and unchanged.


## UI and Credit / Due integration checkpoint — 25 December 2026
- Customer Accounts page is implemented in `renderer/customer-accounts-ui.js` and added to the sidebar. It includes the customer directory, receivable/advance cards, direct Udhaar, receipts, opening balance and running statement.
- Browser smoke #431 / run `51658878828` and #432 / run `51658985926` passed. Screenshots were reviewed. Demo preview explicitly says customer financial records require the installed Windows app and hides financial entry forms when the desktop API is unavailable.
- Credit / Due sales now require a customer name and valid mobile number, link/create the customer, set sales.customer_id and add a single invoice-referenced debit in the same database transaction. Sale page layout and renderer remain unchanged. Partial receipts can reduce the customer balance from Customer Accounts; individual invoice allocation is not yet implemented.
- Windows CI #1815 passed; #1821 and #1822 are running for schema v39/customer UI and sale-linkage changes. Do not mark latest code CI-verified until both complete successfully.
- Pending: invoice allocation, return/refund credits, aging reports, customer edit/archive, statement export/print, legacy customer reconciliation and installed-Windows acceptance.


## Customer Accounts milestone — 25 December 2026 (latest)
- Windows CI #1823 / run `51659669686` completed SUCCESS after the schema v39 fixture correction: **420/420 application tests**, **1/1 licence fixture**, **29/29 encrypted-storage checks**, plus Windows installer build, upgrade/reinstall/uninstall, Owner recovery, Electron native SQLite and DPAPI gates.
- Customer Accounts now includes a dedicated v39 customer receivables ledger; owner-only master/list/summary/statement/udhaar/receipt/opening-balance APIs; shop-scoped balances; and the premium Customer Accounts workspace. New Credit / Due sales require customer name/mobile, link/create the customer and create one invoice-referenced receivable atomically. Later partial receipts can be recorded from Customer Accounts.
- Customer statement Print and CSV Export controls are integrated. CSV export includes UTF-8 BOM, quoted values, formula-injection protection (including leading whitespace), and safe paise formatting. Statement cache is cleared before refresh so stale data cannot be printed/exported.
- Browser smoke #439 / run `51660791471` passed for the latest statement/export build; screenshots were reviewed. Dashboard and Sale sections were compared with the approved pre-Customer-Accounts version and are byte-for-byte identical in their section markup. No Dashboard/Sale layout changes.
- Windows CI #1838 / run `51660791455` completed SUCCESS: 424/424 application tests, 1/1 licence fixture, 29/29 encrypted-storage tests, zero known dependency vulnerabilities and all Windows installer/recovery/native SQLite/DPAPI gates. Browser smoke #439 passed.
- Remaining Customer Accounts work: invoice-level payment allocation, return/refund credit integration, due/overdue aging, customer edit/archive UI and installed-Windows owner acceptance. Current owner-only access is deliberate until staff financial permissions are reviewed.
- Physical PC acceptance W01–W12 remains deferred; CI does not replace actual shop hardware/LAN/scanner/printer/backup tests. `main` remains untouched; active work is `desktop-foundation`.


## Invoice allocation implementation checkpoint — 25 December 2026
- Schema v40 adds customer_account_allocations to persist credit-to-debit settlement links in integer paise.
- Receipt allocations are FIFO by entry date, creation timestamp and stable row insertion order. A shop-specific receipt is restricted to that location; an all-location receipt can settle across the customer's locations.
- Allocations are written in the same transaction as the receipt. Idempotent receipt replay does not create a second credit or allocation set. Confirmed excess remains unapplied advance.
- Sale-return credits are linked to the originating sale debit first; any amount above that invoice's outstanding amount remains an unapplied customer credit.
- Trusted owner-only invoice balance API and Customer Accounts table display invoice date, invoice number, location, original amount, allocated amount and outstanding amount.
- Regression coverage includes FIFO partial allocation, receipt replay, shop scope, all-location allocation, confirmed overpayment advance, transactional rollback and return-credit aggregate preservation.
- Browser smoke #439 / run 51663936536 passed on the application commit before subsequent test-only fixes. Windows CI is being rerun after correcting schema-v40 expectations in the encrypted migration fixture. Do not mark v40 release gates green until the latest Windows run succeeds.
- Dashboard and Sale renderer remain unchanged; main remains untouched.


## Verified invoice allocation milestone — 25 December 2026
- Schema v40 persists customer credit-to-debit allocations in integer paise.
- FIFO receipt allocations settle the oldest open debit first. Shop receipts remain within the selected location; all-location receipts can settle across locations. Excess stays as an unapplied advance after confirmation.
- Allocations are atomic with receipt posting and protected by idempotent replay. Sale-return credits are allocated to the originating invoice first; excess remains unapplied customer credit.
- The owner-only Customer Accounts invoice table shows date, invoice number, location, original amount, allocated amount and outstanding amount. Sale and Dashboard pages were not changed.
- Verified by Windows CI #1878 / run `51665392991`: 431/431 app tests, 1/1 signed licence fixture, 29/29 encrypted-storage tests, zero known dependency vulnerabilities, and all Windows installer/recovery/native SQLite/DPAPI gates passed. Browser smoke #443 / run `51663936536` passed for the UI build. Physical W01–W12 acceptance remains separate and pending.
