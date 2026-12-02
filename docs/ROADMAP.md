# Shekh Stock — implementation roadmap

## Guiding rules
- Preserve the approved dashboard theme, layout, and existing inventory workflows.
- Do not treat the current browser LocalStorage test records as production data.
- Keep a future import/restore path with preview, validation, and a backup before import.
- Enforce staff permissions and stock ownership in the backend, not only by hiding UI.
- Never allow two shops to silently overwrite each other's stock changes.

## Phase 1 — Windows desktop foundation
- Package the current app in an Electron Windows desktop shell.
- Keep the existing interface unchanged.
- Verify install, launch, app-data persistence, and offline launch on Windows.
- Produce a Windows installer only after an actual build and smoke test.

## Phase 2 — Data and security foundation
- Move business data behind a dedicated data-access layer.
- Design a versioned database schema and safe migration/import process.
- Add owner and staff authentication, shop assignment, permission checks, and audit history.
- Keep purchase cost and profit information owner-only.

## Phase 3 — Inventory correctness
- Centralize stock movements for purchases, sales, returns, damages, adjustments, and transfers.
- Use atomic stock updates, unique IMEI checks, and duplicate-sale protection.
- Keep completed sales read-only; corrections require an authorized owner workflow.
- Preserve batch/FIFO behavior and allow authorized manual batch selection.

## Phase 4 — Multi-shop server
- Add a central API and database for all shops and the godown.
- Add secure private connectivity for remote shops.
- Keep each shop's stock separate until a transfer is received.
- Add owner notifications, transfer tracking, and audit logs.

## Phase 5 — Android interface
- Provide a simplified mobile interface for quick sale, barcode scan, stock lookup, and transfer requests.
- Connect it to the same central API and permissions model.

## Phase 6 — Testing and release
- Test concurrent sales, IMEI uniqueness, transfer lifecycle, backups, restore, offline behavior, and access control.
- Verify Windows installation and update behavior.
- Release only after the tests pass.

## Current implementation status
- Electron shell and Windows packaging configuration are scaffolded.
- This is not yet a verified Windows installer.
- The current app still uses browser LocalStorage; the central database, authentication, and multi-shop synchronization are not implemented yet.
