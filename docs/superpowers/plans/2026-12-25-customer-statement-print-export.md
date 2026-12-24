# Customer Statement Print and CSV Export Implementation Plan

> **For agentic workers:** Execute inline with Superpowers TDD. Preserve the approved Dashboard and Sale layouts.

**Goal:** Let the Owner print or export the currently selected customer's filtered ledger statement without changing any financial records.

**Architecture:** Keep statement data sourced from the existing trusted Customer Accounts ledger API. Add a small pure renderer-side CSV formatter, native browser/Electron print flow scoped to the statement, and controls inside the Customer Accounts workspace only. No new database schema or ledger mutation is required.

**Tech Stack:** Electron renderer JavaScript, HTML/CSS, Node test runner, GitHub Actions.

**Spec:** `docs/CUSTOMER-ACCOUNTS-DESIGN.md`

## Global Constraints
- Work only on `desktop-foundation`; leave `main` untouched.
- Dashboard and Sale page layout, design and workflow remain unchanged.
- Customer and supplier ledgers remain separate.
- Financial values are integer paise internally; CSV displays rupees to two decimals.
- Export and print are read-only; no ledger or stock changes.
- Keep owner-only Customer Accounts access and the existing demo-preview restriction.
- No customer data is sent to external services.

## Review Focus
- CSV cells containing commas, quotes, newlines and formula-like prefixes must remain safe and valid.
- Advances/negative running balances must be represented correctly.
- Export must use the currently selected customer and location filter, not stale data.
- Empty statements must still produce a valid export/print result.
- Print must hide unrelated app pages and controls.

---

### Task 1: Pure customer statement CSV formatter

**Files:**
- Create: `renderer/customer-statement-export.js`
- Test: `tests/customer-statement-export.test.cjs`
- Modify: `tests/test-impact-map.test.cjs` or `scripts/test-impact-map.json` as required by the existing test-selection map.

**Interfaces:**
- Produces `window.shekhCustomerStatementExport.buildCsv(statement)`.
- Input: `{ customer: { name, phone }, entries: [{ entry_date, entry_type, note, reference, location_name, direction, amount_minor, running_balance_minor }] }`.
- Output: UTF-8 CSV string with customer identity, statement rows, debit, credit and running balance in INR.

- [x] Write tests for valid CSV, escaping, formula-injection-safe text and negative advance balances.
- [x] Run the focused test and confirm it fails because the formatter does not exist.
- [x] Implement the smallest pure formatter.
- [x] Run the focused test and confirm it passes.

### Task 2: Customer Accounts print/export controls

**Files:**
- Modify: `index.html`
- Modify: `renderer/customer-accounts-ui.js`
- Modify: `tests/customer-accounts-ui.test.cjs`
- Modify: `tests/csp-hardening.test.cjs`

**Interfaces:**
- Add Print Statement and Export CSV actions beside the Customer Accounts ledger.
- Cache only the latest successfully loaded ledger response and use its selected customer/location scope.
- Print only the Customer Accounts statement area; keep all other application sections hidden in print media.
- Export the CSV through the pure formatter and a local download.

- [x] Add UI regression tests for controls, current-ledger scoping and print isolation.
- [x] Run focused tests and confirm the new assertions fail.
- [x] Implement controls, statement heading, print-only layout and local CSV download.
- [x] Run focused tests and the full application test suite.
- [x] Run browser smoke and inspect the Customer Accounts page; confirm Dashboard and Sale source/layout are unchanged.

### Review result
- Read-only review of `01d634f`..`3d9b485` found no critical or important issues in the scoped statement print/CSV change. Export is read-only, owner-only, local and formula-safe; stale ledger state is invalidated before refresh. No schema changes were required.
- Headless browser smoke verifies the page loads; the native print dialog and physical printer remain part of the deferred installed-Windows acceptance.

### Completion
- [x] Update Customer Accounts design, roadmap, audit register and session handoff with exact commit and CI evidence.
- [x] Request a code review of the complete branch changes before calling the milestone complete.
