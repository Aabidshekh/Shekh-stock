"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const ui=fs.readFileSync(path.join(root,"renderer","app-ui.js"),"utf8");

test("Product List keeps location-scoped categories visible even when they contain no products or stock",()=>{
  assert.ok(ui.includes("function catalogCategories(loc=activeLocation)"));
  assert.ok(ui.includes("Object.keys(db.categoryLocations).filter(c=>Array.isArray(db.categoryLocations[c])&&db.categoryLocations[c].includes(loc))"));
  assert.ok(ui.includes("...catalogProducts(loc).map(productCategory)"));
  const start=ui.indexOf("function renderProducts(){");
  const end=ui.indexOf("let sqliteReturnSaleItems",start);
  const render=ui.slice(start,end);
  assert.ok(render.includes("const categories=catalogCategories(loc)"));
  assert.ok(render.includes("const group=allProducts.filter(p=>productCategory(p)===category)"));
  assert.ok(render.includes("return '<button type=\"button\" class=\"product-category-card\""));
  assert.ok(!render.includes("if(group.length)"));
});

test("Product List category and product icons have readable desktop dimensions",()=>{
  assert.ok(html.includes("body.ss-desktop-mode #productList .product-category-card-icon{\n width:52px!important;height:52px!important;min-width:52px!important;flex:0 0 52px!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #productList .product-category-card-icon .product-icon svg{\n width:38px!important;height:38px!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #productList .product-item-icon{\n width:52px!important;height:52px!important;min-width:52px!important;flex:0 0 52px!important;"));
  assert.ok(html.includes("body.ss-desktop-mode #productList .product-item-icon .product-icon svg{\n width:36px!important;height:36px!important;"));
});

test("Product List category tiles retain location-specific search, counts and category selection",()=>{
  for(const id of ["productCategoryGrid","productCategoryCount","productCategoryFilter","productCategoryResults","productRows","productSelectedCount"]) {
    assert.ok(html.includes('id="'+id+'"'),id);
  }
  assert.ok(ui.includes('data-category='));
  assert.ok(ui.includes("function openProductCategory(category)"));
  assert.ok(ui.includes("function backToProductCategories()"));
});
