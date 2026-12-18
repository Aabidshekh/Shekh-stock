const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const main=fs.readFileSync(path.join(__dirname,"../electron/main.cjs"),"utf8");

test("shop client mode is resolved before any local database migration or creation",()=>{
 const clientLoad=main.indexOf("const savedShopClient=await shopClientBootstrap.load()");
 const hostDatabasePrep=main.indexOf("const preparedDatabase = await prepareEncryptedDatabase");
 assert.ok(clientLoad>=0&&hostDatabasePrep>clientLoad);
 const clientBranch=main.slice(clientLoad,hostDatabasePrep);
 assert.match(clientBranch,/shopClientMode=true/);
 assert.match(clientBranch,/createWindow\("client-setup\.html"\)/);
 assert.match(clientBranch,/createWindow\(\)/);
});

test("shop client IPC has no local database fallback and allows only the LAN command allowlist",()=>{
 assert.match(main,/if\(!LAN_CLIENT_COMMANDS\.has\(channel\)\)throw new Error/);
 assert.match(main,/shopClientBootstrap\.createRequest\(channel,input\)/);
 assert.match(main,/lanClient\.dispatch\(request\)/);
 assert.match(main,/shopClientBootstrap\.completeRequest\(request\.requestId\)/);
 assert.match(main,/if\(channel==="app:status"\)return \{databaseReady:true,schemaVersion:SCHEMA_VERSION,ownerSetupRequired:false,shopClientMode:true\}/);
});

test("shop client pairing stores a protected credential before switching to the remote renderer",()=>{
 const pairStart=main.indexOf('ipcMain.handle("network:client:pair"');
 const pairEnd=main.indexOf("clientPairingHandlerRegistered=true",pairStart);
 const pairHandler=main.slice(pairStart,pairEnd);
 assert.match(pairHandler,/shopClientBootstrap\.pair\(input\)/);
 assert.match(pairHandler,/shopClientBootstrap\.load\(\)/);
 assert.match(pairHandler,/registerHandlers\(\)/);
 assert.match(pairHandler,/loadFile\(path\.join\(__dirname,"\.\.","index\.html"\)\)/);
 assert.match(pairHandler,/event\.senderFrame!==event\.sender\.mainFrame/);
});
