> **Superseded checklist notice — 21 December 2026:** This older duplicate checklist is retained for historical context. Use `docs/OWNER-WINDOWS-ACCEPTANCE.md` as the single authoritative W01–W12 checklist; its automated baseline is Windows CI #1789 / run `50786160245`, schema v38 (410/410 application tests; renderer packaging fix included). All physical checks remain pending until actually performed on the target hardware.

# Shekh Stock — Real Windows PC / Shop Acceptance Checklist

**Purpose:** Verify the installed Windows application in a controlled shop-like setup before release. Automated CI passing is not a substitute for these physical acceptance checks.

**Status rule:** Mark each item PASS only after it has been performed on the actual target PC(s), with evidence (date, app version, tester, screenshots/log references where safe). Otherwise mark NOT TESTED or FAIL. Never use live customer records for destructive tests.

## Test setup and safety

- Use a test database and clearly named test products/customers/suppliers.
- Record Windows version, PC name, app version/build, database location, and test date.
- Use two Windows PCs for LAN tests if the deployment plan requires more than one PC.
- Confirm a verified backup exists before restore, upgrade, or uninstall tests.
- Never share passwords, recovery codes, customer phone numbers, or full IMEIs in evidence.

## W01–W12 acceptance checks

| ID | Test | PASS criteria | Evidence / result |
|---|---|---|---|
| W01 | Clean Windows installation and first launch | Installer completes; app launches; first-run Owner setup/recovery path works; no browser dependency is required for normal use. | NOT TESTED |
| W02 | Owner login, staff login and permissions | Owner can administer; staff can access only assigned shop; staff cannot access Owner-only cost, purchase, adjustment, or other-shop data. | NOT TESTED |
| W03 | Shop and godown separation | Create/test multiple locations; each staff login sees only its assigned location; Owner location filter shows correct separate totals. | NOT TESTED |
| W04 | Purchase, supplier and batch costing | Purchase adds the exact quantities and batch costs; supplier ledger totals/counts remain correct after supplier rename; purchase history is readable. | NOT TESTED |
| W05 | Mobile IMEI lifecycle | Receive a test phone with unique IMEI; sell it; verify it is no longer in stock; return it against the original sale; confirm good/damaged states are distinct. | NOT TESTED |
| W06 | Accessories barcode and sale flow | Scan a test batch barcode; correct product/batch is selected and added to invoice as designed; quantity and price are correct; test direct printer flow if printer is connected. | NOT TESTED |
| W07 | FIFO and manual batch selection | With two batches at different costs/prices, FIFO removes the correct eligible layer; manual batch selection removes only the chosen batch; totals and remaining quantities reconcile. | NOT TESTED |
| W08 | Shop ↔ godown transfer | Request/approve/dispatch/receive a test transfer; test partial receipt; verify source, destination, dates, quantities, IMEIs, batch cost and selling-price layers. | NOT TESTED |
| W09 | Customer return, damage and replacement | Test good and damaged customer returns; damage loss appears separately from gross profit; company replacement adds only received quantity and is traceable to damage record. | NOT TESTED |
| W10 | Dashboard, sales history and profit reports | Reconcile day/week/month/year filters to underlying test invoices; check Asia/Kolkata business date; verify COGS, return credits, unverified-cost warning and separate damage loss. | NOT TESTED |
| W11 | Backup, restore and PC recovery | Create backup; copy it to the designated second drive; restore into a safe test location; verify login, products, stock, invoices and reports; simulate a replacement-PC recovery procedure. | NOT TESTED |
| W12 | Offline, LAN, upgrade and uninstall safety | Confirm offline operation for the intended workflow; test LAN access if configured; upgrade/reinstall preserves data; uninstall does not silently delete the business database; confirm backup after upgrade. | NOT TESTED |

## Release sign-off

- [ ] All 12 checks are PASS on the intended Windows hardware.
- [ ] No unresolved data-loss, permission, stock-integrity, invoice, or backup defect remains.
- [ ] Owner has verified backup destination and recovery instructions.
- [ ] Any failed test has a linked issue, owner, and retest result.
- [ ] Installer version and SHA-256 checksum are recorded for the release candidate.

**Important:** Until W01–W12 are physically performed and signed off, the project is automated-CI verified but not yet shop-acceptance verified.
