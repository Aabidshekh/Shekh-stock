const https = require("node:https");
const tls = require("node:tls");
const crypto = require("node:crypto");
const net = require("node:net");
const { validateLanRequestEnvelope, PROTOCOL_VERSION } = require("./lan-command-policy.cjs");
const { isPrivateIPv4, MAX_BODY_BYTES, MAX_RESPONSE_BYTES, DEFAULT_PORT } = require("./lan-server.cjs");

function normalizeFingerprint(value) {
  if (typeof value !== "string") throw new Error("A trusted host certificate fingerprint is required.");
  const normalized = value.replace(/:/g,"").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalized)) throw new Error("Host certificate fingerprint must be a SHA-256 value.");
  return normalized;
}

function fingerprintCertificate(rawCertificate) {
  if (!Buffer.isBuffer(rawCertificate) || rawCertificate.length < 1) {
    throw new Error("The central host did not present a valid TLS certificate.");
  }
  return crypto.createHash("sha256").update(rawCertificate).digest("hex");
}

function createPinnedHttpsAgent({ host, port, fingerprint, httpsModule = https, tlsModule = tls, timeoutMs = 10_000 }) {
  const expected = Buffer.from(normalizeFingerprint(fingerprint),"hex");
  class PinnedAgent extends httpsModule.Agent {
    createConnection(options, callback) {
      const connectOptions = {
        host,
        port,
        servername:net.isIP(host) ? undefined : host,
        family:net.isIP(host) || undefined,
        localAddress:options.localAddress,
        timeout:timeoutMs,
        minVersion:"TLSv1.2",
        maxVersion:"TLSv1.3",
        rejectUnauthorized:false,
        ALPNProtocols:["http/1.1"]
      };
      const socket = tlsModule.connect(connectOptions);
      let settled = false;
      const finish = (error,connectedSocket) => {
        if (settled) return;
        settled = true;
        callback(error,connectedSocket);
      };
      socket.once("secureConnect",()=>{
        try {
          const certificate = socket.getPeerCertificate(true);
          const actual = Buffer.from(fingerprintCertificate(certificate.raw),"hex");
          if (actual.length !== expected.length || !crypto.timingSafeEqual(actual,expected)) {
            const error = new Error("Central host TLS certificate fingerprint does not match. No request was sent.");
            socket.destroy();
            finish(error);
            return;
          }
          finish(null,socket);
        } catch (error) {
          socket.destroy();
          finish(error);
        }
      });
      socket.once("error",error=>finish(error));
      socket.setTimeout(timeoutMs,()=>socket.destroy(new Error("Central host TLS connection timed out.")));
      return undefined;
    }
  }
  return new PinnedAgent({ keepAlive:false, maxSockets:4, maxFreeSockets:0 });
}

function createLanClientTransport({
  host,
  port = DEFAULT_PORT,
  fingerprint,
  deviceCredential = null,
  httpsModule = https,
  tlsModule = tls,
  timeoutMs = 10_000,
  maxResponseBytes = MAX_RESPONSE_BYTES,
  allowLoopbackForTests = false
}) {
  if (!isPrivateIPv4(host,{allowLoopback:allowLoopbackForTests})) throw new Error("Shop clients can connect only to a private IPv4 central-host address.");
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Central host port is invalid.");
  const pin = normalizeFingerprint(fingerprint);
  if (deviceCredential !== null &&
      (typeof deviceCredential !== "string" || deviceCredential.length < 40 || deviceCredential.length > 128)) {
    throw new Error("Paired-device credential is invalid.");
  }
  const agent = createPinnedHttpsAgent({host,port,fingerprint:pin,httpsModule,tlsModule,timeoutMs});

  function send(method,route,payload,credential) {
    const body = payload === undefined ? null : Buffer.from(JSON.stringify(payload),"utf8");
    if (body && body.length > MAX_BODY_BYTES) return Promise.reject(new Error("LAN request exceeds the size limit."));
    const headers = {
      Accept:"application/json",
      "Cache-Control":"no-store"
    };
    if (body) {
      headers["Content-Type"]="application/json";
      headers["Content-Length"]=body.length;
    }
    if (credential) headers["x-shekh-device-credential"]=credential;
    return new Promise((resolve,reject)=>{
      let settled = false;
      const request = httpsModule.request({
        host,port,path:route,method,agent,headers,
        timeout:timeoutMs
      },response=>{
        const chunks=[];
        let total=0;
        response.on("data",chunk=>{
          total+=chunk.length;
          if(total>maxResponseBytes){
            request.destroy(new Error("Central host response exceeded the size limit."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end",()=>{
          if(settled)return;
          settled=true;
          let parsed;
          try{parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"));}
          catch{return reject(new Error("Central host returned an invalid response."));}
          if(response.statusCode<200||response.statusCode>=300){
            const error=new Error(typeof parsed.error==="string"?parsed.error:"Central host request failed.");
            error.statusCode=response.statusCode;
            return reject(error);
          }
          resolve(parsed);
        });
        response.on("error",error=>{
          if(settled)return;
          settled=true;
          reject(error);
        });
      });
      request.on("error",error=>{
        if(settled)return;
        settled=true;
        reject(error);
      });
      request.on("timeout",()=>request.destroy(new Error("Central host request timed out.")));
      if(body)request.write(body);
      request.end();
    });
  }

  async function health() {
    return send("GET","/v1/health");
  }

  async function pair({ pairingCode, label }) {
    if (typeof pairingCode !== "string" || typeof label !== "string") {
      throw new Error("Pairing code and device label are required.");
    }
    const result = await send("POST","/v1/pair",{version:1,pairingCode,label});
    if (result.version !== 1 || typeof result.deviceId !== "string" ||
        typeof result.deviceCredential !== "string" ||
        typeof result.locationId !== "string") {
      throw new Error("Central host returned an invalid pairing response.");
    }
    return result;
  }

  async function command(commandName,input,{requestId = crypto.randomUUID()} = {}) {
    if (!deviceCredential) throw new Error("This PC is not paired with a central host.");
    const request = validateLanRequestEnvelope({
      version:PROTOCOL_VERSION,
      requestId,
      command:commandName,
      input:input ?? {}
    });
    const response = await send("POST","/v1/command",request,deviceCredential);
    if (response.version !== 1 || !Object.prototype.hasOwnProperty.call(response,"result")) {
      throw new Error("Central host returned an invalid command response.");
    }
    return response.result;
  }

  function close() {
    agent.destroy();
  }

  return Object.freeze({ health, pair, command, close, host, port, fingerprint:pin });
}

module.exports = {
  normalizeFingerprint,
  fingerprintCertificate,
  createPinnedHttpsAgent,
  createLanClientTransport
};
