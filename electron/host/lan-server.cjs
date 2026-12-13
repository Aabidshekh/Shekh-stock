const https = require("node:https");
const os = require("node:os");
const net = require("node:net");

const DEFAULT_PORT = 47655;
const MAX_BODY_BYTES = 256 * 1024;
const MAX_RESPONSE_BYTES = 1024 * 1024;

function ipv4Parts(address) {
  if (net.isIP(address) !== 4) return null;
  return address.split(".").map(Number);
}

function isPrivateIPv4(address, { allowLoopback = false } = {}) {
  const parts = ipv4Parts(address);
  if (!parts || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a,b] = parts;
  if (allowLoopback && a === 127) return true;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function normalizeRemoteIPv4(address) {
  if (typeof address !== "string") return null;
  if (address.startsWith("::ffff:")) return address.slice(7);
  return address;
}

function listPrivateNetworkAddresses(networkInterfaces = os.networkInterfaces()) {
  const result = [];
  for (const [interfaceName, entries] of Object.entries(networkInterfaces || {})) {
    for (const entry of entries || []) {
      const address = normalizeRemoteIPv4(entry.address);
      const family = entry.family === "IPv4" || entry.family === 4;
      if (!family || entry.internal || !isPrivateIPv4(address)) continue;
      if (!result.some(item => item.address === address)) result.push({ interfaceName, address });
    }
  }
  return result.sort((a,b)=>a.address.localeCompare(b.address));
}

function createRateLimiter({ now = () => Date.now(), limit, windowMs }) {
  const buckets = new Map();
  return Object.freeze({
    allow(key) {
      const timestamp = now();
      const current = buckets.get(key);
      if (!current || timestamp - current.startedAt >= windowMs) {
        buckets.set(key,{ startedAt:timestamp, count:1 });
        if (buckets.size > 4096) {
          for (const [candidate,bucket] of buckets) {
            if (timestamp - bucket.startedAt >= windowMs) buckets.delete(candidate);
          }
        }
        return true;
      }
      if (current.count >= limit) return false;
      current.count += 1;
      return true;
    }
  });
}

function readJsonBody(request, { maxBytes = MAX_BODY_BYTES } = {}) {
  return new Promise((resolve,reject)=>{
    let total = 0;
    let settled = false;
    const chunks = [];
    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
      request.resume();
    };
    const declared = request.headers["content-length"];
    if (declared !== undefined) {
      const size = Number(declared);
      if (!Number.isSafeInteger(size) || size < 0 || size > maxBytes) {
        fail(Object.assign(new Error("Request body exceeds the size limit."),{ statusCode:413 }));
        return;
      }
    }
    request.on("data",chunk=>{
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        fail(Object.assign(new Error("Request body exceeds the size limit."),{ statusCode:413 }));
        return;
      }
      chunks.push(chunk);
    });
    request.on("end",()=>{
      if (settled) return;
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        const value = JSON.parse(raw);
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          throw new Error("Request body must be a JSON object.");
        }
        settled = true;
        resolve(value);
      } catch {
        fail(Object.assign(new Error("Request body is not valid JSON."),{ statusCode:400 }));
      }
    });
    request.on("error",fail);
    request.on("aborted",()=>fail(new Error("Request was interrupted.")));
  });
}

function safeErrorMessage(error) {
  const message = typeof error?.message === "string" ? error.message.trim() : "";
  if (!message || message.length > 240 ||
      /SQLITE_|\bSELECT\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|(?:[A-Za-z]:\\)|(?:\\Users\\)|(?:\/Users\/)|stack trace/i.test(message)) {
    return "The host could not complete this request. Check the host application for details.";
  }
  return message;
}

function createLanHostServer({
  tlsIdentity,
  lanAdapter,
  devicePairing,
  address,
  port = DEFAULT_PORT,
  httpsModule = https,
  now = () => Date.now(),
  allowLoopbackForTests = false
}) {
  if (!tlsIdentity || typeof tlsIdentity.certificatePem !== "string" ||
      typeof tlsIdentity.privateKeyPem !== "string" ||
      !/^[a-f0-9]{64}$/i.test(tlsIdentity.fingerprint || "")) {
    throw new TypeError("A verified LAN TLS identity is required.");
  }
  if (!lanAdapter || typeof lanAdapter.dispatch !== "function") {
    throw new TypeError("A protected LAN command adapter is required.");
  }
  if (!devicePairing || typeof devicePairing.redeemPairingCode !== "function") {
    throw new TypeError("A host pairing service is required.");
  }
  if (typeof address !== "string" || !isPrivateIPv4(address,{allowLoopback:allowLoopbackForTests})) {
    throw new Error("Choose a private IPv4 network address for the central host.");
  }
  if (!Number.isInteger(port) || (port < 1024 && !(allowLoopbackForTests && port === 0)) || port > 65535) {
    throw new Error("LAN host port must be between 1024 and 65535.");
  }

  const pairLimiter = createRateLimiter({now,limit:5,windowMs:60_000});
  const commandLimiter = createRateLimiter({now,limit:120,windowMs:60_000});
  let server = null;
  let listening = false;

  function send(response,statusCode,payload) {
    let body;
    try { body = Buffer.from(JSON.stringify(payload),"utf8"); }
    catch { statusCode=500;body=Buffer.from(JSON.stringify({error:"The host could not encode its response."}),"utf8"); }
    if (body.length > MAX_RESPONSE_BYTES) {
      statusCode=500;
      body=Buffer.from(JSON.stringify({error:"The host response exceeded the size limit."}),"utf8");
    }
    response.writeHead(statusCode,{
      "Content-Type":"application/json; charset=utf-8",
      "Content-Length":body.length,
      "Cache-Control":"no-store",
      "Pragma":"no-cache",
      "X-Content-Type-Options":"nosniff",
      "Connection":"close"
    });
    response.end(body);
  }

  async function handle(request,response) {
    const remoteAddress = normalizeRemoteIPv4(request.socket.remoteAddress || "");
    if (!request.socket.encrypted ||
        !isPrivateIPv4(remoteAddress,{allowLoopback:allowLoopbackForTests})) {
      send(response,403,{error:"Only encrypted connections from a private network are allowed."});
      return;
    }
    if (request.method === "GET" && request.url === "/v1/health") {
      send(response,200,{version:1,service:"ShekhStockCentralHost",status:"ready"});
      return;
    }
    if (request.method !== "POST" ||
        (request.url !== "/v1/pair" && request.url !== "/v1/command")) {
      send(response,404,{error:"Endpoint was not found."});
      return;
    }
    const pairing = request.url === "/v1/pair";
    const limiter = pairing ? pairLimiter : commandLimiter;
    if (!limiter.allow(remoteAddress)) {
      send(response,429,{error:"Too many requests. Wait a moment and try again."});
      return;
    }
    if (!/^application\/json(?:;|$)/i.test(request.headers["content-type"] || "")) {
      send(response,415,{error:"Content-Type must be application/json."});
      return;
    }
    let payload;
    try { payload = await readJsonBody(request); }
    catch (error) {
      send(response,error.statusCode || 400,{error:safeErrorMessage(error)});
      return;
    }
    try {
      if (pairing) {
        const keys = Object.keys(payload);
        if (payload.version !== 1 ||
            keys.some(key=>!["version","pairingCode","label"].includes(key)) ||
            typeof payload.pairingCode !== "string" || typeof payload.label !== "string") {
          send(response,400,{error:"Invalid device pairing request."});
          return;
        }
        const result = devicePairing.redeemPairingCode({
          pairingCode:payload.pairingCode,
          label:payload.label
        });
        send(response,200,{version:1,...result});
        return;
      }
      const credential = request.headers["x-shekh-device-credential"];
      if (typeof credential !== "string") {
        send(response,401,{error:"Paired device credential is required."});
        return;
      }
      const result = await lanAdapter.dispatch(payload,credential);
      send(response,200,{version:1,result});
    } catch (error) {
      const message = safeErrorMessage(error);
      const status = /already received|replay/i.test(message) ? 409 :
        /not paired|revoked|credential|authenticated paired-device/i.test(message) ? 401 :
        /not available to shop clients|unsupported|Invalid LAN request|request identifier|size limit/i.test(message) ? 400 : 422;
      send(response,status,{error:message});
    }
  }

  async function start() {
    if (listening) return { address, port, fingerprint:tlsIdentity.fingerprint };
    server = httpsModule.createServer({
      cert:tlsIdentity.certificatePem,
      key:tlsIdentity.privateKeyPem,
      minVersion:"TLSv1.2",
      maxVersion:"TLSv1.3",
      honorCipherOrder:true
    },(request,response)=>{
      void handle(request,response).catch(()=>{
        if (!response.headersSent) send(response,500,{error:"The host could not complete this request."});
        else response.destroy();
      });
    });
    server.maxConnections = 32;
    server.headersTimeout = 10_000;
    server.requestTimeout = 15_000;
    server.keepAliveTimeout = 5_000;
    await new Promise((resolve,reject)=>{
      const onError=error=>{server.removeListener("listening",onListening);reject(error);};
      const onListening=()=>{server.removeListener("error",onError);resolve();};
      server.once("error",onError);
      server.once("listening",onListening);
      server.listen({host:address,port,exclusive:true});
    });
    listening = true;
    const bound = server.address();
    return { address:bound.address, port:bound.port, fingerprint:tlsIdentity.fingerprint };
  }

  async function stop() {
    if (!server || !listening) return { stopped:true, alreadyStopped:true };
    const current = server;
    server = null;
    listening = false;
    await new Promise((resolve,reject)=>current.close(error=>error?reject(error):resolve()));
    return { stopped:true, alreadyStopped:false };
  }

  return Object.freeze({ start, stop, get listening(){return listening;}, get address(){return address;}, get port(){return port;} });
}

module.exports = {
  DEFAULT_PORT,
  MAX_BODY_BYTES,
  MAX_RESPONSE_BYTES,
  isPrivateIPv4,
  listPrivateNetworkAddresses,
  createRateLimiter,
  createLanHostServer,
  safeErrorMessage
};
