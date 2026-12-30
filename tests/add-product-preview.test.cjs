"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const ui=fs.readFileSync(path.join(root,"renderer","app-ui.js"),"utf8");

test("Add Product shows a left-side live product icon and identity preview",()=>{
  for(const id of ["addProductIconPreview","addProductPreviewName","addProductPreviewMeta"])assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.includes("add-product-identity-layout"));
  assert.ok(html.includes("add-product-icon-preview"));
  assert.ok(html.includes("grid-template-columns:170px minmax(0,1fr)"));
});

test("Add Product preview follows product name, brand, model, type and selected icon",()=>{
  assert.ok(ui.includes("function syncAddProductPreview()"));
  assert.ok(ui.includes("preview.innerHTML=iconMarkup(icon)"));
  assert.ok(ui.includes('["pName","pBrand","pModel","pCustomIcon"].forEach'));
  assert.ok(ui.includes("syncAddProductPreview();"));
  assert.ok(ui.includes('$("pIcon").value==="custom"'));
});

test("Add Product hides legacy numbered section banners in the desktop reference layout",()=>{
  assert.ok(html.includes("html body.ss-desktop-mode main>section#addProduct.add-product-page .add-product-form-card>form#productForm>.add-product-section-heading"));
  assert.ok(html.includes("display:none!important"));
});
