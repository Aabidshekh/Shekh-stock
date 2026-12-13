const https = require("node:https");
const crypto = require("node:crypto");
const net = require("node:net");
const { validateLanRequestEnvelope, MAX_REQUEST_BYTES } = require("./lan-command-policy.cjs");

function normalizeFingerprint(value) {
  if (typeof value !== "string") throw new TypeError("A pinned host certificate fingerprint is required.");
  const normalized = value.replace(/:/g,"").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(normalized)) throw new TypeError("Host certificate fingerprint is invalid.");
  return normalized;
}

function createLanRequest(command,input={},requestId=crypto.randomUUID()) {
  return {version:1,requestId,command,input};
}

function createLanClient({baseUrl,fingerprint,deviceCredential,timeoutMs=15_000,allowLoopback=false}) {
  if (typeof baseUrl!=="string") throw new TypeError("A host address is required.");
  const url=new URL(baseUrl);
  if (url.protocol!=="https:" || url.username || url.password || url.search || url.hash ||
      (url.pathname!=="/" && url.pathname!=="")) {
    throw new Error("The shop host must be an HTTPS IP address without a path or credentials.");
  }
  if(!url.port || (!allowLoopback && Number(url.port)!==47652))throw new Error("Use the host's configured Shekh Stock LAN port 47652.");
  const address=url.hostname.replace(/^\[|\]$/g,"");
  const privateAddress=net.isIP(address)===4 &&
    (address.startsWith("10.") ||
     address.startsWith("192.168.") ||
     (address.startsWith("172.") && Number(address.split(".")[1])>=16 && Number(address.split(".")[1])<=31) ||
     (allowLoopback && address.startsWith("127.")));
  if (!privateAddress) throw new Error("Connect only to a private IPv4 address on the shop LAN.");
  const pinnedFingerprint=normalizeFingerprint(fingerprint);
  if (typeof deviceCredential!=="string" || !/^[A-Za-z0-9_-]{40,128}$/.test(deviceCredential)) {
    throw new TypeError("A valid paired-device credential is required.");
  }
  if (!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>60_000) throw new TypeError("The LAN request timeout is invalid.");

  async function dispatch(requestEnvelope) {
    const envelope=validateLanRequestEnvelope(requestEnvelope);
    const body=Buffer.from(JSON.stringify(envelope),"utf8");
    if(body.length>MAX_REQUEST_BYTES)throw new Error("LAN request exceeds the safe size limit.");
    return new Promise((resolve,reject)=>{
      let settled=false;
      const finish=(error,value)=>{
        if(settled)return;
        settled=true;
        if(error)reject(error);else resolve(value);
      };
      const request=https.request({
        protocol:"https:",
        hostname:address,
        port:url.port?Number(url.port):443,
        path:"/v1/command",
        method:"POST",
        rejectUnauthorized:false,
        minVersion:"TLSv1.2",
        maxVersion:"TLSv1.3",
        headers:{
          "content-type":"application/json",
          "content-length":String(body.length),
          "x-shekh-device-credential":deviceCredential,
          "connection":"close"
        },
        agent:false
      },response=>{
        const chunks=[];
        let size=0;
        response.on("data",chunk=>{
          size+=chunk.length;
          if(size>4*1024*1024){response.destroy(new Error("Host response exceeded the safe size limit."));return;}
          chunks.push(chunk);
        });
        response.on("error",error=>finish(error));
        response.on("end",()=>{
          let parsed;
          try{parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"));}
          catch{return finish(new Error("The shop host returned an invalid response."));}
          if(response.statusCode<200||response.statusCode>=300||parsed.ok!==true){
            const error=new Error(typeof parsed.error==="string"?parsed.error:"The shop host rejected the request.");
            if(response.statusCode===409)error.code="LAN_REQUEST_REPLAY";
            else if(response.statusCode===400)error.code="LAN_COMMAND_REJECTED";
            else if(response.statusCode===401)error.code="LAN_DEVICE_UNAUTHORIZED";
            return finish(error);
          }
          if(parsed.requestId!==envelope.requestId)return finish(new Error("The shop host response did not match the request."));
          finish(null,parsed.result);
        });
      });
      request.on("error",error=>finish(error));
      request.setTimeout(timeoutMs,()=>request.destroy(new Error("The shop host did not respond in time.")));
      request.on("socket",socket=>{
        socket.once("secureConnect",()=>{
          const peer=socket.getPeerCertificate(true);
          if(!peer?.raw){
            request.destroy(new Error("The shop host did not provide a TLS certificate."));
            return;
          }
          const actual=crypto.createHash("sha256").update(peer.raw).digest("hex");
          if(actual!==pinnedFingerprint){
            request.destroy(new Error("The shop host certificate fingerprint does not match. Connection blocked."));
            return;
          }
          // Do not transmit the device credential or command until the pinned
          // host certificate has been checked on the established TLS channel.
          request.write(body);
          request.end();
        });
      });
    });
  }

  return Object.freeze({dispatch,baseUrl:url.origin,fingerprint:pinnedFingerprint});
}


async function redeemLanPairingCode({baseUrl,fingerprint,pairingCode,label,timeoutMs=15_000,allowLoopback=false}) {
  if(typeof baseUrl!=="string")throw new TypeError("A host address is required.");
  const url=new URL(baseUrl);
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||
     (url.pathname!=="/"&&url.pathname!==""))throw new Error("The shop host must be an HTTPS IP address without a path or credentials.");
  if(!url.port || (!allowLoopback && Number(url.port)!==47652))throw new Error("Use the host's configured Shekh Stock LAN port 47652.");
  const address=url.hostname.replace(/^\\[|\\]$/g,"");
  const privateAddress=net.isIP(address)===4&&(
    address.startsWith("10.")||address.startsWith("192.168.")||
    (address.startsWith("172.")&&Number(address.split(".")[1])>=16&&Number(address.split(".")[1])<=31)||
    (allowLoopback&&address.startsWith("127."))
  );
  if(!privateAddress)throw new Error("Connect only to a private IPv4 address on the shop LAN.");
  const pinnedFingerprint=normalizeFingerprint(fingerprint);
  if(typeof pairingCode!=="string"||pairingCode.length<40||pairingCode.length>128||
     typeof label!=="string"||!label.trim()||label.trim().length>60||/[\\u0000-\\u001f\\u007f]/.test(label)) {
    throw new TypeError("A valid one-time pairing code and device name are required.");
  }
  if(!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>60_000)throw new TypeError("The LAN request timeout is invalid.");
  const body=Buffer.from(JSON.stringify({version:1,pairingCode,label:label.trim()}),"utf8");
  return new Promise((resolve,reject)=>{
    let settled=false;
    const finish=(error,value)=>{if(settled)return;settled=true;if(error)reject(error);else resolve(value);};
    const request=https.request({
      protocol:"https:",hostname:address,port:url.port?Number(url.port):443,
      path:"/v1/pair",method:"POST",rejectUnauthorized:false,
      minVersion:"TLSv1.2",maxVersion:"TLSv1.3",
      headers:{"content-type":"application/json","content-length":String(body.length),"connection":"close"},
      agent:false
    },response=>{
      const chunks=[];let size=0;
      response.on("data",chunk=>{size+=chunk.length;if(size>64*1024){response.destroy(new Error("Pairing response exceeded the safe size limit."));return;}chunks.push(chunk);});
      response.on("error",error=>finish(error));
      response.on("end",()=>{
        let parsed;try{parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return finish(new Error("The shop host returned an invalid pairing response."));}
        if(response.statusCode<200||response.statusCode>=300||parsed.ok!==true)return finish(new Error(parsed.error||"The host rejected this pairing request."));
        if(typeof parsed.deviceCredential!=="string"||!/^[A-Za-z0-9_-]{40,128}$/.test(parsed.deviceCredential)||
           typeof parsed.deviceId!=="string"||typeof parsed.locationId!=="string")return finish(new Error("The host returned an invalid paired-device credential."));
        finish(null,{deviceCredential:parsed.deviceCredential,deviceId:parsed.deviceId,locationId:parsed.locationId,label:parsed.label});
      });
    });
    request.on("error",error=>finish(error));
    request.setTimeout(timeoutMs,()=>request.destroy(new Error("The shop host did not respond in time.")));
    request.on("socket",socket=>socket.once("secureConnect",()=>{
      const peer=socket.getPeerCertificate(true);
      if(!peer?.raw){request.destroy(new Error("The shop host did not provide a TLS certificate."));return;}
      const actual=crypto.createHash("sha256").update(peer.raw).digest("hex");
      if(actual!==pinnedFingerprint){request.destroy(new Error("The shop host certificate fingerprint does not match. Pairing blocked."));return;}
      // Pairing code is transmitted only after the host TLS fingerprint matches.
      request.write(body);request.end();
    }));
  });
}

module.exports = {createLanClient,createLanRequest,normalizeFingerprint,redeemLanPairingCode};
