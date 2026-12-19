const test=require("node:test");
const assert=require("node:assert/strict");
const {createScale}=require("../renderer/dashboard-chart.js");

test("negative profit is plotted below the zero baseline without clipping",()=>{
 const scale=createScale([1200,-450,300]);
 assert.equal(scale.min,-450);
 assert.equal(scale.max,1200);
 assert.ok(scale.y(-450)<=192&&scale.y(-450)>=28);
 assert.ok(scale.y(1200)<=192&&scale.y(1200)>=28);
 assert.ok(scale.y(-450)>scale.zeroY);
 assert.ok(scale.y(1200)<scale.zeroY);
});

test("all-negative profit keeps zero at the top of the visible scale",()=>{
 const scale=createScale([-100,-250,-50]);
 assert.equal(scale.max,0);
 assert.equal(scale.zeroY,28);
 assert.equal(scale.y(-250),192);
});

test("all-positive data retains a zero baseline at the chart bottom",()=>{
 const scale=createScale([0,100,250]);
 assert.equal(scale.min,0);
 assert.equal(scale.zeroY,192);
 assert.equal(scale.y(250),28);
});

test("empty and unverified-only data produces a finite neutral scale",()=>{
 const scale=createScale([null,NaN]);
 assert.equal(scale.min,0);
 assert.equal(scale.max,1);
 assert.ok(Number.isFinite(scale.zeroY));
});
