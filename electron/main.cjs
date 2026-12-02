const { app, BrowserWindow } = require("electron");
const path = require("node:path");

app.setName("Shekh Stock");
app.setAppUserModelId("com.shekhstock.desktop");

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
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, "..", "index.html"));
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
