"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root,"index.html"),"utf8");
const appUi = fs.readFileSync(path.join(root,"renderer","app-ui.js"),"utf8");
const authUi = fs.readFileSync(path.join(root,"renderer","auth-ui.js"),"utf8");
const preload = fs.readFileSync(path.join(root,"electron","preload.cjs"),"utf8");
const main = fs.readFileSync(path.join(root,"electron","main.cjs"),"utf8");

test("owner pairing panel exposes one-time code, assigned shop, device list and revoke action", () => {
  for (const id of [
    "devicePairingPanel","pairingShopSelect","createPairingCodeButton",
    "pairingCodeValue","copyPairingCodeButton","pairedDeviceRows",
    "refreshPairedDevicesButton"
  ]) assert.match(html,new RegExp('id="' + id + '"'));
  assert.match(appUi,/function setupPairingManager\(\)/);
  assert.match(appUi,/createDevicePairingCode\(\{token,locationId\}\)/);
  assert.match(appUi,/listPairedDevices\(token\)/);
  assert.match(appUi,/revokePairedDevice\(\{token,deviceId:device\.id\}\)/);
  assert.match(authUi,/setupPairingManager\(\)/);
});

test("pairing management stays behind owner-authenticated trusted IPC", () => {
  assert.match(preload,/createDevicePairingCode: input => ipcRenderer\.invoke\("devices:pairing:create", input\)/);
  assert.match(preload,/listPairedDevices: token => ipcRenderer\.invoke\("devices:pairing:list", token\)/);
  assert.match(preload,/revokePairedDevice: input => ipcRenderer\.invoke\("devices:pairing:revoke", input\)/);
  assert.match(main,/handleTrusted\("devices:pairing:create"/);
  assert.match(main,/handleTrusted\("devices:pairing:list"/);
  assert.match(main,/handleTrusted\("devices:pairing:revoke"/);
  assert.match(appUi,/session\?\.role!=="owner"/);
});

test("offline licence activation request is exposed only as an Owner security action", () => {
  assert.match(html,/id="exportLicenceRequestButton"/);
  assert.match(html,/id="licenceRequestMessage"/);
  assert.match(appUi,/const licenceButton=\$\("exportLicenceRequestButton"\)/);
  assert.match(appUi,/session\?\.role!=="owner"/);
  assert.match(appUi,/exportLicenceActivationRequest\(token\)/);
  assert.match(appUi,/result\?\.canceled/);
  assert.match(appUi,/typeof result\.filePath==="string"/);
  assert.doesNotMatch(appUi,/hostBinding/);
  assert.match(authUi,/setupDatabaseSecurity\(\)/);
});
