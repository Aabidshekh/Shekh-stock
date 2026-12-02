# Shekh Stock

Shekh Stock is being prepared as an offline-first Windows desktop inventory app, with a later central-server and Android phase.

## Current status

- Existing inventory interface is retained in `index.html`.
- Electron desktop shell is in `electron/main.cjs`.
- Windows NSIS installer configuration is in `package.json`.
- GitHub Actions workflow builds a Windows installer from `desktop-foundation`.
- SQLite database bootstrap, schema version 1, and database backup dialog/API are scaffolded.
- The existing inventory UI's LocalStorage-compatible API is redirected to SQLite in the Electron desktop build, so its current app-state key is persisted in the local database. This does not yet convert every record into normalized product/sale tables.
- The first-run owner setup and owner-only sign-in gate are connected. Staff sign-in is intentionally blocked until shop-wise permissions are connected to every screen and operation.\n- Authentication and inventory service modules exist, but sale/purchase workflows are not yet fully migrated to normalized tables.\n- Multi-shop synchronization and Android interface are not implemented yet.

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

## Build using GitHub Actions

Open the repository's Actions tab, select **Build Shekh Stock for Windows**, and run the workflow on `desktop-foundation`. Download the generated **Shekh-Stock-Windows-Installer** artifact when the workflow succeeds.

## Data safety

The desktop shell creates its SQLite database in Electron's per-user application data directory. However, the existing screens still read and write LocalStorage, so the SQLite database currently holds only the new schema foundation. Do not use this unfinished build for live business records. Download a Shekh Stock JSON backup before clearing app data or uninstalling.
