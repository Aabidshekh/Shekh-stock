# Shekh Stock

Shekh Stock is being prepared as an offline-first Windows desktop inventory app, with a later central-server and Android phase.

## Current desktop foundation

- Existing inventory interface and approved dashboard theme are retained.
- Electron desktop shell with context isolation, sandboxing, navigation restrictions, and a restrictive content security policy.
- SQLite database stored in the current Windows user's application-data directory.
- Existing app-state key is persisted through a SQLite-backed LocalStorage-compatible bridge.
- First-run owner account setup and owner-only sign-in gate. Passwords are hashed with scrypt; sessions are held in memory and expire.
- Manual SQLite backup and legacy JSON backup import preview, validation, duplicate-IMEI checks, and automatic database backup before import.
- Owner-controlled shop/godown and product master-data APIs; transactional purchase and sale services; FIFO batch costing preserved through accessory transfers; mandatory IMEI capture for mobile purchases/sales; IMEI-verified customer returns; separately tracked damage write-offs; inventory overview and read-only sales-history APIs.
- Database schema version 5 with return/damage audit tables, unique IMEIs, and immutable audit/completed-sale history.
- Automated Node tests and a Windows installer workflow are configured.

## Important limitations — not production-ready yet

- Existing business screens still operate through one app-state JSON record. The new normalized purchase, sale, return, damage, stock overview and sales-history APIs are exposed to the desktop renderer, but the current screens are not yet migrated to use them.
- Staff sign-in is intentionally blocked until shop-specific permissions are enforced in every screen and operation.
- The normalized transactional services are not yet the active data path for the existing screens; Mobile-phone transfers are intentionally blocked until an IMEI-level transfer workflow is implemented. do not treat the current UI as using these new workflows until that integration is completed.
- Central server, remote shop connectivity, and Android interface are not implemented.
- No successful Windows build or runtime smoke-test result has yet been confirmed. Do not use this unfinished build for live business records.

## Build on Windows

1. Install Node.js 22 LTS.
2. Download or clone the `desktop-foundation` branch.
3. Open a terminal in the project folder.
4. Run:

```powershell
npm install
npm start
```

To create the installer:

```powershell
npm run dist:win
```

The installer is written to the `release` folder.

On first launch, create the owner account. Use a strong password of at least 12 characters.

## Automated build

The GitHub Actions workflow runs automated tests and then builds the Windows x64 NSIS installer when relevant files change on `desktop-foundation`. The installer is uploaded as the **Shekh-Stock-Windows-Installer** workflow artifact when the build succeeds.

## Data safety

The desktop app stores its SQLite database in Electron's per-user application-data directory, separate from the installation folder. Importing a legacy JSON backup creates an automatic database backup first. Keep additional backups outside the PC as protection against hardware loss.
