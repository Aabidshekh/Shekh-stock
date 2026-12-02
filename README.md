# Shekh Stock

Shekh Stock is being prepared as an offline-first Windows desktop inventory app, with a later central-server and Android phase.

## Current status

- Existing inventory interface is retained in `index.html`.
- Electron desktop shell is scaffolded in `electron/main.cjs`.
- Windows NSIS installer configuration is in `package.json`.
- GitHub Actions can build a Windows installer from the `desktop-foundation` branch.
- The current application data layer still uses browser LocalStorage. Database migration is a later phase and is not yet implemented.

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

## Important data note

The current build still stores data in the Electron app's local browser profile. Download a Shekh Stock JSON backup before clearing application data or uninstalling. A future database phase will add managed backups, schema versioning, and validated import/restore.
