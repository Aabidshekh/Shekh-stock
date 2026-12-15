const test=require("node:test");
const assert=require("node:assert/strict");
const {createRemoteRateLimiter}=require("../electron/host/lan-https-server.cjs");

test("LAN rate limiter applies an independent fixed window per remote address",()=>{
 let timestamp=1000;
 const limiter=createRemoteRateLimiter({now:()=>timestamp});
 assert.equal(limiter.allow("192.168.1.10",2),true);
 assert.equal(limiter.allow("192.168.1.10",2),true);
 assert.equal(limiter.allow("192.168.1.10",2),false);
 assert.equal(limiter.allow("192.168.1.11",2),true);
 timestamp+=60_000;
 assert.equal(limiter.allow("192.168.1.10",2),true);
});

test("LAN rate limiter caps unique remote-address buckets and fails closed until expiry",()=>{
 let timestamp=5000;
 const limiter=createRemoteRateLimiter({now:()=>timestamp,maxBuckets:2});
 assert.equal(limiter.allow("192.168.1.10",5),true);
 assert.equal(limiter.allow("192.168.1.11",5),true);
 assert.equal(limiter.size,2);
 assert.equal(limiter.allow("192.168.1.12",5),false);
 assert.equal(limiter.size,2);
 timestamp+=60_000;
 assert.equal(limiter.allow("192.168.1.12",5),true);
 assert.equal(limiter.size,1);
});

test("LAN rate limiter rejects invalid addresses and invalid limits without allocating buckets",()=>{
 const limiter=createRemoteRateLimiter({now:()=>1000,maxBuckets:1});
 assert.equal(limiter.allow("",5),false);
 assert.equal(limiter.allow("192.168.1.10",0),false);
 assert.equal(limiter.allow("192.168.1.10",601),false);
 assert.equal(limiter.size,0);
});
