const https = require("node:https");
const net = require("node:net");
const os = require("node:os");
const { validateLanRequestEnvelope, MAX_REQUEST_BYTES } = require("./lan-command-policy.cjs");
const { assertCertificateKeyPair } = require("../security/lan-tls-identity.cjs");

const DEFAULT_PORT = 47652;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const RATE_WINDOW_MS = 60 * 1000;
const DEFAULT_RATE_LIMIT = 60;

function isPrivateIpv4(address, { allowLoopback = false } = {}) {
  if (net.isIP(address) !== 4) return false;
  const octets = address.split(".").map(Number);
  if (octets[0] === 127) return allowLoopback;
  if (octets[0] === 10) return true;
  if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return true;
  if (octets[0] === 192 && octets[1] === 168) return true;
  return false;
}

function listPrivateIpv4Addresses(networkInterfaces = os.networkInterfaces()) {
  const addresses = [];
  for (const entries of Object.values(networkInterfaces)) {
    for (const entry of entries || []) {
      if (entry && entry.family === "IPv4" && !entry.internal && isPrivateIpv4(entry.address)) {
        addresses.push(entry.address);
      }
    }
  }
  return [...new Set(addresses)].sort();
}

function createRemoteRateLimiter({now=()=>Date.now(),maxBuckets=4096}={}) {
  if(typeof now!=="function")throw new TypeError("A rate-limit clock is required.");
  if(!Number.isInteger(maxBuckets)||maxBuckets<1||maxBuckets>65_536)throw new TypeError("The LAN rate-limit bucket capacity is invalid.");
  const buckets=new Map();
  function allow(remoteAddress,limit=DEFAULT_RATE_LIMIT){
    if(typeof remoteAddress!=="string"||!remoteAddress||!Number.isInteger(limit)||limit<1||limit>600)return false;
    const timestamp=now();
    const current=buckets.get(remoteAddress);
    if(current&&timestamp-current.startedAt<RATE_WINDOW_MS){
      current.count+=1;
      return current.count<=limit;
    }
    if(current)buckets.delete(remoteAddress);
    if(buckets.size>=maxBuckets){
      for(const [candidate,bucket] of buckets){
        if(timestamp-bucket.startedAt>=RATE_WINDOW_MS)buckets.delete(candidate);
      }
      // Never grow the in-memory table without bound when a LAN peer rotates
      // source addresses. Fail closed until an existing bucket expires.
      if(buckets.size>=maxBuckets)return false;
    }
    buckets.set(remoteAddress,{startedAt:timestamp,count:1});
    return true;
  }
  return Object.freeze({allow,get size(){return buckets.size;}});
}

function createLanHttpsServer({
  key, cert, adapter, redeemPairingCode,
  host, port = DEFAULT_PORT, allowLoopback = false,
  now = () => Date.now(), rateLimit = DEFAULT_RATE_LIMIT
}) {
  if (typeof key !== "string" || typeof cert !== "string") throw new TypeError("A TLS certificate and private key are required.");
  if (!adapter || typeof adapter.dispatch !== "function") throw new TypeError("A LAN command adapter is required.");
  if (typeof redeemPairingCode !== "function") {
    throw new TypeError("A host pairing-code redemption service is required.");
  }
  if (!isPrivateIpv4(host,{allowLoopback})) throw new Error("The LAN server must bind to one private IPv4 address, not a public or wildcard interface.");
  if (!Number.isInteger(port) || port < 0 || port > 65535 || (port === 0 && !allowLoopback)) {
    throw new TypeError("The LAN server port is invalid.");
  }
  if (!Number.isInteger(rateLimit) || rateLimit < 1 || rateLimit > 600) throw new TypeError("The LAN request rate limit is invalid.");
  const identity = assertCertificateKeyPair(cert,key,new Date(now()));
  const fingerprint = identity.fingerprint;
  const rateLimiter = createRemoteRateLimiter({now});
  let listening = false;

  function send(response, statusCode, body) {
    const payload = Buffer.from(JSON.stringify(body),"utf8");
    if (payload.length > MAX_RESPONSE_BYTES) {
      response.writeHead(500,{"content-type":"application/json","cache-control":"no-store","connection":"close"});
      response.end(JSON.stringify({ok:false,error:"Host response exceeded the safe size limit."}));
      return;
    }
    response.writeHead(statusCode,{
      "content-type":"application/json; charset=utf-8",
      "content-length":String(payload.length),
      "cache-control":"no-store",
      "x-content-type-options":"nosniff",
      "connection":"close"
    });
    response.end(payload);
  }

  async function handle(request,response) {
    response.shouldKeepAlive = false;
    if (request.method !== "POST" || !["/v1/command","/v1/pair"].includes(request.url)) {
      send(response,404,{ok:false,error:"Endpoint not found."});
      return;
    }
    const isPairingRequest = request.url === "/v1/pair";
    const rawRemoteAddress = request.socket.remoteAddress || "unknown";
    const remoteAddress = rawRemoteAddress.startsWith("::ffff:") ? rawRemoteAddress.slice(7) : rawRemoteAddress;
    if (!isPrivateIpv4(remoteAddress,{allowLoopback})) {
      send(response,403,{ok:false,error:"Only private-network clients are allowed."});
      request.resume();
      return;
    }
    if (!/^application\/json(?:;|$)/i.test(request.headers["content-type"] || "")) {
      send(response,415,{ok:false,error:"JSON content type is required."});
      return;
    }
    const requestLimit = isPairingRequest ? 2048 : MAX_REQUEST_BYTES;
    const declaredHeader = request.headers["content-length"];
    const declaredLength = declaredHeader === undefined ? null : Number(declaredHeader);
    if (declaredLength !== null &&
        (!Number.isSafeInteger(declaredLength) || declaredLength < 0 || declaredLength > requestLimit)) {
      send(response,413,{ok:false,error:"Request exceeds the safe size limit."});
      request.resume();
      return;
    }
    if (!rateLimiter.allow(remoteAddress,isPairingRequest ? 5 : rateLimit)) {
      send(response,429,{ok:false,error:"Too many requests. Wait before trying again."});
      request.resume();
      return;
    }
    const credential = request.headers["x-shekh-device-credential"];
    if (!isPairingRequest && (typeof credential !== "string" || credential.length < 40 || credential.length > 128 ||
        !/^[A-Za-z0-9_-]+$/.test(credential))) {
      send(response,401,{ok:false,error:"This shop device is not paired or has been revoked."});
      request.resume();
      return;
    }
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    request.on("data",chunk=>{
      size += chunk.length;
      if (size > MAX_REQUEST_BYTES) { tooLarge = true; chunks.length = 0; }
      else if (!tooLarge) chunks.push(chunk);
    });
    request.on("error",()=>{ if (!response.headersSent) send(response,400,{ok:false,error:"Invalid request body."}); });
    request.on("end",async()=>{
      if (tooLarge || size > requestLimit) { send(response,413,{ok:false,error:"Request exceeds the safe size limit."}); return; }
      if (isPairingRequest) {
        let pairing;
        try { pairing = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
        catch { send(response,400,{ok:false,error:"Invalid pairing request."}); return; }
        if (!pairing || typeof pairing !== "object" || Array.isArray(pairing) ||
            Object.keys(pairing).some(field=>!["version","pairingCode","label"].includes(field)) ||
            pairing.version !== 1 ||
            typeof pairing.pairingCode !== "string" ||
            typeof pairing.label !== "string") {
          send(response,400,{ok:false,error:"Invalid pairing request."});
          return;
        }
        try {
          const result = await redeemPairingCode({pairingCode:pairing.pairingCode,label:pairing.label});
          send(response,200,{ok:true,deviceCredential:result.deviceCredential,deviceId:result.deviceId,locationId:result.locationId,label:result.label});
        } catch {
          send(response,401,{ok:false,error:"Pairing code is invalid, expired or already used."});
        }
        return;
      }
      let envelope;
      try {
        envelope = validateLanRequestEnvelope(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        send(response,400,{ok:false,error:"Invalid LAN request."});
        return;
      }
      try {
        const result = await adapter.dispatch(envelope,credential);
        send(response,200,{ok:true,requestId:envelope.requestId,result});
      } catch (error) {
        if (error?.code === "LAN_REQUEST_REPLAY") {
          send(response,409,{ok:false,requestId:envelope.requestId,error:"This request was already received. Check the result before retrying."});
        } else {
          send(response,400,{ok:false,requestId:envelope.requestId,error:"The host rejected this command. Check the data and staff permissions."});
        }
      }
    });
  }

  const server = https.createServer({
    key, cert,
    minVersion:"TLSv1.2",
    maxVersion:"TLSv1.3",
    honorCipherOrder:true
  },(request,response)=>{ void handle(request,response); });
  server.timeout = 15_000;
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  server.maxRequestsPerSocket = 50;
  server.maxConnections = 32;
  server.on("clientError",(_error,socket)=>{
    if (socket.writable) socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
  });

  async function start() {
    if (listening) throw new Error("The LAN server is already running.");
    await new Promise((resolve,reject)=>{
      const onError=error=>{server.off("listening",onListening);reject(error);};
      const onListening=()=>{server.off("error",onError);resolve();};
      server.once("error",onError);
      server.once("listening",onListening);
      server.listen(port,host);
    });
    listening = true;
    return {host,port:server.address().port,fingerprint};
  }

  async function close() {
    if (!listening) return;
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    listening = false;
  }

  return Object.freeze({start,close,get listening(){return listening;},fingerprint});
}

module.exports = { createLanHttpsServer, createRemoteRateLimiter, isPrivateIpv4, listPrivateIpv4Addresses, DEFAULT_PORT, MAX_RESPONSE_BYTES, DEFAULT_RATE_LIMIT };
