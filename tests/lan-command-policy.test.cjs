const test = require("node:test");
const assert = require("node:assert/strict");
const {
  LAN_CLIENT_COMMANDS,
  PROTOCOL_VERSION,
  validateLanRequestEnvelope,
  createLanCommandAdapter,
  isLanClientCommandAllowed,
  assertLanClientCommandAllowed
} = require("../electron/host/lan-command-policy.cjs");
const { createCommandDispatcher } = require("../electron/host/command-dispatcher.cjs");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../electron/database/database.cjs");
const { createAuthService } = require("../electron/security/auth.cjs");
const { createDevicePairingService } = require("../electron/security/device-pairing.cjs");
const { createShopClientAuthorizer } = require("../electron/host/shop-client-authorizer.cjs");
const { createLanRequestReplayGuard } = require("../electron/security/lan-request-replay.cjs");

test("shop-client LAN policy allows only explicitly reviewed business commands", () => {
  for (const command of LAN_CLIENT_COMMANDS) {
    assert.equal(isLanClientCommandAllowed(command), true, command);
    assert.equal(assertLanClientCommandAllowed(command), command);
  }
});

test("shop-client LAN policy denies host administration and local file operations", () => {
  const denied = [
    "auth:setup-owner", "auth:create-staff", "auth:list-users",
    "auth:deactivate-staff", "auth:reset-staff-password", "auth:assign-staff-shop",
    "devices:pairing:create", "devices:pairing:list", "devices:pairing:revoke",
    "database:backup", "database:restore", "database:configure-backups",
    "import:preview-external", "import:validate-json", "import:commit-json",
    "migration:commit-catalog", "migration:commit-stock", "migration:commit-transactions",
    "app:status", "database:raw-query", "../database", "transfer:approve",
    "product:create", "product:update", "product:deactivate",
    "purchase:create", "purchase:history", "purchase:details",
    "inventory:adjust", "stock-adjustment:create", "stock-out:create",
    "inventory:batch-overview", "replacement:create",
    "suppliers:list", "suppliers:create", "suppliers:update", "suppliers:ledger", "suppliers:account-summary",
    "supplier-payment:create", "purchase-return:create",
    "location:create", "location:deactivate", "location:update-gstin",
    "catalog-categories:sync", "catalog-categories:create", "catalog-categories:rename", "catalog-categories:delete",
    "inventory:set-batch-barcode", "transfer:reject", "transfer:dispatch",
    "operations:history", "notifications:list", "notifications:read", "notifications:read-all"
  ];
  for (const command of denied) {
    assert.equal(isLanClientCommandAllowed(command), false, command);
    assert.throws(() => assertLanClientCommandAllowed(command), /not available to shop clients/, command);
  }
});

test("shop-client LAN policy never exposes licensing or activation administration", () => {
  for (const command of [
    "licence:status",
    "licence:activation:request",
    "licence:activation:request:export",
    "licence:activation:import",
    "licence:activation:reset",
    "licence:rehost"
  ]) {
    assert.equal(isLanClientCommandAllowed(command), false, command);
  }
  assert.equal(
    [...LAN_CLIENT_COMMANDS].some(command => command.startsWith("licence:")),
    false
  );
});

test("shop-client LAN policy fails closed for non-string, empty and unknown commands", () => {
  for (const command of [undefined, null, "", 12, {}, "sale:delete"]) {
    assert.equal(isLanClientCommandAllowed(command), false);
    assert.throws(() => assertLanClientCommandAllowed(command), /not available to shop clients/);
  }
});

test("LAN envelope validates protocol, request id, command and object payload", () => {
  const request = { version:PROTOCOL_VERSION, requestId:"12345678-1234-1234", command:"sale:create", input:{ token:"s", sale:{} } };
  assert.equal(validateLanRequestEnvelope(request), request);
  for (const bad of [
    null,
    [],
    { ...request, version:2 },
    { ...request, requestId:"x" },
    { ...request, command:"database:backup" },
    { ...request, input:"not-an-object" },
    { ...request, locationId:"attacker-shop" }
  ]) assert.throws(() => validateLanRequestEnvelope(bad));
});

test("LAN adapter enforces allowlist even when a forbidden command exists in dispatcher", async () => {
  const dispatcher = createCommandDispatcher();
  dispatcher.register("sale:create", (context, input) => ({ context, input }));
  dispatcher.register("database:backup", () => ({ leaked:true }));
  const context = Object.freeze({ deviceId:"paired-1", locationId:"shop-1" });
  const seenCredentials = [];
  const adapter = createLanCommandAdapter({ dispatcher, authenticateDevice: async credential => { seenCredentials.push(credential); return context; }, authorizeCommand:async ({input}) => ({input}), replayGuard:{consume:()=>({accepted:true})} });
  const request = { version:1, requestId:"12345678-1234-1234", command:"sale:create", input:{ sale:{ items:[] } } };
  assert.deepEqual(await adapter.dispatch(request, "d".repeat(43)), { context, input:request.input });
  assert.deepEqual(seenCredentials, ["d".repeat(43)]);
  await assert.rejects(adapter.dispatch(request, null), /Authenticated paired-device context/);
  const invalidContextAdapter = createLanCommandAdapter({ dispatcher, authenticateDevice: async () => ({ deviceId:"paired-1", locationId:"" }), authorizeCommand:async ({input}) => ({input}), replayGuard:{consume:()=>({accepted:true})} });
  await assert.rejects(invalidContextAdapter.dispatch(request, "x".repeat(43)), /Authenticated paired-device context/);
  await assert.rejects(adapter.dispatch({ ...request, command:"database:backup" }, "d".repeat(43)), /not available to shop clients/);
});

test("LAN adapter rejects unregistered allowlisted commands and oversized requests", async () => {
  const dispatcher = createCommandDispatcher();
  const adapter = createLanCommandAdapter({ dispatcher, authenticateDevice: async () => ({ deviceId:"paired-1", locationId:"shop-1" }), authorizeCommand:async ({input}) => ({input}), replayGuard:{consume:()=>({accepted:true})} });
  const base = { version:1, requestId:"12345678-1234-1234", command:"sale:create", input:{} };
  await assert.rejects(adapter.dispatch(base, "d".repeat(43)), /Unknown host command/);
  await assert.rejects(adapter.dispatch({ ...base, input:{ blob:"x".repeat(300 * 1024) } }, "d".repeat(43)), /size limit/);
});

test("every LAN allowlisted command has a corresponding desktop service handler", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const main = fs.readFileSync(path.join(__dirname, "..", "electron", "main.cjs"), "utf8");
  const inventory = fs.readFileSync(path.join(__dirname, "..", "electron", "ipc", "inventory-transactions.cjs"), "utf8");
  const registered = new Set([
    ...[...main.matchAll(/handleTrusted\("([^"]+)"/g)].map(match => match[1]),
    ...[...inventory.matchAll(/handleTrusted\("([^"]+)"/g)].map(match => match[1])
  ]);
  for (const command of LAN_CLIENT_COMMANDS) {
    assert.equal(registered.has(command), true, "Missing desktop handler for " + command);
  }
});

test("LAN adapter uses the real pairing database to scope and revoke shop devices", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "shekh-lan-pairing-"));
  const database = openDatabase(directory);
  try {
    const auth = createAuthService(database.db);
    await auth.setupFirstOwner({ username:"owner", displayName:"Owner", password:"Correct-Horse-42!" });
    const owner = (await auth.login({ username:"owner", password:"Correct-Horse-42!" })).token;
    database.db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
    const pairing = createDevicePairingService(database.db, auth);
    const issued = pairing.createPairingCode(owner, "shop-b");
    const paired = pairing.redeemPairingCode({ pairingCode:issued.pairingCode, label:"Shop B PC" });
    await auth.createStaff(owner, {
      username:"shop-b-staff", displayName:"Shop B Staff",
      password:"Staff-Password-42!", locationId:"shop-b"
    });
    const temporary = await auth.login({ username:"shop-b-staff", password:"Staff-Password-42!" });
    await auth.changePassword(temporary.token, "Staff-Password-42!", "Staff-Password-43!");
    const staff = await auth.login({ username:"shop-b-staff", password:"Staff-Password-43!" });
    let rejectedOwnerToken = null;
    const dispatcher = createCommandDispatcher();
    dispatcher.register("auth:login", async (_context, input) => {
      const result = await auth.login(input);
      if (input.username === "owner") rejectedOwnerToken = result.token;
      return result;
    });
    dispatcher.register("sale:create", (context, input) => ({ locationId:context.locationId, sale:input.sale }));
    const replayGuard = createLanRequestReplayGuard(database.db);
    const adapter = createLanCommandAdapter({
      dispatcher,
      authenticateDevice:credential => pairing.authenticateDevice(credential),
      authorizeCommand:createShopClientAuthorizer({ auth }),
      replayGuard
    });
    const request = { version:1, requestId:"12345678-1234-1234", command:"sale:create", input:{ token:staff.token, sale:{ total:100 } } };
    assert.deepEqual(await adapter.dispatch(request, paired.deviceCredential), {
      locationId:"shop-b", sale:{ total:100 }
    });
    await assert.rejects(adapter.dispatch(request,paired.deviceCredential),/already received/);
    const ownerLoginRequest = { ...request, requestId:"12345678-1234-5678", command:"auth:login", input:{ username:"owner", password:"Correct-Horse-42!" } };
    const ownerResult = await adapter.dispatch(ownerLoginRequest, paired.deviceCredential).catch(error => error);
    assert.match(ownerResult.message, /only staff assigned to its paired shop/);
    assert.throws(() => auth.requireSession(rejectedOwnerToken), /Session expired/);
    pairing.revokeDevice(owner, paired.deviceId);
    await assert.rejects(adapter.dispatch(request, paired.deviceCredential), /not paired or has been revoked/);
  } finally {
    database.close();
    fs.rmSync(directory, { recursive:true, force:true });
  }
});

test("LAN adapter returns the authorized post-dispatch location-filtered result", async () => {
  const dispatcher=createCommandDispatcher();
  dispatcher.register("locations:list",()=>[
    {id:"shop-a",name:"Shop A"},
    {id:"shop-b",name:"Shop B"}
  ]);
  const adapter=createLanCommandAdapter({
    dispatcher,
    authenticateDevice:async()=>({deviceId:"device-a",locationId:"shop-a"}),
    authorizeCommand:async()=>({
      input:{},
      afterDispatch:result=>result.filter(location=>location.id==="shop-a")
    }),
    replayGuard:{consume:()=>({accepted:true})}
  });
  const result=await adapter.dispatch({
    version:1,requestId:"12345678-1234-5678",command:"locations:list",input:{}
  },"d".repeat(43));
  assert.deepEqual(result,[{id:"shop-a",name:"Shop A"}]);
});

test("shop-client authorizer overwrites spoofed location filters and rejects staff from another shop", async () => {
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),"shekh-lan-authorizer-scope-"));
  const database=openDatabase(directory);
  try {
    const auth=createAuthService(database.db);
    await auth.setupFirstOwner({username:"owner",displayName:"Owner",password:"Correct-Horse-42!"});
    const owner=(await auth.login({username:"owner",password:"Correct-Horse-42!"})).token;
    database.db.prepare("INSERT INTO locations(id,name,type) VALUES ('shop-a','Shop A','shop'),('shop-b','Shop B','shop')").run();
    await auth.createStaff(owner,{username:"staff-a",displayName:"Staff A",password:"Staff-Password-42!",locationId:"shop-a"});
    await auth.createStaff(owner,{username:"staff-b",displayName:"Staff B",password:"Staff-Password-42!",locationId:"shop-b"});
    const temporaryStaffA=await auth.login({username:"staff-a",password:"Staff-Password-42!"});
    const temporaryStaffB=await auth.login({username:"staff-b",password:"Staff-Password-42!"});
    await auth.changePassword(temporaryStaffA.token,"Staff-Password-42!","Staff-Password-Changed-42!");
    await auth.changePassword(temporaryStaffB.token,"Staff-Password-42!","Staff-Password-Changed-42!");
    const staffA=await auth.login({username:"staff-a",password:"Staff-Password-Changed-42!"});
    const staffB=await auth.login({username:"staff-b",password:"Staff-Password-Changed-42!"});
    const authorize=createShopClientAuthorizer({auth});
    for(const command of ["devices:available","inventory:batches","inventory:batch-by-barcode","sales:history","dashboard:summary"]){
      const result=await authorize({
        command,
        input:{token:staffA.token,filters:{locationId:"shop-b",from:"2026-01-01"}},
        deviceContext:{deviceId:"device-a",locationId:"shop-a"}
      });
      assert.equal(result.input.filters.locationId,"shop-a",command);
      assert.equal(result.input.filters.from,"2026-01-01",command);
    }
    await assert.rejects(authorize({
      command:"sales:history",
      input:{token:staffB.token,filters:{locationId:"shop-a"}},
      deviceContext:{deviceId:"device-a",locationId:"shop-a"}
    }),/not assigned to the paired shop/);
    await assert.rejects(authorize({
      command:"sales:history",
      input:{token:staffA.token,filters:{locationId:"shop-b"}},
      deviceContext:{deviceId:"device-a",locationId:"shop-b"}
    }),/not assigned to the paired shop/);
  } finally {
    database.close();
    fs.rmSync(directory,{recursive:true,force:true});
  }
});
