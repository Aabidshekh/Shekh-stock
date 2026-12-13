const test = require("node:test");
const assert = require("node:assert/strict");
const { createShopClientAuthorizer } = require("../electron/host/shop-client-authorizer.cjs");

function setup() {
  const revoked = [];
  const sessions = new Map([
    ["staff-shop-a", { id:"staff-a", role:"staff", locationId:"shop-a" }],
    ["staff-shop-b", { id:"staff-b", role:"staff", locationId:"shop-b" }],
    ["owner-token", { id:"owner", role:"owner", locationId:null }],
    ["temp-password", { id:"staff-a", role:"staff", locationId:"shop-a", mustChangePassword:true }]
  ]);
  const auth = {
    requireSession(token, options = {}) {
      const user = sessions.get(token);
      if (!user) throw new Error("Session expired.");
      if (user.mustChangePassword && !options.allowPasswordChange) throw new Error("Must change password.");
      return user;
    },
    logout(token) { revoked.push(token); }
  };
  return { auth, revoked, authorize:createShopClientAuthorizer({ auth }) };
}

const shopA = { deviceId:"device-a", locationId:"shop-a" };

test("shop client accepts only staff assigned to the paired shop at login", async () => {
  const { authorize, revoked } = setup();
  const approved = await authorize({
    command:"auth:login",
    input:{ username:"shop-a-staff", password:"secret" },
    deviceContext:shopA
  });
  assert.deepEqual(approved.input, { username:"shop-a-staff", password:"secret" });
  await approved.afterDispatch({ token:"staff-shop-a".padEnd(64, "a"), user:{ role:"staff", locationId:"shop-a" } });

  assert.throws(
    () => approved.afterDispatch({ token:"owner-token", user:{ role:"owner", locationId:null } }),
    /only staff assigned to its paired shop/
  );
  assert.throws(
    () => approved.afterDispatch({ token:"staff-shop-b", user:{ role:"staff", locationId:"shop-b" } }),
    /only staff assigned to its paired shop/
  );
  assert.deepEqual(revoked, ["owner-token", "staff-shop-b"]);
});

test("shop client requires a matching staff session for every non-login command", async () => {
  const { authorize } = setup();
  const allowed = await authorize({
    command:"sale:create", input:{ token:"staff-shop-a", sale:{} }, deviceContext:shopA
  });
  assert.deepEqual(allowed.input, { token:"staff-shop-a", sale:{} });

  await assert.rejects(authorize({
    command:"sale:create", input:{ token:"staff-shop-b", sale:{} }, deviceContext:shopA
  }), /not assigned to the paired shop/);
  await assert.rejects(authorize({
    command:"sale:create", input:{ token:"owner-token", sale:{} }, deviceContext:shopA
  }), /not assigned to the paired shop/);
  await assert.rejects(authorize({
    command:"sale:create", input:{ sale:{} }, deviceContext:shopA
  }), /valid staff session/);
});

test("shop client permits temporary staff password change and normalizes logout token", async () => {
  const { authorize } = setup();
  const passwordChange = await authorize({
    command:"auth:change-password",
    input:{ token:"temp-password", currentPassword:"old", newPassword:"new" },
    deviceContext:shopA
  });
  assert.equal(passwordChange.input.token, "temp-password");

  const logout = await authorize({
    command:"auth:logout", input:{ token:"staff-shop-a" }, deviceContext:shopA
  });
  assert.equal(logout.input, "staff-shop-a");
});

test("shop client authorizer requires central auth and paired device scope", () => {
  assert.throws(() => createShopClientAuthorizer({}), /central authentication service/);
  const { authorize } = setup();
  return assert.rejects(authorize({
    command:"sale:create", input:{ token:"staff-shop-a" },
    deviceContext:{ deviceId:"device-a", locationId:"shop-b" }
  }), /not assigned to the paired shop/);
});

test("shop client forcibly scopes location lists, category queries and history filters to its paired shop", async () => {
  const { authorize } = setup();
  const locations = await authorize({
    command:"locations:list",
    input:{token:"staff-shop-a"},
    deviceContext:shopA
  });
  assert.deepEqual(
    locations.afterDispatch([{id:"shop-a"},{id:"shop-b"}]),
    [{id:"shop-a"}]
  );

  const categories = await authorize({
    command:"catalog-categories:list",
    input:{token:"staff-shop-a",locationId:"shop-b"},
    deviceContext:shopA
  });
  assert.equal(categories.input.locationId,"shop-a");

  const history = await authorize({
    command:"sales:history",
    input:{token:"staff-shop-a",filters:{locationId:"shop-b",from:"2026-01-01"}},
    deviceContext:shopA
  });
  assert.deepEqual(history.input.filters,{locationId:"shop-a",from:"2026-01-01"});
});

