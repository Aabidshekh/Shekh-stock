# Shekh Stock — implementation roadmap

## Guiding rules
- Preserve the approved dashboard theme, layout, and existing inventory workflows.
- Current browser LocalStorage records are test data, not production data.
- Keep validated import/restore with preview and backup before import.
- Enforce permissions and stock ownership in the backend, not only by hiding UI.
- Never allow two shops to silently overwrite each other's stock changes.

## Phase 1 — Windows desktop foundation
- [x] Electron desktop shell.
- [x] Windows NSIS installer configuration and GitHub Actions build workflow.
- [x] Per-user app data directory and initial SQLite database bootstrap.
- [x] Versioned schema migration table and initial inventory schema.
- [x] Safe database backup dialog/API.
- [ ] Run a real Windows build and smoke test (not yet verified).

## Phase 2 — Data and security foundation
- [x] Route the existing LocalStorage-compatible app state API to SQLite for desktop persistence.\n- [ ] Migrate legacy app state into normalized product/sale/stock tables and connect all business workflows to transactional inventory services.
- [ ] Build validated LocalStorage JSON import with preview and backup-before-import.
- [x] Add secure password hashing, first-owner setup, owner sign-in, session expiry, and owner-only access gate.\n- [x] Add service-level staff/shop checks for stock transfer requests and dispatch; staff sign-in remains disabled until the UI is permission-aware.\n- [ ] Complete shop staff administration and enforce permissions in every existing screen and operation.
- [ ] Keep purchase cost and profit information owner-only.

## Phase 3 — Inventory correctness
- [ ] Centralize stock movements for purchases, sales, returns, damages, adjustments, and transfers.
- [ ] Use atomic stock updates, unique IMEI checks, and duplicate-sale protection.
- [ ] Keep completed sales read-only; corrections require an authorized owner workflow.
- [ ] Preserve batch/FIFO behavior and allow authorized manual batch selection.

## Phase 4 — Multi-shop server
- [ ] Add a central API and database for all shops and the godown.
- [ ] Add secure private connectivity for remote shops.
- [ ] Keep each shop's stock separate until a transfer is received.
- [ ] Add owner notifications, transfer tracking, and audit logs.

## Phase 5 — Android interface
- [ ] Provide a simplified mobile interface for quick sale, barcode scan, stock lookup, and transfer requests.
- [ ] Connect it to the same central API and permissions model.

## Phase 6 — Testing and release
- [ ] Test concurrent sales, IMEI uniqueness, transfer lifecycle, backups, restore, offline behavior, and access control.
- [ ] Verify Windows installation and update behavior.
- [ ] Release only after the tests pass.

## Current implementation status
The desktop shell and initial SQLite foundation are present on `desktop-foundation`. The SQLite schema is not yet connected to the existing inventory screens; the UI continues to use LocalStorage. The installer workflow has been added but no successful Windows build or runtime test has yet been confirmed.
