const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { openDatabase } = require("./database/database.cjs");

app.setName("Shekh Stock");
app.setAppUserModelId("com.shekhstock.desktop");

let database;

function registerDatabaseHandlers() {
  ipcMain.handle("database:status", () => ({
    ready: Boolean(database),
    schemaVersion: database?.schemaVersion ?? null
  }));

  ipcMain.handle("database:backup", async () => {
    if (!database) throw new Error("Database is not ready.");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const suggestedName = `Shekh-Stock-Backup-${stamp}.sqlite`;
    const result = await dialog.showSaveDialog({
      title: "Back up Shekh Stock database",
      defaultPath: path.join(app.getPath("documents"), suggestedName),
      buttonLabel: "Save Backup",
      filters: [{ name: "SQLite database", extensions: ["sqlite"] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    await database.backup(result.filePath);
    return { canceled: false, filePath: result.filePath };
  });
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    title: "Shekh Stock",
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#0b1220",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, "..", "index.html"));
}

app.whenReady().then(() => {
  try {
    database = openDatabase(app.getPath("userData"));
    registerDatabaseHandlers();
    createWindow();
  } catch (error) {
    dialog.showErrorBox(
      "Shekh Stock could not start",
      "The local database could not be opened. Your existing app data has not been intentionally deleted.\n\n" + error.message
    );
    app.quit();
    return;
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  if (database) {
    try { database.close(); } catch {}
    database = null;
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
