
/* Professional in-app notifications. Native appNotify() dialogs are intentionally replaced. */
(function(){
 const region=document.createElement("div");
 region.id="appToastRegion";
 region.setAttribute("aria-live","polite");
 region.setAttribute("aria-relevant","additions");
 document.body.appendChild(region);
 window.appNotify=function(message){
  const text=String(message??"").trim();
  const lower=text.toLowerCase();
  const rules=[
   [/sale saved successfully/,"success","Sale saved"],
   [/product saved|product details have been updated/,"success","Product saved"],
   [/stock added|purchase recorded|stock adjustment saved/,"success","Stock updated"],
   [/supplier payment recorded/,"success","Payment saved"],
   [/supplier saved/,"success","Supplier saved"],
   [/return saved successfully|purchase return saved/,"success","Return saved"],
   [/damage recorded/,"success","Damage recorded"],
   [/stock out completed successfully/,"success","Stock removed"],
   [/transfer completed successfully|transferred from/,"success","Transfer complete"],
   [/backup restored/,"success","Backup restored"],
   [/generated and saved/,"success","Barcode created"],
   [/has been deleted/,"success","Deleted successfully"],
   [/has been added successfully/,"success","Location added"],
   [/remaining quantity marked as total loss/,"success","Loss recorded"],
   [/gst rate.*(missing|required)|select a gst rate/,"error","Select GST rate"],
   [/shop's gstin|gstin.*required/,"error","Add shop GSTIN"],
   [/customer state/,"error","Select customer state"],
   [/state code in the shop gstin/,"error","Check shop GSTIN"],
   [/valid gst rate|gst rate must/,"error","Enter valid GST rate"],
   [/valid.*gstin|gstin must/,"error","Check GSTIN"],
   [/staff name required|enter staff name/,"error","Enter staff name"],
   [/duplicate imei|already in usable stock/,"error","IMEI already exists"],
   [/imei.*15 digits|valid 15-digit imei|enter imei/,"error","Check IMEI"],
   [/imei.*not available|no available imei|imei not found|not found in sales history/,"error","IMEI not found"],
   [/quantity exceeds|not enough stock|insufficient stock|stock.*not enough/,"error","Not enough stock"],
   [/valid quantity|quantity.*between|enter.*quantity/,"error","Check quantity"],
   [/sale price/,"error","Check sale price"],
   [/purchase price|replacement cost/,"error","Check purchase price"],
   [/discount cannot/,"error","Check discount"],
   [/barcode.*not found|barcode is missing/,"error","Barcode not found"],
   [/barcode already exists|already assigned/,"error","Barcode already exists"],
   [/select.*product|product.*not found|add a product first/,"error","Select a product"],
   [/select.*shop|different locations|destination shop/,"error","Select a shop"],
   [/supplier.*required|supplier name required/,"error","Enter supplier name"],
   [/category.*required|select or enter a category|enter a category/,"error","Select a category"],
   [/backup.*(valid|read)|not a valid.*backup/,"error","Invalid backup file"],
   [/select a backup/,"error","Choose backup file"],
   [/pop-ups|popups/,"warning","Allow pop-ups to print"],
   [/low stock|running low|below minimum/,"warning","Low stock warning"],
   [/no pending quantity/,"info","Nothing pending"],
   [/no categories/,"info","No categories available"],
   [/cannot be removed|cannot be deleted|cannot be deleted/,"error","Cannot delete this item"],
   [/transaction history|history and cannot/,"error","Item has transaction history"],
   [/location already exists/,"error","Location already exists"],
   [/complete all required fields/,"error","Complete required fields"],
   [/select or scan an available batch|batch barcode not found/,"error","Select a valid batch"],
   [/selected batch.*(only|insufficient|no longer)/,"error","Check selected batch"],
   [/copy count|maximum 500 labels/,"error","Check label quantity"],
   [/backup/,"info","Backup notice"]
  ];
  let type="info",shortText="Please check the details";
  for(const [pattern,kind,label] of rules){if(pattern.test(lower)){type=kind;shortText=label;break;}}
  if(shortText==="Please check the details"){
   if(/successfully|saved|completed|recorded|added/.test(lower)){type="success";shortText="Completed successfully";}
   else if(/invalid|failed|cannot|not found|missing|must be|please enter|please select|exceed/.test(lower)){type="error";shortText="Please check the details";}
   else if(text.length<=30)shortText=text;
  }
  const toast=document.createElement("div");
  toast.className="app-toast "+type;
  toast.setAttribute("role",type==="error"?"alert":"status");
  const icon=document.createElement("span");
  icon.className="app-toast-icon";
  icon.setAttribute("aria-hidden","true");
  icon.textContent=type==="error"?"×":type==="success"?"✓":type==="warning"?"!":"i";
  const content=document.createElement("span");
  content.className="app-toast-content";
  const heading=document.createElement("strong");
  heading.className="app-toast-title";
  heading.textContent=type==="success"?"Completed":type==="error"?"Action required":type==="warning"?"Low Stock Alert":"Information";
  const body=document.createElement("span");
  body.className="app-toast-message";
  body.textContent=shortText;
  content.append(heading,body);
  const close=document.createElement("button");
  close.type="button";
  close.className="app-toast-close";
  close.setAttribute("aria-label","Dismiss notification");
  close.textContent="×";
  close.addEventListener("click",()=>toast.remove());
  toast.append(icon,content,close);
  region.appendChild(toast);
  while(region.children.length>3)region.firstElementChild.remove();
  const duration=(type==="error"||type==="warning")?5000:3200;
  window.setTimeout(()=>{if(toast.isConnected)toast.remove();},duration);
 };
})();

const SHEKH_DEMO_MODE=new URLSearchParams(window.location.search).get("demo")==="1";
window.SHEKH_DEMO_MODE=SHEKH_DEMO_MODE;
const KEY="shekh-stock-v3";
const ACTIVE_LOCATION_KEY="shekh-stock-active-location";
let db;
try{db=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!db)db={products:[],devices:[],accessories:[],transfers:[],stockOuts:[],sales:[]};
let locations=Array.isArray(db.locations)?db.locations.slice():["Main Godown","Shop 1"];
if(!locations.length)locations=["Main Godown","Shop 1"];
db.locationTypes=db.locationTypes||{};
if(!locations.some(x=>db.locationTypes[x]==="godown")){if(!locations.includes("Main Godown"))locations.unshift("Main Godown");db.locationTypes["Main Godown"]="godown";}
if(!locations.some(x=>db.locationTypes[x]==="shop")){if(!locations.includes("Shop 1"))locations.push("Shop 1");db.locationTypes["Shop 1"]="shop";}
locations.forEach(name=>{if(!db.locationTypes[name])db.locationTypes[name]=/godown/i.test(name)?"godown":"shop";});
db.locations=locations;
let activeLocation=localStorage.getItem(ACTIVE_LOCATION_KEY)||locations.find(x=>db.locationTypes[x]==="shop")||locations[0];
if(!locations.includes(activeLocation))activeLocation=locations.find(x=>db.locationTypes[x]==="shop")||locations[0];
if(!Array.isArray(db.stockOuts))db.stockOuts=[];
if(!Array.isArray(db.sales))db.sales=[];
if(!Array.isArray(db.returns))db.returns=[];
if(!Array.isArray(db.damages))db.damages=[];
if(!Array.isArray(db.adjustments))db.adjustments=[];
if(!Array.isArray(db.purchases))db.purchases=[];
if(!Array.isArray(db.suppliers))db.suppliers=[];
if(!Array.isArray(db.supplierPayments))db.supplierPayments=[];
if(!Array.isArray(db.purchaseReturns))db.purchaseReturns=[];
if(!Array.isArray(db.batches))db.batches=[];
if(!Array.isArray(db.devices))db.devices=[];
if(!Array.isArray(db.accessories))db.accessories=[];
let saleCart=[];
const $=id=>document.getElementById(id);
const save=()=>localStorage.setItem(KEY,JSON.stringify(db));
// Normalized SQLite catalog bridge. Legacy UI state remains a compatibility cache;
// every newly created location/product/opening-stock entry is also committed to SQLite.
async function ensureSqliteLocation(name,type,gstin=""){
 const token=window.shekhDesktopSession?.token;
 if(!token)throw new Error("Please sign in again.");
 let rows=await window.shekhDesktop.getLocations({token});
 let found=rows.find(x=>x.name.toLowerCase()===String(name).toLowerCase());
 if(found){
  if(found.type!==type)throw new Error("This location already exists in SQLite with a different type.");
  if(gstin&&found.gstin!==gstin)await window.shekhDesktop.updateLocationGstin({token,locationId:found.id,gstin});
  return found.id;
 }
 const created=await window.shekhDesktop.createLocation({token,location:{name,type,gstin}});
 return created.id;
}
let sqliteCatalogRefreshPromise=null;
async function refreshSqliteCatalogCache(){
 const token=window.shekhDesktopSession?.token;
 if(!token||window.shekhDesktopSession?.role!=="owner"||!window.shekhDesktop?.getBatchInventoryOverview)return false;
 if(sqliteCatalogRefreshPromise){
  const pendingRefresh=sqliteCatalogRefreshPromise;
  try{await pendingRefresh;}catch{}
  if(sqliteCatalogRefreshPromise===pendingRefresh)sqliteCatalogRefreshPromise=null;
 }
 const refreshPromise=(async()=>{
  const [products,sqliteLocations,snapshot]=await Promise.all([window.shekhDesktop.getProducts({token}),window.shekhDesktop.getLocations({token}),window.shekhDesktop.getBatchInventoryOverview({token})]);
  window.__lastSqliteRefreshSnapshotBatchCount=(snapshot.batches||[]).length;
  window.__lastSqliteRefreshSnapshotStockInCount=(snapshot.batches||[]).filter(batch=>batch.batch_number==="MANUAL-STOCK-IN").length;
  const oldBySqliteId=new Map((db.products||[]).map(p=>[p.sqliteId||p.id,p]));
  const locationById=new Map(sqliteLocations.map(l=>[l.id,l]));
  const scopesByProduct=new Map();
  (snapshot.scopes||[]).forEach(scope=>{if(!scopesByProduct.has(scope.product_id))scopesByProduct.set(scope.product_id,[]);const location=locationById.get(scope.location_id);if(location)scopesByProduct.get(scope.product_id).push(location.name);});
  const nextProducts=products.map(p=>{
   const old=oldBySqliteId.get(p.id),catalogLocations=scopesByProduct.get(p.id)||sqliteLocations.map(l=>l.name);
   return {...old,id:old?.id||p.id,sqliteId:p.id,sku:p.sku||"",name:p.name,brand:p.brand||"",model:p.model||"",category:p.category||"",type:p.product_type,barcode:p.barcode||"",purchasePrice:Number(p.purchase_price_minor||0)/100,salePrice:Number(p.selling_price_minor||0)/100,gstRate:Number(p.gst_percent||0),minStock:Number(p.low_stock_limit||0),icon:p.icon||old?.icon||(p.product_type==="mobile"?"smartphone":"box"),hsn:p.hsn_code||old?.hsn||"",saleTaxType:p.sale_tax_type||old?.saleTaxType||"exclusive",catalogLocations,createdLocation:catalogLocations[0]||sqliteLocations[0]?.name||""};
  });
  const localIdBySqliteId=new Map(nextProducts.map(p=>[p.sqliteId,p.id]));
  const nextBatches=(snapshot.batches||[]).map(b=>({id:b.id,productId:localIdBySqliteId.get(b.product_id)||b.product_id,location:b.location_name,qty:Number(b.quantity_remaining||0),unitCost:Number(b.unit_cost_minor||0)/100,sellingPrice:Number(b.unit_selling_price_minor||0)/100,costVerified:Number(b.unit_cost_minor||0)>0,barcode:b.barcode||"",source:b.batch_number||b.supplier_name||"SQLite batch",createdAt:b.received_at,sqliteId:b.id}));
  const accessoryMap=new Map();
  nextBatches.forEach(b=>{const p=nextProducts.find(x=>x.id===b.productId);if(!p||p.type==="mobile")return;const key=b.productId+"|"+b.location;const row=accessoryMap.get(key)||{productId:b.productId,location:b.location,qty:0};row.qty+=b.qty;accessoryMap.set(key,row);});
  db.products=nextProducts;db.batches=nextBatches;db.accessories=[...accessoryMap.values()];
  db.devices=(snapshot.devices||[]).map(d=>({id:d.id,productId:localIdBySqliteId.get(d.product_id)||d.product_id,imei:d.imei,location:d.location_name,batchId:d.batch_id,status:d.status,unitCost:Number(d.purchase_price_minor||0)/100,costVerified:Number(d.purchase_price_minor||0)>0}));
  if(sqliteLocations.length){locations=sqliteLocations.map(l=>l.name);db.locations=locations.slice();db.locationTypes=Object.fromEntries(sqliteLocations.map(l=>[l.name,l.type]));db.gstNumbers=Object.fromEntries(sqliteLocations.map(l=>[l.name,l.gstin||""]));if(!locations.includes(activeLocation))activeLocation=locations.find(name=>db.locationTypes[name]==="shop")||locations[0];}
  const previousCategoryLocations=db.categoryLocations&&typeof db.categoryLocations==="object"?db.categoryLocations:{};
  const categoryLocations={};
  const addCategoryLocation=(category,location)=>{
   if(!category||!locations.includes(location))return;
   if(!Array.isArray(categoryLocations[category]))categoryLocations[category]=[];
   if(!categoryLocations[category].includes(location))categoryLocations[category].push(location);
  };
  nextProducts.forEach(p=>(p.catalogLocations||[]).forEach(location=>addCategoryLocation(p.category,location)));
  for(const [category,scopedLocations] of Object.entries(previousCategoryLocations)){
   for(const location of Array.isArray(scopedLocations)?scopedLocations:[]){
    const hasProductInScope=nextProducts.some(p=>p.category===category&&(p.catalogLocations||[]).includes(location));
    if(!hasProductInScope)addCategoryLocation(category,location);
   }
  }
  const categoryPairs=Object.entries(categoryLocations).flatMap(([name,scopedNames])=>scopedNames.map(locationName=>{
   const match=sqliteLocations.find(location=>location.name===locationName);
   return match?{locationId:match.id,name}:null;
  }).filter(Boolean));
  await window.shekhDesktop.syncCatalogCategories({token,categories:categoryPairs});
  const persistedCategories=await window.shekhDesktop.listCatalogCategories({token});
  const normalizedCategoryLocations={};
  persistedCategories.forEach(category=>{
   const location=locationById.get(category.location_id);
   if(!location)return;
   if(!Array.isArray(normalizedCategoryLocations[category.name]))normalizedCategoryLocations[category.name]=[];
   if(!normalizedCategoryLocations[category.name].includes(location.name))normalizedCategoryLocations[category.name].push(location.name);
  });
  db.categoryLocations=normalizedCategoryLocations;
  db.categories=[...new Set([...nextProducts.map(p=>p.category).filter(Boolean),...Object.keys(normalizedCategoryLocations)])];
  save();return true;
 })();
 sqliteCatalogRefreshPromise=refreshPromise;
 try{return await refreshPromise;}finally{if(sqliteCatalogRefreshPromise===refreshPromise)sqliteCatalogRefreshPromise=null;}
}

async function createSqliteProductRecord(p,locationName,opening){
 const token=window.shekhDesktopSession?.token;
 const locationId=await ensureSqliteLocation(locationName,db.locationTypes[locationName]||"shop");
 const result=await window.shekhDesktop.createProductWithOpeningStock({token,locationId,product:{
  name:p.name,brand:p.brand,model:p.model,category:p.category,productType:p.type,
  barcode:p.barcode,icon:p.icon||"box",hsnCode:p.hsn||"",saleTaxType:p.saleTaxType||"exclusive",sellingPriceMinor:Math.round(Number(p.salePrice||0)*100),
  purchasePriceMinor:Math.round(Number(p.purchasePrice||0)*100),gstPercent:Number(p.gstRate??0),
  lowStockLimit:Number(p.minStock||0)
 },openingStock:opening});
 p.sqliteId=result.product.id;p.sqliteLocationId=locationId;
 return result.product;
}
let barcodeSeed=Date.now();
db.products.forEach(p=>{if(p.type==="accessory"&&!p.category&&p.model){p.category=p.model;p.model="";}if(p.type==="mobile"&&!p.category)p.category="Mobile";if(p.type==="accessory"&&!p.barcode){let candidate;do{candidate="SHK"+String(barcodeSeed++).slice(-10);}while(db.products.some(x=>x!==p&&x.barcode===candidate));p.barcode=candidate;}});
const defaultCategories=["Mobile","Charger","Earphone","Cable","Cover","Tempered Glass","Battery","Power Bank","Speaker","Watch","Other Accessories"];
if(!Array.isArray(db.categories))db.categories=[];
db.categories=[...new Set([...defaultCategories,...db.categories,...db.products.map(p=>String(p.category||"Uncategorized"))].map(x=>String(x||"").trim()).filter(Boolean))];
// Catalog visibility is location-specific. Existing products are mapped to locations where they already have stock.
if(!db.catalogScopeMigrationV1){
  db.products.forEach(p=>{
    if(Array.isArray(p.catalogLocations)&&p.catalogLocations.length)return;
    const stocked=[...new Set([...db.devices.filter(d=>d.productId===p.id).map(d=>d.location),...db.accessories.filter(a=>a.productId===p.id&&Number(a.qty)>0).map(a=>a.location)])];
    p.catalogLocations=stocked.length?stocked.slice():[activeLocation];
    p.createdLocation=p.createdLocation||p.catalogLocations[0];
  });
  db.catalogScopeMigrationV1=true;
}
if(!db.categoryLocations||typeof db.categoryLocations!=="object")db.categoryLocations={};
db.products.forEach(p=>{
  const cat=String(p.category||"Uncategorized");
  if(!Array.isArray(db.categoryLocations[cat]))db.categoryLocations[cat]=[];
  (p.catalogLocations||[p.createdLocation||activeLocation]).forEach(loc=>{if(!db.categoryLocations[cat].includes(loc))db.categoryLocations[cat].push(loc);});
});
const defaultCategoryNames=new Set(defaultCategories);
function catalogProductVisible(p,loc=activeLocation){return (Array.isArray(p.catalogLocations)?p.catalogLocations:[p.createdLocation||loc]).includes(loc);}
function catalogProducts(loc=activeLocation){return db.products.filter(p=>catalogProductVisible(p,loc));}
if(!db.defaultCategoryScopeMigrationV1){
  defaultCategories.forEach(category=>{
    if(!Array.isArray(db.categoryLocations[category]))db.categoryLocations[category]=[];
    locations.forEach(loc=>{if(!db.categoryLocations[category].includes(loc))db.categoryLocations[category].push(loc);});
  });
  db.defaultCategoryScopeMigrationV1=true;
}
function catalogCategories(loc=activeLocation){return [...new Set([...Object.keys(db.categoryLocations).filter(c=>Array.isArray(db.categoryLocations[c])&&db.categoryLocations[c].includes(loc)),...catalogProducts(loc).map(productCategory)])].sort((a,b)=>a.localeCompare(b));}
// One-time migration: preserve current stock totals while recording legacy cost confidence.
if(!db.batchMigrationV1){
  db.devices.forEach(d=>{
    if(d.batchId&&db.batches.some(b=>b.id===d.batchId))return;
    const p=db.products.find(x=>x.id===d.productId),cost=p&&p.purchasePrice!=null&&p.purchasePrice!==""&&Number(p.purchasePrice)>0?Number(p.purchasePrice):null;
    const batch={id:crypto.randomUUID(),productId:d.productId,location:d.location,qty:1,unitCost:cost,sellingPrice:p&&Number(p.salePrice)>0?Number(p.salePrice):null,source:"legacy",costVerified:cost!==null,barcode:d.imei,createdAt:new Date().toISOString(),legacy:true};
    db.batches.push(batch);d.batchId=batch.id;d.unitCost=cost;d.costVerified=cost!==null;
  });
  db.accessories.forEach(a=>{
    const qty=Number(a.qty||0);if(qty<=0)return;
    const p=db.products.find(x=>x.id===a.productId),cost=p&&p.purchasePrice!=null&&p.purchasePrice!==""&&Number(p.purchasePrice)>0?Number(p.purchasePrice):null;
    const batch={id:crypto.randomUUID(),productId:a.productId,location:a.location,qty,unitCost:cost,sellingPrice:p&&Number(p.salePrice)>0?Number(p.salePrice):null,source:"legacy",costVerified:cost!==null,barcode:"SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase(),createdAt:new Date().toISOString(),legacy:true};
    db.batches.push(batch);a.batchIds=[...(a.batchIds||[]),batch.id];
  });
  db.batchMigrationV1=true;
}
if(!db.batchSellingPriceMigrationV1){
 db.batches.forEach(batch=>{if(batch.sellingPrice==null){const p=db.products.find(x=>x.id===batch.productId),price=Number(p?.salePrice);batch.sellingPrice=Number.isFinite(price)&&price>0?price:null;}});
 db.devices.forEach(device=>{if(device.sellingPrice==null){const p=db.products.find(x=>x.id===device.productId),price=Number(p?.salePrice);device.sellingPrice=Number.isFinite(price)&&price>0?price:null;}});
 db.batchSellingPriceMigrationV1=true;
}
save();
const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const product=id=>db.products.find(p=>p.id===id);
const pname=p=>[p.brand,p.name,p.model].filter(Boolean).join(" ");
const productCategory=p=>(p&&p.category?String(p.category):"Uncategorized");
let expandedProductCategories=new Set();
let productCategoryExpansionInitialized=false;
let categoryFilterInitialized=false;
function iconMarkup(value){
const aliases={"📱":"phone","🔌":"charger","🎧":"earbuds","🔋":"battery","📦":"box","🛡️":"case","⌚":"watch","💻":"laptop","🔧":"parts","🎮":"gadget"};
const key=aliases[value]||value||"box";
const paths={
phone:'<rect x="7" y="2.8" width="10" height="18.4" rx="2.1"/><path d="M10 5.5h4M11 18.2h2"/>',
charger:'<rect x="7" y="8" width="10" height="10" rx="2"/><path d="M10 8V4m4 4V4M12 11l-1.5 3H13l-1 2"/>',
earbuds:'<path d="M5 12V8a3 3 0 0 1 6 0v4H8v-2"/><path d="M19 12V8a3 3 0 0 0-6 0v4h3v-2"/><path d="M8 12v5a2 2 0 0 0 2 2h1m3-7v5a2 2 0 0 1-2 2h-1"/>',
battery:'<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2m-4 3-2 4h3l-1 3 4-5h-3l1-2"/>',
box:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12v9"/>',
case:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9 6h6m-3 12h.01"/>',
watch:'<rect x="6" y="7" width="12" height="10" rx="3"/><path d="M9 7V3h6v4m-6 10v4h6v-4"/>',
laptop:'<rect x="5" y="4" width="14" height="11" rx="1.5"/><path d="M3 19h18l-2-4H5l-2 4Z"/>',
parts:'<path d="M9 3h6v4H9zM5 9h4v6H5zM15 9h4v6h-4zM9 17h6v4H9z"/><path d="M12 7v2m-3 3h6m-3 3v2"/>',
gadget:'<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M8 12h4m-2-2v4m5-2h.01m2 0h.01"/>'
};
return paths[key]?'<span class="product-icon" aria-hidden="true"><svg viewBox="0 0 24 24">'+paths[key]+'</svg></span>':'<span class="product-icon product-icon-custom" aria-hidden="true">'+esc(value||"📦")+'</span>';
}
const now=()=>new Date().toISOString();
function localDateKey(value,precision=10){const raw=typeof value==="string"?value.trim():"";if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw.slice(0,precision);const d=value instanceof Date?value:new Date(value);if(!Number.isFinite(d.getTime()))return String(value||"").slice(0,precision);const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d),part=type=>parts.find(x=>x.type===type)?.value||"";const y=part("year"),m=part("month"),day=part("day");return precision===7?y+"-"+m:y+"-"+m+"-"+day;}
const date=d=>new Date(d).toLocaleString();
function toggleSidebar(){document.body.classList.toggle("sidebar-collapsed");}
function globalSearchGo(){const q=($("globalSearch").value||"").trim().toLowerCase();if(!q)return;const p=db.products.find(x=>(pname(x)+" "+(x.barcode||"")+" "+(x.brand||"")+" "+(x.model||"")).toLowerCase().includes(q));const d=db.devices.find(x=>String(x.imei||"").toLowerCase().includes(q));if(p||d){show("productList");$("productSearch").value=q;renderProducts();return;}const sale=db.sales.find(x=>String(x.invoiceNo||"").toLowerCase().includes(q));if(sale){show("salesHistory");return;}appNotify("No matching product, IMEI or invoice was found in this location.");}
let dashboardRange="today";
let salesHistoryDateFilter="";
let salesHistoryFromDate="",salesHistoryToDate="";
function setDashboardRange(button,range){dashboardRange=range;document.querySelectorAll(".date-filter").forEach(x=>x.classList.toggle("active",x===button));renderDashboardSummary();}
function applyDashboardDate(){
 const input=$("dashboardDateLookup"),raw=String(input?.value||"").trim();
 if(!raw)return appNotify("Please enter a date as DD-MM-YY.");
 let selected="";
 const match=raw.match(/^(\d{2})[-/.](\d{2})[-/.](\d{2}|\d{4})$/);
 if(match){
  const day=Number(match[1]),month=Number(match[2]),year=match[3].length===2?(Number(match[3])>=70?1900:2000)+Number(match[3]):Number(match[3]);
  const check=new Date(Date.UTC(year,month-1,day));
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return appNotify("Please enter a valid date as DD-MM-YY.");
  selected=String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");
 }else if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){
  const [year,month,day]=raw.split("-").map(Number),check=new Date(Date.UTC(year,month-1,day));
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return appNotify("Please enter a valid date as DD-MM-YY.");
  selected=raw;
 }else return appNotify("Please enter a date as DD-MM-YY.");
 salesHistoryDateFilter=selected;
 show("salesHistory");
 renderSalesHistory();
 const info=$("salesDateFilterInfo");
 if(info)info.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function applySalesHistoryRange(){const from=String($("salesHistoryFrom")?.value||"").trim(),to=String($("salesHistoryTo")?.value||"").trim();if(!from&&!to)return appNotify("Choose a From Date or To Date.");if(from&&to&&from>to)return appNotify("From Date cannot be later than To Date.");salesHistoryDateFilter="";salesHistoryFromDate=from;salesHistoryToDate=to;renderSalesHistory();}
function clearSalesHistoryRange(){salesHistoryFromDate="";salesHistoryToDate="";if($("salesHistoryFrom"))$("salesHistoryFrom").value="";if($("salesHistoryTo"))$("salesHistoryTo").value="";renderSalesHistory();}
function clearSalesDateFilter(){salesHistoryDateFilter="";salesHistoryFromDate="";salesHistoryToDate="";if($("dashboardDateLookup"))$("dashboardDateLookup").value="";if($("salesHistoryFrom"))$("salesHistoryFrom").value="";if($("salesHistoryTo"))$("salesHistoryTo").value="";renderSalesHistory();}
function renderDashboardSummary(){
 if(document.body.classList.contains("ss-desktop-mode")&&window.shekhDesktopSession?.token){
  for(const id of ["dashTodaySales","dashTotalStock","dashStockValue","dashTodayProfit","analyticsPurchaseValue","analyticsSellingValue","analyticsPotentialProfit","donutTotal"]){if($(id))$(id).textContent="—";}
  if($("dashboardSubline"))$("dashboardSubline").textContent="Loading business summary…";
  if($("dashboardDate"))$("dashboardDate").textContent="";
  if($("stockLocationLegend"))$("stockLocationLegend").innerHTML="";
  if($("dashboardStockHead"))$("dashboardStockHead").innerHTML="";
  if($("dashboardStockRows"))$("dashboardStockRows").innerHTML="";
  if($("lowStockRows"))$("lowStockRows").innerHTML="";
  if($("dashboardTopProducts"))$("dashboardTopProducts").innerHTML="";
  if($("dashboardRecentTransactions"))$("dashboardRecentTransactions").innerHTML="";
  if($("salesProfitChart"))$("salesProfitChart").innerHTML="";
  void refreshNormalizedDashboardSummary();
  return;
 }
 const today=new Date(),day=localDateKey(today),[todayYear,todayMonth,todayDay]=day.split("-").map(Number);
 const todayUtc=new Date(Date.UTC(todayYear,todayMonth-1,todayDay)),weekOffset=(todayUtc.getUTCDay()+6)%7;
 const weekStart=new Date(Date.UTC(todayYear,todayMonth-1,todayDay-weekOffset)).toISOString().slice(0,10);
 const rangeStart=dashboardRange==="today"?day:dashboardRange==="week"?weekStart:dashboardRange==="month"?day.slice(0,7)+"-01":todayYear+"-01-01";
 const rangeSales=db.sales.filter(s=>{const saleDay=localDateKey(s.at);return saleDay>=rangeStart&&saleDay<=day&&locationVisible(s.location);});
 const total=rangeSales.reduce((n,s)=>n+Number(s.total||0),0);
 const saleProfit=s=>{
  const items=s.items||[];if(!items.length)return null;
  let cogs=0;
  for(const item of items){
   if(item.costVerified===true&&item.costOfGoodsSold!=null){cogs+=Number(item.costOfGoodsSold);continue;}
   const p=product(item.productId),fallback=Number(p?.purchasePrice);
   if(!(fallback>0))return null;
   const layers=item.costLayers||item.batchAllocations||[];
   if(layers.length){for(const layer of layers){const qty=Number(layer.qty||0),unit=Number(layer.unitCost);cogs+=qty>0&&layer.costVerified===true&&unit>0?qty*unit:qty*fallback;}}
   else cogs+=Number(item.qty||1)*fallback;
  }
  return Number(s.subtotal??items.reduce((a,i)=>a+Number(i.amount||0),0))-Number(s.discount||0)-cogs;
 };
 const profit=rangeSales.map(saleProfit).filter(v=>v!==null).reduce((n,v)=>n+v,0);
 const rangeTitle=dashboardRange==="today"?"Today's":dashboardRange==="week"?"This Week's":dashboardRange==="month"?"This Month's":"This Year's";
 const salesLabel=document.querySelector(".kpi-sales small"),profitLabel=document.querySelector(".kpi-profit small"),profitNote=document.querySelector(".kpi-profit em");
 if(salesLabel)salesLabel.textContent=rangeTitle+" Sales";
 if(profitLabel)profitLabel.textContent=rangeTitle+" Profit";
 if(profitNote)profitNote.textContent="Based on available purchase costs";
 const locs=scopedLocations(),qty=locs.reduce((n,l)=>n+db.devices.filter(d=>d.location===l).length+db.accessories.filter(a=>a.location===l).reduce((a,x)=>a+Number(x.qty||0),0),0),purchase=locs.reduce((n,l)=>n+getLocationValuation(l).purchase,0),selling=locs.reduce((n,l)=>n+getLocationValuation(l).selling,0);
 $("dashTodaySales").textContent=formatMoney(total);$("dashTotalStock").textContent=qty.toLocaleString("en-IN");$("dashStockValue").textContent=formatMoney(purchase);$("dashTodayProfit").textContent=formatMoney(profit);
 $("dashboardSubline").textContent=activeLocation+" • "+today.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short",year:"numeric"});$("dashboardDate").textContent=today.toLocaleDateString("en-IN",{weekday:"short",day:"2-digit",month:"short",year:"numeric"});
 if($("analyticsPurchaseValue"))$("analyticsPurchaseValue").textContent=formatMoney(purchase);if($("analyticsSellingValue"))$("analyticsSellingValue").textContent=formatMoney(selling);if($("analyticsPotentialProfit"))$("analyticsPotentialProfit").textContent=formatMoney(selling-purchase);
 const palette=["#9b36ec","#1685f7","#16bd58","#ffad22","#ef4e91","#10b8b1"],locData=locs.map(name=>({name,qty:db.devices.filter(d=>d.location===name).length+db.accessories.filter(a=>a.location===name).reduce((n,x)=>n+Number(x.qty||0),0)})),sum=locData.reduce((n,x)=>n+x.qty,0);
 if($("donutTotal"))$("donutTotal").textContent=sum.toLocaleString("en-IN");
 if($("stockLocationDonut")){let deg=0;const stops=locData.map((x,i)=>{const span=sum?x.qty/sum*360:0,v=palette[i%palette.length]+" "+deg+"deg "+(deg+span)+"deg";deg+=span;return v;});$("stockLocationDonut").style.background=sum?"conic-gradient("+stops.join(",")+")":"conic-gradient(#e9e1f4 0deg 360deg)";$("stockLocationDonut").style.border=sum?"0":"1px solid #e4d9f4";}
 if($("stockLocationLegend"))$("stockLocationLegend").innerHTML=locData.map((x,i)=>'<div><i style="background:'+palette[i%palette.length]+'"></i><span>'+esc(x.name)+'</span><strong>'+x.qty.toLocaleString("en-IN")+(sum?" ("+Math.round(x.qty/sum*100)+"%)":"")+'</strong></div>').join("")||'<p class="muted">No stock locations</p>';
 const labels=[],sv=[],pv=[];
 const chartDays=dashboardRange==="today"?1:dashboardRange==="month"?todayDay:dashboardRange==="year"?todayMonth:weekOffset+1;
 for(let n=chartDays-1;n>=0;n--){
  const d=dashboardRange==="year"?new Date(Date.UTC(todayYear,todayMonth-1-n,1)):new Date(Date.UTC(todayYear,todayMonth-1,todayDay-n));
  const key=dashboardRange==="year"?d.toISOString().slice(0,7):d.toISOString().slice(0,10);
  const group=db.sales.filter(x=>localDateKey(x.at,dashboardRange==="year"?7:10)===key&&locationVisible(x.location));
  labels.push(dashboardRange==="year"?d.toLocaleDateString("en-IN",{month:"short",year:"2-digit",timeZone:"UTC"}):d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",timeZone:"UTC"}));
  sv.push(group.reduce((a,x)=>a+Number(x.total||0),0));
  pv.push(group.map(saleProfit).filter(v=>v!==null).reduce((a,v)=>a+v,0));
 }
 const max=Math.max(1,...sv,...pv),W=640,H=220,pad=38,step=(W-pad*2)/Math.max(1,labels.length-1),pts=arr=>arr.map((v,i)=>(pad+i*step)+","+(H-28-v/max*(H-58))).join(" ");
 if($("salesProfitChart"))$("salesProfitChart").innerHTML='<svg viewBox="0 0 '+W+' '+H+'"><defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a33cf0" stop-opacity=".28"/><stop offset="1" stop-color="#a33cf0" stop-opacity="0"/></linearGradient></defs>'+[0,1,2,3,4].map(i=>'<line x1="'+pad+'" x2="'+(W-pad)+'" y1="'+(H-28-i*(H-58)/4)+'" y2="'+(H-28-i*(H-58)/4)+'" stroke="#ece8f5"/>').join("")+'<polygon points="'+pad+","+(H-28)+" "+pts(sv)+" "+(W-pad)+","+(H-28)+'" fill="url(#salesFill)"/><polyline points="'+pts(sv)+'" fill="none" stroke="#9634ec" stroke-width="4" stroke-linecap="round"/><polyline points="'+pts(pv)+'" fill="none" stroke="#18b94c" stroke-width="4" stroke-linecap="round"/>'+sv.map((v,i)=>'<circle cx="'+(pad+i*step)+'" cy="'+(H-28-v/max*(H-58))+'" r="4" fill="#fff" stroke="#9634ec" stroke-width="3"/><text x="'+(pad+i*step)+'" y="'+Math.max(12,H-40-v/max*(H-58))+'" text-anchor="middle" font-size="10" font-weight="600" fill="#6f36a8">'+(v>0?formatMoney(v):"")+'</text>').join("")+labels.map((x,i)=>'<text x="'+(pad+i*step)+'" y="'+(H-6)+'" text-anchor="middle" font-size="11" fill="#77718f">'+x+'</text>').join("")+'</svg>';
 if(!sv.some(v=>v>0)&&$("salesProfitChart"))$("salesProfitChart").insertAdjacentHTML("beforeend",'<div class="dashboard-empty-state">Sales and profit trend will appear here after transactions are recorded.</div>');
 const month=localDateKey(today,7),monthly=db.sales.filter(x=>localDateKey(x.at,7)===month&&locationVisible(x.location)),tops={};monthly.forEach(s=>(s.items||[]).forEach(it=>{const k=it.productId||it.name||"unknown",p=product(it.productId)||{};if(!tops[k])tops[k]={name:pname(p)||it.name||"Product",qty:0,value:0};tops[k].qty+=Number(it.qty||1);tops[k].value+=Number(it.amount||it.total||0);}));
 const top=Object.values(tops).sort((a,b)=>b.qty-a.qty).slice(0,5);if($("dashboardTopProducts"))$("dashboardTopProducts").innerHTML=top.length?'<div class="tablewrap"><table><thead><tr><th>#</th><th>Product</th><th>Sold</th><th>Sales Value</th></tr></thead><tbody>'+top.map((x,i)=>'<tr><td><span class="rank-badge rank-'+i+'">'+(i+1)+'</span></td><td>'+esc(x.name)+'</td><td>'+x.qty+'</td><td>'+formatMoney(x.value)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">No sales recorded this month yet.</p>';
 const recent=[...db.sales.map(x=>({type:"Sale",detail:(x.items||[]).map(i=>pname(product(i.productId)||{})||i.name).slice(0,1).join("")||x.invoiceNo,qty:(x.items||[]).reduce((n,i)=>n+Number(i.qty||1),0),amount:Number(x.total||0),at:x.at})),...db.purchases.map(x=>({type:"Purchase",detail:x.supplier||x.invoiceNo||"Purchase",qty:0,amount:Number(x.total||0),at:x.at})),...db.transfers.map(x=>({type:"Transfer",detail:pname(product(x.productId)||{})+" · "+x.from+" → "+x.to,qty:Number(x.qty||1),amount:0,at:x.at}))].filter(x=>x.at).sort((a,b)=>new Date(b.at)-new Date(a.at)).slice(0,5);
 if($("dashboardRecentTransactions"))$("dashboardRecentTransactions").innerHTML=recent.length?'<div class="tablewrap"><table><thead><tr><th>Type</th><th>Details</th><th>Qty</th><th>Amount</th></tr></thead><tbody>'+recent.map(x=>'<tr><td><span class="transaction-tag '+x.type.toLowerCase()+'">'+x.type+'</span></td><td>'+esc(x.detail)+'</td><td>'+x.qty+'</td><td>'+formatMoney(x.amount)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">No recent transactions yet.</p>';
  void refreshNormalizedDashboardSummary();
}
let normalizedDashboardRequestId=0;
async function refreshNormalizedDashboardSummary(){
 const token=window.shekhDesktopSession?.token;
 if(!token)return;
 const requestId=++normalizedDashboardRequestId;
 try{
  const today=new Date(),day=localDateKey(today),parts=day.split("-").map(Number);
  const [year,month,dayNumber]=parts;
  const todayUtc=new Date(Date.UTC(year,month-1,dayNumber)),weekOffset=(todayUtc.getUTCDay()+6)%7;
  const weekStart=new Date(Date.UTC(year,month-1,dayNumber-weekOffset)).toISOString().slice(0,10);
  const from=dashboardRange==="today"?day:dashboardRange==="week"?weekStart:dashboardRange==="month"?day.slice(0,7)+"-01":year+"-01-01";
  const locations=await window.shekhDesktop.getLocations({token});
  const selected=locations.find(location=>location.name===activeLocation);
  const locationId=selected?.id||null;
  const [summary,inventoryRows]=await Promise.all([
   window.shekhDesktop.getDashboardSummary({token,filters:{from,to:day,locationId}}),
   window.shekhDesktop.getInventoryOverview({token})
  ]);
  if(requestId!==normalizedDashboardRequestId)return;
  if(!summary.totals.invoice_count&&!inventoryRows.length){
   const rangeTitle=dashboardRange==="today"?"Today's":dashboardRange==="week"?"This Week's":dashboardRange==="month"?"This Month's":"This Year's";
   const salesLabel=document.querySelector(".kpi-sales small"),profitLabel=document.querySelector(".kpi-profit small"),profitNote=document.querySelector(".kpi-profit em");
   if(salesLabel)salesLabel.textContent=rangeTitle+" Sales";
   if(profitLabel)profitLabel.textContent=rangeTitle+" Profit";
   if(profitNote)profitNote.textContent="No sales recorded · Damage loss (separate): "+formatMoney(0);
   $("dashTodaySales").textContent=formatMoney(0);$("dashTotalStock").textContent="0";$("dashStockValue").textContent=formatMoney(0);$("dashTodayProfit").textContent=formatMoney(0);
   $("dashboardSubline").textContent=activeLocation+" • "+today.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short",year:"numeric"});
   $("dashboardDate").textContent=today.toLocaleDateString("en-IN",{weekday:"short",day:"2-digit",month:"short",year:"numeric"});
   for(const id of ["analyticsPurchaseValue","analyticsSellingValue","analyticsPotentialProfit"])if($(id))$(id).textContent=formatMoney(0);
   if($("donutTotal"))$("donutTotal").textContent="0";
   if($("stockLocationDonut")){$("stockLocationDonut").style.background="conic-gradient(#e9e1f4 0deg 360deg)";$("stockLocationDonut").style.border="1px solid #e4d9f4";}
   if($("stockLocationLegend"))$("stockLocationLegend").innerHTML='<p class="muted">No stock locations yet.</p>';
   if($("dashboardStockHead"))$("dashboardStockHead").innerHTML="<tr><th>Product</th><th>Category</th><th>Type</th><th>Total</th></tr>";
   if($("dashboardStockRows"))$("dashboardStockRows").innerHTML='<tr><td colspan="4">No products with available stock yet</td></tr>';
   if($("dashboardStockHint"))$("dashboardStockHint").textContent="Stock shown here is read from the local inventory database.";
   if($("lowStockRows"))$("lowStockRows").innerHTML='<p class="muted">No stock records yet.</p>';
   if($("dashboardTopProducts"))$("dashboardTopProducts").innerHTML='<p class="muted">No sales recorded in this period yet.</p>';
   if($("dashboardRecentTransactions"))$("dashboardRecentTransactions").innerHTML='<p class="muted">No recent sales yet.</p>';
   if($("salesProfitChart"))$("salesProfitChart").innerHTML='<div class="dashboard-empty-state">Sales and profit trend will appear here after transactions are recorded.</div>';
   return;
  }
  const rows=inventoryRows.filter(row=>!locationId||row.location_id===locationId);
  const rangeTitle=dashboardRange==="today"?"Today's":dashboardRange==="week"?"This Week's":dashboardRange==="month"?"This Month's":"This Year's";
  const salesLabel=document.querySelector(".kpi-sales small"),profitLabel=document.querySelector(".kpi-profit small"),profitNote=document.querySelector(".kpi-profit em");
  if(salesLabel)salesLabel.textContent=rangeTitle+" Sales";
  if(profitLabel)profitLabel.textContent=rangeTitle+" Profit";
  const profit=summary.profit||{},profitComplete=profit.cost_data_complete!==false&&profit.gross_profit_minor!=null;
  if(profitNote)profitNote.textContent=(profitComplete?"Based on verified purchase costs":"Purchase cost data incomplete")+" · Damage loss (separate): "+formatMoney(Number(profit.damage_loss_minor||0)/100);
  $("dashTodaySales").textContent=formatMoney(Number(summary.totals.sales_minor||0)/100);
  $("dashTotalStock").textContent=Number(summary.inventory.units||0).toLocaleString("en-IN");
  $("dashStockValue").textContent=formatMoney(Number(summary.inventory.purchase_value_minor||0)/100);
  $("dashTodayProfit").textContent=profitComplete?formatMoney(Number(profit.gross_profit_minor||0)/100):"—";
  $("dashboardSubline").textContent=activeLocation+" • "+today.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short",year:"numeric"});
  $("dashboardDate").textContent=today.toLocaleDateString("en-IN",{weekday:"short",day:"2-digit",month:"short",year:"numeric"});
  if($("analyticsPurchaseValue"))$("analyticsPurchaseValue").textContent=formatMoney(Number(summary.inventory.purchase_value_minor||0)/100);
  if($("analyticsSellingValue"))$("analyticsSellingValue").textContent=formatMoney(Number(summary.inventory.selling_value_minor||0)/100);
  if($("analyticsPotentialProfit"))$("analyticsPotentialProfit").textContent=formatMoney((Number(summary.inventory.selling_value_minor||0)-Number(summary.inventory.purchase_value_minor||0))/100);

  const byLocation=new Map();
  rows.forEach(row=>{
   const key=row.location_id;
   if(!byLocation.has(key))byLocation.set(key,{id:key,name:row.location_name,qty:0,purchase:0,selling:0});
   const entry=byLocation.get(key);
   entry.qty+=Number(row.quantity||0);
   entry.purchase+=Number(row.purchase_value_minor||0);
   entry.selling+=Number(row.selling_value_minor||0);
  });
  const locData=Array.from(byLocation.values()),stockTotal=locData.reduce((sum,row)=>sum+row.qty,0);
  if($("donutTotal"))$("donutTotal").textContent=stockTotal.toLocaleString("en-IN");
  const palette=["#9b36ec","#1685f7","#16bd58","#ffad22","#ef4e91","#10b8b1"];
  if($("stockLocationDonut")){
   let deg=0;
   const stops=locData.map((row,index)=>{
    const span=stockTotal?row.qty/stockTotal*360:0;
    const stop=palette[index%palette.length]+" "+deg+"deg "+(deg+span)+"deg";
    deg+=span;return stop;
   });
   $("stockLocationDonut").style.background=stockTotal?"conic-gradient("+stops.join(",")+")":"conic-gradient(#e9e1f4 0deg 360deg)";
   $("stockLocationDonut").style.border=stockTotal?"0":"1px solid #e4d9f4";
  }
  if($("stockLocationLegend"))$("stockLocationLegend").innerHTML=locData.map((row,index)=>'<div><i style="background:'+palette[index%palette.length]+'"></i><span>'+esc(row.name)+'</span><strong>'+row.qty.toLocaleString("en-IN")+(stockTotal?" ("+Math.round(row.qty/stockTotal*100)+"%)":"")+'</strong></div>').join("")||'<p class="muted">No stock locations</p>';

  const productMap=new Map();
  rows.forEach(row=>{
   if(!productMap.has(row.id))productMap.set(row.id,{id:row.id,name:row.name,category:row.category||"Uncategorised",type:row.product_type,quantities:{}});
   productMap.get(row.id).quantities[row.location_id]=Number(row.quantity||0);
  });
  const locationNames=locData.map(row=>row.name);
  const query=String($("dashboardStockSearch")?.value||"").trim().toLowerCase();
  const stockProducts=Array.from(productMap.values()).filter(product=>(product.name+" "+product.category+" "+product.type).toLowerCase().includes(query)).sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
  if($("dashboardStockHead"))$("dashboardStockHead").innerHTML="<tr><th>Product</th><th>Category</th><th>Type</th>"+locationNames.map(name=>"<th>"+esc(name)+"</th>").join("")+"<th>Total</th></tr>";
  if($("dashboardStockRows"))$("dashboardStockRows").innerHTML=stockProducts.map(product=>{
   const quantities=locData.map(location=>Number(product.quantities[location.id]||0)),total=quantities.reduce((a,b)=>a+b,0);
   const type=product.type==="mobile"?"Mobile":product.type==="accessory"?"Accessory":"Other";
   return "<tr><td>"+esc(product.name)+"</td><td>"+esc(product.category)+"</td><td>"+type+"</td>"+quantities.map(qty=>"<td><strong>"+qty+"</strong></td>").join("")+"<td><strong>"+total+"</strong></td></tr>";
  }).join("")||"<tr><td colspan='"+(locationNames.length+4)+"'>No products found</td></tr>";
  if($("dashboardStockHint"))$("dashboardStockHint").textContent=isGodownView()?"Main Godown view: only "+activeLocation+" stock is displayed.":"Shop view: only "+activeLocation+" stock is displayed.";

  const low=rows.filter(row=>Number(row.is_low_stock)===1);
  if($("lowStockRows"))$("lowStockRows").innerHTML=low.length?'<div class="tablewrap"><table><thead><tr><th>Product</th><th>Location</th><th>Available</th><th>Minimum</th></tr></thead><tbody>'+low.map(row=>"<tr><td>"+esc(row.name)+"</td><td>"+esc(row.location_name)+"</td><td>"+Number(row.quantity||0)+"</td><td>"+Number(row.low_stock_limit||0)+"</td></tr>").join("")+"</tbody></table></div>":"<p class='muted'>No low-stock alerts. Set a minimum quantity on products to enable alerts.</p>";

  if($("dashboardTopProducts"))$("dashboardTopProducts").innerHTML=summary.topProducts.length?'<div class="tablewrap"><table><thead><tr><th>#</th><th>Product</th><th>Sold</th><th>Sales Value</th></tr></thead><tbody>'+summary.topProducts.map((product,index)=>'<tr><td><span class="rank-badge rank-'+index+'">'+(index+1)+'</span></td><td>'+esc(product.name)+'</td><td>'+Number(product.units_sold||0)+'</td><td>'+formatMoney(Number(product.sales_minor||0)/100)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">No sales recorded in this period yet.</p>';
  if($("dashboardRecentTransactions"))$("dashboardRecentTransactions").innerHTML=summary.recentSales.length?'<div class="tablewrap"><table><thead><tr><th>Type</th><th>Details</th><th>Qty</th><th>Amount</th></tr></thead><tbody>'+summary.recentSales.map(sale=>'<tr><td><span class="transaction-tag sale">Sale</span></td><td>'+esc(sale.invoice_number)+(sale.customer_name?' · '+esc(sale.customer_name):'')+'</td><td>'+Number(sale.units_sold||0)+'</td><td>'+formatMoney(Number(sale.total_minor||0)/100)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="muted">No recent sales yet.</p>';

  const keys=[],labels=[];
  if(dashboardRange==="year"){
   for(let m=0;m<month;m++){
    const date=new Date(Date.UTC(year,m,1));
    keys.push(date.toISOString().slice(0,7));
    labels.push(date.toLocaleDateString("en-IN",{month:"short",year:"2-digit",timeZone:"UTC"}));
   }
  }else{
   const start=from.split("-").map(Number),cursor=new Date(Date.UTC(start[0],start[1]-1,start[2])),end=new Date(Date.UTC(year,month-1,dayNumber));
   while(cursor<=end){
    keys.push(cursor.toISOString().slice(0,10));
    labels.push(cursor.toLocaleDateString("en-IN",{day:"2-digit",month:"short",timeZone:"UTC"}));
    cursor.setUTCDate(cursor.getUTCDate()+1);
   }
  }
  const salesByKey=new Map(),profitByKey=new Map();
  (summary.dailySales||[]).forEach(row=>{
   const key=dashboardRange==="year"?row.day.slice(0,7):row.day;
   salesByKey.set(key,(salesByKey.get(key)||0)+Number(row.sales_minor||0)/100);
  });
  (summary.dailyProfit||[]).forEach(row=>{
   const key=dashboardRange==="year"?row.day.slice(0,7):row.day;
   if(!profitByKey.has(key))profitByKey.set(key,0);
   if(row.profit_minor==null)profitByKey.set(key,null);
   else if(profitByKey.get(key)!==null)profitByKey.set(key,profitByKey.get(key)+Number(row.profit_minor)/100);
  });
  const sv=keys.map(key=>salesByKey.get(key)||0),pv=keys.map(key=>profitByKey.has(key)?profitByKey.get(key):0);
  const W=640,H=220,pad=38,step=(W-pad*2)/Math.max(1,labels.length-1);
  const chartScale=window.shekhDashboardChart.createScale([...sv,...pv],H-28,28);
  const chartX=index=>pad+index*step;
  const pts=values=>values.map((value,index)=>chartX(index)+","+chartScale.y(value)).join(" ");
  const profitSegments=[];let profitSegment=[];
  pv.forEach((value,index)=>{
   if(value===null){if(profitSegment.length>1)profitSegments.push(profitSegment.join(" "));profitSegment=[];return;}
   profitSegment.push(chartX(index)+","+chartScale.y(value));
  });
  if(profitSegment.length>1)profitSegments.push(profitSegment.join(" "));
  const profitLines=profitSegments.map(points=>'<polyline points="'+points+'" fill="none" stroke="#18b94c" stroke-width="4" stroke-linecap="round"/>').join("");
  const gridLines=chartScale.gridYs.map(y=>'<line x1="'+pad+'" x2="'+(W-pad)+'" y1="'+y+'" y2="'+y+'" stroke="#ece8f5"/>').join("");
  const salesArea=pad+","+chartScale.zeroY+" "+pts(sv)+" "+(W-pad)+","+chartScale.zeroY;
  if($("salesProfitChart"))$("salesProfitChart").innerHTML='<svg viewBox="0 0 '+W+' '+H+'"><defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a33cf0" stop-opacity=".28"/><stop offset="1" stop-color="#a33cf0" stop-opacity="0"/></linearGradient></defs>'+gridLines+'<polygon points="'+salesArea+'" fill="url(#salesFill)"/><polyline points="'+pts(sv)+'" fill="none" stroke="#9634ec" stroke-width="4" stroke-linecap="round"/>'+profitLines+sv.map((value,index)=>'<circle cx="'+chartX(index)+'" cy="'+chartScale.y(value)+'" r="4" fill="#fff" stroke="#9634ec" stroke-width="3"/><text x="'+chartX(index)+'" y="'+Math.max(12,chartScale.y(value)-12)+'" text-anchor="middle" font-size="10" font-weight="600" fill="#6f36a8">'+(value>0?formatMoney(value):"")+'</text>').join("")+labels.map((label,index)=>'<text x="'+chartX(index)+'" y="'+(H-6)+'" text-anchor="middle" font-size="11" fill="#77718f">'+label+'</text>').join("")+'</svg>';
  if(pv.some(value=>value===null)&&$("salesProfitChart"))$("salesProfitChart").insertAdjacentHTML("beforeend",'<p class="muted">Profit line has gaps where purchase cost is unverified.</p>');
  if(!sv.some(value=>value>0)&&$("salesProfitChart"))$("salesProfitChart").insertAdjacentHTML("beforeend",'<div class="dashboard-empty-state">Sales and profit trend will appear here after transactions are recorded.</div>');
 }catch(error){
  if(requestId===normalizedDashboardRequestId)console.warn("Business summary refresh failed:",error);
 }
}

async function renderStaffManager(){
 const token=window.shekhDesktopSession?.token,body=$("staffAccountRows"),shopSelect=$("staffShop");
 if(!token||!body||!shopSelect)return;
 try{
  const [users,locations]=await Promise.all([window.shekhDesktop.listUsers(token),window.shekhDesktop.getLocations({token})]);
  const shops=locations.filter(x=>x.type==="shop"&&x.is_active);
  shopSelect.innerHTML=shops.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("")||'<option value="">No active shops available</option>';
  body.innerHTML="";
  users.filter(x=>x.role==="staff").forEach(user=>{
   const tr=document.createElement("tr");
   const name=document.createElement("td");name.textContent=user.displayName;
   const username=document.createElement("td");username.textContent=user.username;
   const shopCell=document.createElement("td"),select=document.createElement("select");
   shops.forEach(shop=>{const option=document.createElement("option");option.value=shop.id;option.textContent=shop.name;option.selected=shop.id===user.locationId;select.appendChild(option);});
   select.disabled=!user.isActive||!shops.length;select.addEventListener("change",async()=>{try{await window.shekhDesktop.assignStaffToShop({token,staffId:user.id,locationId:select.value});$("staffManagerMessage").textContent="Shop assignment updated. The staff member must sign in again.";await renderStaffManager();}catch(e){$("staffManagerMessage").textContent=e.message;await renderStaffManager();}});shopCell.appendChild(select);
   const status=document.createElement("td");status.textContent=user.isActive?"Active":"Inactive";
   const resetCell=document.createElement("td"),password=document.createElement("input");password.type="password";password.minLength=12;password.maxLength=256;password.placeholder="New password (12+)";
   const reset=document.createElement("button");reset.type="button";reset.textContent="Reset";reset.disabled=!user.isActive;
   reset.addEventListener("click",async()=>{try{if(password.value.length<12)throw new Error("Password must contain at least 12 characters.");await window.shekhDesktop.resetStaffPassword({token,staffId:user.id,newPassword:password.value});password.value="";$("staffManagerMessage").textContent="Password reset saved. Staff must change the temporary password at next sign-in.";await renderStaffManager();}catch(e){$("staffManagerMessage").textContent=e.message;}});resetCell.append(password,reset);
   const actions=document.createElement("td"),deactivate=document.createElement("button");deactivate.type="button";deactivate.textContent=user.isActive?"Deactivate":"Inactive";deactivate.disabled=!user.isActive;
   deactivate.addEventListener("click",async()=>{if(!confirm("Deactivate "+user.displayName+"? Their active sessions will be rejected."))return;try{await window.shekhDesktop.deactivateStaff({token,staffId:user.id});$("staffManagerMessage").textContent="Staff account deactivated.";await renderStaffManager();}catch(e){$("staffManagerMessage").textContent=e.message;}});
   actions.appendChild(deactivate);tr.append(name,username,shopCell,status,resetCell,actions);body.appendChild(tr);
  });
  if(!body.children.length)body.innerHTML='<tr><td colspan="6">No staff accounts created yet.</td></tr>';
 }catch(error){body.innerHTML='<tr><td colspan="6">Could not load staff accounts.</td></tr>';$("staffManagerMessage").textContent=error.message;}
}
function setupStaffManager(){
 const form=$("staffCreateForm");if(!form||form.dataset.bound)return;form.dataset.bound="1";
 form.addEventListener("submit",async event=>{event.preventDefault();const token=window.shekhDesktopSession?.token;if(!token)return;
 const submit=form.querySelector('button[type="submit"]');submit.disabled=true;
 try{await window.shekhDesktop.createStaff({token,staff:{displayName:$("staffDisplayName").value.trim(),username:$("staffUsername").value.trim(),password:$("staffPassword").value,locationId:$("staffShop").value}});form.reset();$("staffManagerMessage").textContent="Staff account created. Staff must change the temporary password at first sign-in.";await renderStaffManager();}
 catch(error){$("staffManagerMessage").textContent=error.message;}
 finally{submit.disabled=false;}
 });
 renderStaffManager();
}
async function renderPairedDevices(){
 const token=window.shekhDesktopSession?.token,body=$("pairedDeviceRows"),shopSelect=$("pairingShopSelect");
 if(!token||!body||!shopSelect)return;
 try{
  const [devices,locations]=await Promise.all([window.shekhDesktop.listPairedDevices(token),window.shekhDesktop.getLocations({token})]);
  const shops=locations.filter(x=>x.type==="shop"&&x.is_active);
  const selected=shopSelect.value;
  shopSelect.innerHTML=shops.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("")||'<option value="">No active shops available</option>';
  if(shops.some(x=>x.id===selected))shopSelect.value=selected;
  body.innerHTML="";
  devices.forEach(device=>{
   const tr=document.createElement("tr");
   for(const value of [device.label||"Shop PC",device.locationName,new Date(device.createdAt).toLocaleString(),device.lastSeenAt?new Date(device.lastSeenAt).toLocaleString():"Never",device.revokedAt?"Revoked":"Active"]){
    const td=document.createElement("td");td.textContent=value;tr.appendChild(td);
   }
   const action=document.createElement("td");
   const revoke=document.createElement("button");revoke.type="button";revoke.textContent="Revoke";revoke.disabled=Boolean(device.revokedAt);
   revoke.addEventListener("click",async()=>{
    if(!confirm("Revoke this paired device? It will no longer be allowed to connect."))return;
    revoke.disabled=true;
    try{await window.shekhDesktop.revokePairedDevice({token,deviceId:device.id});$("pairingCodeStatus").textContent="Device revoked.";await renderPairedDevices();}
    catch(error){$("pairingCodeStatus").textContent=error.message;revoke.disabled=false;}
   });
   action.appendChild(revoke);tr.appendChild(action);body.appendChild(tr);
  });
  if(!body.children.length)body.innerHTML='<tr><td colspan="6">No paired devices yet.</td></tr>';
 }catch(error){body.innerHTML='<tr><td colspan="6">Could not load paired devices.</td></tr>';$("pairingCodeStatus").textContent=error.message;}
}
async function renderLanNetworkStatus(){
 const token=window.shekhDesktopSession?.token;
 const addressSelect=$("lanHostAddressSelect"),status=$("lanNetworkStatus");
 const start=$("startLanNetworkButton"),stop=$("stopLanNetworkButton"),details=$("lanNetworkDetails");
 if(!token||!addressSelect||!status)return;
 try{
  const result=await window.shekhDesktop.getLanNetworkStatus(token);
  const selected=addressSelect.value;
  addressSelect.innerHTML=(result.availableAddresses||[]).map(address=>'<option value="'+esc(address)+'">'+esc(address)+'</option>').join("")||'<option value="">No private network address found</option>';
  if((result.availableAddresses||[]).includes(selected))addressSelect.value=selected;
  const running=Boolean(result.running);
  start.disabled=running||!(result.availableAddresses||[]).length;
  stop.disabled=!running;
  if(running){
   status.textContent="Shop network is running. Only paired devices with the matching certificate fingerprint can connect.";
   details.style.display="block";
   $("lanNetworkUrl").textContent="https://"+result.host+":"+result.port;
   $("lanNetworkFingerprint").textContent=result.fingerprint;
  }else{
   status.textContent=(result.availableAddresses||[]).length?"Shop network is stopped. Start it only when this PC is ready to act as the central host.":"No active private IPv4 network address was found.";
   details.style.display="none";
  }
 }catch(error){
  status.textContent=error.message||"Could not read LAN network status.";
  start.disabled=true;stop.disabled=true;details.style.display="none";
 }
}
function setupLanNetworkManager(){
 const start=$("startLanNetworkButton"),stop=$("stopLanNetworkButton"),copy=$("copyLanFingerprintButton");
 if(!start||start.dataset.bound)return;
 start.dataset.bound="1";
 start.addEventListener("click",async()=>{
  const token=window.shekhDesktopSession?.token,host=$("lanHostAddressSelect").value;
  if(!token||!host)return;
  if(!confirm("Start the secure shop network on "+host+"? In Windows Firewall, allow Shekh Stock only on Private networks. Never enable Public network access."))return;
  start.disabled=true;$("lanNetworkStatus").textContent="Starting the certificate-pinned HTTPS host…";
  try{
   const result=await window.shekhDesktop.startLanNetwork({token,host});
   $("lanNetworkStatus").textContent="Shop network started. Share the host address and fingerprint with the shop PC, then pair it using the one-time code.";
   $("lanNetworkDetails").style.display="block";
   $("lanNetworkUrl").textContent=result.url;
   $("lanNetworkFingerprint").textContent=result.fingerprint;
  }catch(error){$("lanNetworkStatus").textContent=error.message||"Could not start the shop network.";}
  await renderLanNetworkStatus();
 });
 if(stop&&!stop.dataset.bound){
  stop.dataset.bound="1";
  stop.addEventListener("click",async()=>{
   const token=window.shekhDesktopSession?.token;if(!token)return;
   stop.disabled=true;$("lanNetworkStatus").textContent="Stopping shop network…";
   try{await window.shekhDesktop.stopLanNetwork(token);$("lanNetworkStatus").textContent="Shop network stopped.";}
   catch(error){$("lanNetworkStatus").textContent=error.message||"Could not stop the shop network.";}
   await renderLanNetworkStatus();
  });
 }
 if(copy&&!copy.dataset.bound){
  copy.dataset.bound="1";
  copy.addEventListener("click",async()=>{
   try{await navigator.clipboard.writeText($("lanNetworkFingerprint").textContent);$("lanNetworkStatus").textContent="Certificate fingerprint copied. Share it with the shop PC through a trusted channel.";}
   catch{$("lanNetworkStatus").textContent="Copy unavailable. Select and copy the fingerprint manually.";}
  });
 }
 void renderLanNetworkStatus();
}
function setupPairingManager(){
 const panel=$("devicePairingPanel"),create=$("createPairingCodeButton"),refresh=$("refreshPairedDevicesButton"),copy=$("copyPairingCodeButton");
 if(!panel||!create)return;
 if(window.shekhDesktopSession?.role!=="owner"){panel.style.display="none";return;}
 panel.style.display="block";
 setupLanNetworkManager();
 if(!create.dataset.bound){
  create.dataset.bound="1";
  create.addEventListener("click",async()=>{
   const token=window.shekhDesktopSession?.token,locationId=$("pairingShopSelect").value;
   if(!token||!locationId)return;
   create.disabled=true;$("pairingCodeStatus").textContent="Generating one-time code…";
   $("pairingCodeValue").textContent="";copy.style.display="none";
   try{
    const result=await window.shekhDesktop.createDevicePairingCode({token,locationId});
    $("pairingCodeValue").textContent=result.pairingCode;
    $("pairingCodeStatus").textContent="Expires at "+new Date(result.expiresAt).toLocaleTimeString()+". Use this code once on the shop PC.";
    copy.style.display="inline-block";
    await renderPairedDevices();
   }catch(error){$("pairingCodeStatus").textContent=error.message||"Could not create pairing code.";}
   finally{create.disabled=false;}
  });
 }
 if(copy&&!copy.dataset.bound){
  copy.dataset.bound="1";
  copy.addEventListener("click",async()=>{
   try{await navigator.clipboard.writeText($("pairingCodeValue").textContent);$("pairingCodeStatus").textContent="Pairing code copied. Treat it like a password.";}
   catch{$("pairingCodeStatus").textContent="Copy was unavailable. Select and copy the code manually.";}
  });
 }
 if(refresh&&!refresh.dataset.bound){refresh.dataset.bound="1";refresh.addEventListener("click",()=>void renderPairedDevices());}
 void renderPairedDevices();
}
function setupDatabaseSecurity(){
 const panel=$("databaseSecurityPanel"),button=$("regenerateRecoveryCodeButton"),message=$("recoveryCodeMessage");
 const remove=$("removeLegacyPlaintextButton"),legacyMessage=$("legacyPlaintextMessage");
 const licenceButton=$("exportLicenceRequestButton"),licenceMessage=$("licenceRequestMessage");
 if(!panel||!button)return;
 const session=window.shekhDesktopSession;
 if(session?.role!=="owner"){panel.style.display="none";return;}
 panel.style.display="block";
 if(!button.dataset.bound){
  button.dataset.bound="1";
  button.addEventListener("click",async()=>{
   const token=window.shekhDesktopSession?.token;
   if(!token)return appNotify("Please sign in again.");
   if(!confirm("A new recovery code replaces the previous code. Save it separately from this PC. Continue?"))return;
   button.disabled=true;
   if(message)message.textContent="Generating recovery code…";
   try{await window.shekhDesktop.regenerateDatabaseRecoveryCode(token);if(message)message.textContent="Recovery code updated. Previous code is no longer valid.";}
   catch(error){if(message)message.textContent=error.message||"Could not update recovery code.";}
   finally{button.disabled=false;}
  });
 }
 if(remove&&!remove.dataset.bound){
  remove.dataset.bound="1";
  remove.addEventListener("click",async()=>{
   const token=window.shekhDesktopSession?.token;
   if(!token)return appNotify("Please sign in again.");
   remove.disabled=true;
   if(legacyMessage)legacyMessage.textContent="Verifying encrypted database and backup…";
   try{
    const result=await window.shekhDesktop.removeLegacyPlaintextDatabase(token);
    if(result.success){remove.style.display="none";if(legacyMessage)legacyMessage.textContent="Old plaintext database removed after verification.";}
    else if(legacyMessage)legacyMessage.textContent="The plaintext database was kept. No file was removed.";
   }catch(error){if(legacyMessage)legacyMessage.textContent=error.message||"The plaintext database was not removed.";}
   finally{remove.disabled=false;}
  });
 }
 if(licenceButton&&!licenceButton.dataset.bound){
  licenceButton.dataset.bound="1";
  licenceButton.addEventListener("click",async()=>{
   const token=window.shekhDesktopSession?.token;
   if(!token){if(licenceMessage)licenceMessage.textContent="Please sign in again.";return;}
   licenceButton.disabled=true;
   if(licenceMessage)licenceMessage.textContent="Preparing a secure activation request…";
   try{
    const result=await window.shekhDesktop.exportLicenceActivationRequest(token);
    if(result?.canceled){if(licenceMessage)licenceMessage.textContent="Export cancelled. No request file was created.";return;}
    if(!result||result.canceled!==false||typeof result.filePath!=="string")throw new Error("The request file was not confirmed as saved.");
    if(licenceMessage)licenceMessage.textContent="Activation request saved: "+result.filePath;
   }catch(error){if(licenceMessage)licenceMessage.textContent=error.message||"Could not export the activation request.";}
   finally{licenceButton.disabled=false;}
  });
 }
 if(remove){
  remove.style.display="none";
  const token=window.shekhDesktopSession?.token;
  if(token)void window.shekhDesktop.getDatabaseSecurityStatus(token).then(status=>{
   if(status.legacyPlaintextRemovalAvailable)remove.style.display="inline-block";
   else if(status.legacyPlaintextExists&&legacyMessage)legacyMessage.textContent="A plaintext copy exists, but its verified migration receipt or encrypted backup is not ready for removal.";
  }).catch(error=>{if(legacyMessage)legacyMessage.textContent=error.message||"Could not check legacy database status.";});
 }
}

function show(id){
 if(document.body.classList.contains("ss-desktop-mode")){
  if(id==="history"||id==="outHistory")id="reports";
 }
 document.querySelectorAll("main > section").forEach(s=>s.classList.remove("active"));
 $(id).classList.add("active");
 document.querySelectorAll("#sidebar button").forEach(b=>b.classList.toggle("nav-active",b.getAttribute("data-ui-page")===id||b.getAttribute("onclick")==="show('"+id+"')"));
 // Start every workspace at its heading instead of preserving the previous page scroll.
 window.scrollTo(0,0);
 render();
 if(id==="productList"||id==="barcodes")void refreshSqliteCatalogCache().then(()=>render()).catch(error=>console.warn("Product catalogue refresh failed:",error));
}
function setActiveLocation(location){if(!locations.includes(location))return;activeLocation=location;localStorage.setItem(ACTIVE_LOCATION_KEY,location);render()}

function downloadBackup(){const payload={app:"Shekh Stock",version:1,createdAt:now(),data:db};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Shekh-Stock-Backup-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);$("backupInfo").textContent="Backup downloaded: "+new Date().toLocaleString();}
async function restoreBackup(){const file=$("restoreFile").files[0];if(!file)return appNotify("Please select a backup JSON file");try{const parsed=JSON.parse(await file.text()),data=parsed.data||parsed;if(!data||!Array.isArray(data.products)||!Array.isArray(data.devices)||!Array.isArray(data.accessories))return appNotify("This file is not a valid Shekh Stock backup");if(!confirm("WARNING: Current browser data will be replaced. Have you downloaded a backup of current data? Continue?"))return;localStorage.setItem(KEY,JSON.stringify(data));appNotify("Backup restored. The app will reload.");window.location.reload();}catch(e){appNotify("Backup file could not be read. Please select a valid JSON backup.");}}
function productLocationQty(p,loc){return p.type==="mobile"?db.devices.filter(d=>d.productId===p.id&&d.location===loc).length:(db.accessories.find(a=>a.productId===p.id&&a.location===loc)?.qty||0);}
function isGodownView(){return db.locationTypes[activeLocation]==="godown";}
function locationVisible(loc){return isGodownView()||loc===activeLocation;}
function scopedLocations(){return isGodownView()?locations:[activeLocation];}
function productLocationBreakdown(p){return scopedLocations().map(loc=>({loc,qty:productLocationQty(p,loc)})).filter(x=>x.qty>0);}
function formatMoney(value){return "₹"+Number(value||0).toLocaleString("en-IN",{maximumFractionDigits:2});}
function getLocationValuation(loc){
let purchase=0,selling=0,missing=new Set();
db.products.forEach(p=>{
 const qty=productLocationQty(p,loc);if(qty<=0)return;
 const price=Number(p.salePrice);selling+=qty*(Number.isFinite(price)&&price>0?price:0);
 const layers=db.batches.filter(b=>b.productId===p.id&&b.location===loc&&Number(b.qty||0)>0);
 let batchQty=0;
 layers.forEach(batch=>{
  const layerQty=Number(batch.qty||0),unitCost=Number(batch.unitCost);
  batchQty+=layerQty;
  if(batch.costVerified===true&&Number.isFinite(unitCost)&&unitCost>0)purchase+=layerQty*unitCost;
  else missing.add(p.id);
 });
 if(batchQty!==qty)missing.add(p.id);
});
return {loc,purchase,selling,missing:missing.size};
}
function renderInventoryValuation(){
const rows=$("valuationRows");if(!rows)return;
const locs=isGodownView()?locations:[activeLocation],values=locs.map(getLocationValuation);
const purchase=values.reduce((n,v)=>n+v.purchase,0),selling=values.reduce((n,v)=>n+v.selling,0),missing=values.reduce((n,v)=>n+v.missing,0);
$("purchaseStockValue").textContent=formatMoney(purchase);$("sellingStockValue").textContent=formatMoney(selling);
$("valuationHint").textContent=isGodownView()?"Main Godown view: inventory value is shown separately for each location, along with the combined total below.":activeLocation+" inventory valuation.";
$("missingPurchaseValue").textContent="Products with missing or zero purchase prices (with available stock): "+missing+". Their value is excluded from the Purchase Total.";
rows.innerHTML=values.map(v=>"<tr><td>"+esc(v.loc)+"</td><td>"+formatMoney(v.purchase)+"</td><td>"+formatMoney(v.selling)+"</td><td>"+v.missing+"</td></tr>").join("");
if(isGodownView())rows.innerHTML+="<tr><td><strong>All Locations Total</strong></td><td><strong>"+formatMoney(purchase)+"</strong></td><td><strong>"+formatMoney(selling)+"</strong></td><td><strong>"+missing+"</strong></td></tr>";
}
function renderDashboardStock(){
const head=$("dashboardStockHead"),body=$("dashboardStockRows");if(!head||!body)return;
const locs=scopedLocations(),q=($("dashboardStockSearch").value||"").trim().toLowerCase();
head.innerHTML="<tr><th>Product</th><th>Category</th><th>Type</th>"+locs.map(l=>"<th>"+esc(l)+"</th>").join("")+"<th>Total</th></tr>";
const rows=catalogProducts().filter(p=>(pname(p)+" "+productCategory(p)+" "+(p.brand||"")+" "+(p.model||"")).toLowerCase().includes(q)).sort((a,b)=>productCategory(a).localeCompare(productCategory(b))||pname(a).localeCompare(pname(b))).map(p=>{
const quantities=locs.map(l=>productLocationQty(p,l)),total=quantities.reduce((a,b)=>a+b,0);
return "<tr><td>"+iconMarkup(p.icon)+" "+esc(pname(p))+"</td><td>"+esc(productCategory(p))+"</td><td>"+(p.type==="mobile"?"Mobile":"Accessory")+"</td>"+quantities.map(n=>"<td><strong>"+n+"</strong></td>").join("")+"<td><strong>"+total+"</strong></td></tr>";
});
body.innerHTML=rows.length?rows.join(""):"<tr><td colspan='"+(locs.length+4)+"'>No products found</td></tr>";
$("dashboardStockHint").textContent=isGodownView()?"Main Godown view: stock from all shops and godowns is displayed together.":"Shop view: only "+activeLocation+" stock is displayed.";
}
function renderLowStock(){const el=$("lowStockRows");if(!el)return;let rows=[];db.products.filter(p=>Number(p.minStock||0)>0).forEach(p=>scopedLocations().forEach(loc=>{let qty=productLocationQty(p,loc),min=Number(p.minStock||0);if(qty<=min)rows.push("<tr><td>"+esc(pname(p))+"</td><td>"+esc(loc)+"</td><td>"+qty+"</td><td>"+min+"</td></tr>");}));el.innerHTML=rows.length?'<div class="tablewrap"><table><thead><tr><th>Product</th><th>Location</th><th>Available</th><th>Minimum</th></tr></thead><tbody>'+rows.join("")+'</tbody></table></div>':"<p class='muted'>No low-stock alerts. Set a minimum quantity on products to enable alerts.</p>";}
function syncAdjustment(){let p=product($("adjustProduct").value),mobile=p&&p.type==="mobile";$("adjustMobileFields").style.display=mobile?"block":"none";$("adjustAccessoryFields").style.display=mobile?"none":"block";syncAdjustmentBatches();} function syncAdjustmentBatches(){const p=product($("adjustProduct").value),loc=$("adjustLocation").value,removing=$("adjustAccessoryAction").value==="remove",method=$("adjustBatchMethod").value;const wrap=$("adjustBatchManualWrap"),scan=$("adjustBatchScanWrap");wrap.style.display=removing&&method==="manual"?"block":"none";scan.style.display=removing&&method==="scan"?"block":"none";const batches=p?db.batches.filter(b=>b.productId===p.id&&b.location===loc&&Number(b.qty)>0).sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||""))):[];const select=$("adjustBatchSelect"),prior=select.value;select.innerHTML=batches.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.barcode||b.id.slice(0,8))+' — Qty: '+Number(b.qty)+' — Cost: '+(b.costVerified?"₹"+Number(b.unitCost||0).toFixed(2):"Unverified")+'</option>').join("")||'<option value="">No available batch</option>';if(batches.some(b=>b.id===prior))select.value=prior;}
function renderAdjustments(){$("adjustRows").innerHTML=db.adjustments.slice().reverse().filter(a=>locationVisible(a.location)).map(a=>'<tr><td>'+date(a.at)+'</td><td>'+esc(pname(product(a.productId)||{}))+'</td><td>'+esc(a.location)+'</td><td>'+esc(a.before)+'</td><td>'+esc(a.after)+'</td><td>'+esc(a.reason)+'</td><td>'+esc(a.staff)+'</td></tr>').join("")||'<tr><td colspan="7">No adjustments yet</td></tr>';}
function supplierPurchases(s){return db.purchases.filter(x=>x.supplierId===s.id||(!x.supplierId&&String(x.supplier||"").toLowerCase()===s.name.toLowerCase()));}
function supplierReturns(s){return db.purchaseReturns.filter(x=>x.supplierId===s.id||(!x.supplierId&&String(x.supplier||"").toLowerCase()===s.name.toLowerCase()));}
function supplierPayments(s){return db.supplierPayments.filter(x=>x.supplierId===s.id);}
function supplierTotals(s){const purchases=supplierPurchases(s).reduce((n,x)=>n+Number(x.unitPrice||0)*Number(x.qty||((x.imeis||[]).length)||0),0);const returns=supplierReturns(s).reduce((n,x)=>n+(x.costVerified&&x.unitCost!=null?Number(x.unitCost)*Number(x.qty||1):0),0);const payments=supplierPayments(s).reduce((n,x)=>n+Number(x.amount||0),0);const unknownReturns=supplierReturns(s).filter(x=>!x.costVerified||x.unitCost==null).length;return {purchases,returns,payments,balance:purchases-returns-payments,unknownReturns};}
let sqliteSuppliersLoaded=false,sqliteSupplierSummary=[];
async function refreshSqliteSuppliers(){
 const token=window.shekhDesktopSession?.token;
 if(!token||window.shekhDesktopSession?.role!=="owner")return false;
 const [suppliers,summary]=await Promise.all([window.shekhDesktop.listSuppliers({token}),window.shekhDesktop.getSupplierAccountSummary({token})]);
 db.suppliers=suppliers.map(row=>({id:row.id,name:row.name,phone:row.phone||"",gstin:row.gstin||"",address:row.address||"",note:row.note||"",createdAt:row.created_at}));
 sqliteSupplierSummary=summary||[];sqliteSuppliersLoaded=true;await renderSqliteSupplierSummary();await loadSqliteSupplierPaymentOptions();return true;
}
async function renderSqliteSupplierBatches(){
 const token=window.shekhDesktopSession?.token,supplierId=$("supplierLedgerSelect").value;
 if(!token||!supplierId){$("supplierBatchesStatus").textContent="Select a supplier to view its purchase batches.";$("supplierBatchesRows").innerHTML='<tr><td colspan="8">Select a supplier</td></tr>';return;}
 $("supplierBatchesStatus").textContent="Loading supplier batches…";
 try{
  const rows=await window.shekhDesktop.getSupplierBatchHistory({token,supplierId});
  $("supplierBatchesRows").innerHTML=rows.map(row=>'<tr><td><strong>'+esc(row.productName)+'</strong><br><small>'+esc(row.category||row.productType||"")+'</small></td><td>'+esc(row.batchNumber||"-")+(row.barcode?'<br><small>'+esc(row.barcode)+'</small>':"")+'</td><td>'+esc(row.locationName||"-")+'</td><td>'+date(row.receivedAt)+'</td><td>'+Number(row.receivedQuantity||0)+'</td><td><strong>'+Number(row.remainingQuantity||0)+'</strong></td><td>'+formatMoney(Number(row.purchaseRateMinor||0)/100)+'</td><td>'+formatMoney(Number(row.sellingRateMinor||0)/100)+'</td></tr>').join("")||'<tr><td colspan="8">No batches found for this supplier</td></tr>';
  $("supplierBatchesStatus").textContent=rows.length+" supplier batch record(s). Remaining quantity includes the current stock at each location.";
 }catch(error){$("supplierBatchesStatus").textContent=error.message||"Supplier batches could not be loaded.";$("supplierBatchesRows").innerHTML='<tr><td colspan="8">Could not load supplier batches.</td></tr>';}
}
function supplierAccountTab(el){
 const tab=el?.dataset?.tab==="batches"?"batches":"ledger";
 const ledger=tab==="ledger";
 $("supplierLedgerView").hidden=!ledger;$("supplierBatchesView").hidden=ledger;
 $("supplierLedgerTab").classList.toggle("active",ledger);$("supplierLedgerTab").setAttribute("aria-selected",String(ledger));
 $("supplierBatchesTab").classList.toggle("active",!ledger);$("supplierBatchesTab").setAttribute("aria-selected",String(!ledger));
 if(!ledger)void renderSqliteSupplierBatches();
}
async function renderSqliteSupplierLedger(){
 const token=window.shekhDesktopSession?.token,supplierId=$("supplierLedgerSelect").value;
 if(!token||!supplierId){$("supplierLedgerRows").innerHTML='<tr><td colspan="6">Select a supplier</td></tr>';return;}
 try{
  const summary=sqliteSupplierSummary.find(row=>row.id===supplierId);
  if(summary){
   const purchases=Number(summary.purchases_minor||0),returns=Number(summary.returns_minor||0),payments=Number(summary.payments_minor||0),due=purchases-returns-payments;
   $("supplierLedgerPurchases").textContent=formatMoney(purchases/100);
   $("supplierLedgerReturns").textContent=formatMoney(returns/100);
   $("supplierLedgerPayments").textContent=formatMoney(payments/100);
   $("supplierLedgerBalance").textContent=formatMoney(due/100)+(due<0?" (Advance)":" (Due)");
  }
  const entries=await window.shekhDesktop.getSupplierLedger({token,supplierId});
  let balance=0;
  $("supplierLedgerRows").innerHTML=entries.map(row=>{
   balance+=Number(row.debit_minor||0)-Number(row.credit_minor||0);
   return '<tr><td>'+date(row.at)+'</td><td>'+esc(row.type)+'</td><td>'+esc(row.reference||"-")+'</td><td>'+esc(row.location||"-")+'</td><td>'+formatMoney(Number(row.debit_minor||row.credit_minor||0)/100)+'</td><td>'+formatMoney(balance/100)+'</td></tr>';
  }).join("")||'<tr><td colspan="6">No supplier transactions yet</td></tr>';
 }catch(error){$("supplierLedgerRows").innerHTML='<tr><td colspan="6">'+esc(error.message||"Supplier ledger could not be loaded")+'</td></tr>';}
}
function renderSupplierLedger(){
 if(document.body.classList.contains("ss-desktop-mode")&&window.shekhDesktopSession?.role==="owner"){void renderSqliteSupplierLedger();return;}
 const id=$("supplierLedgerSelect").value,s=db.suppliers.find(x=>x.id===id);if(!s){$("supplierLedgerRows").innerHTML='<tr><td colspan="6">Select a supplier</td></tr>';return;}const t=supplierTotals(s);$("supplierLedgerPurchases").textContent=formatMoney(t.purchases);$("supplierLedgerReturns").textContent=formatMoney(t.returns);$("supplierLedgerPayments").textContent=formatMoney(t.payments);$("supplierLedgerBalance").textContent=formatMoney(t.balance)+(t.balance<0?" (Advance)":" (Due)");const entries=[];supplierPurchases(s).forEach(x=>entries.push({at:x.at,type:"Purchase",details:pname(product(x.productId)||{})+" · "+(x.reference||x.imei||x.qty+" units"),location:x.location,debit:Number(x.unitPrice||0)*Number(x.qty||((x.imeis||[]).length)||0),credit:0}));supplierReturns(s).forEach(x=>entries.push({at:x.at,type:"Purchase Return",details:pname(product(x.productId)||{})+" · "+(x.reference||x.imei||x.qty+" units"),location:x.location,debit:0,credit:x.costVerified&&x.unitCost!=null?Number(x.unitCost)*Number(x.qty||1):0,unknown:!x.costVerified||x.unitCost==null}));supplierPayments(s).forEach(x=>entries.push({at:x.at,type:"Payment",details:formatMoney(x.amount)+" · "+x.mode+" · "+(x.reference||""),location:"All Locations",debit:0,credit:Number(x.amount||0)}));entries.sort((a,b)=>String(a.at||"").localeCompare(String(b.at||"")));let balance=0;$("supplierLedgerRows").innerHTML=entries.map(x=>{balance+=x.debit-x.credit;return '<tr><td>'+date(x.at)+'</td><td>'+esc(x.type)+'</td><td>'+esc(x.details)+(x.unknown?' · Cost unknown':'')+'</td><td>'+esc(x.location||"-")+'</td><td>'+formatMoney(x.debit||x.credit)+'</td><td>'+formatMoney(balance)+'</td></tr>';}).join("")||'<tr><td colspan="6">No supplier transactions yet</td></tr>';if(t.unknownReturns)$("supplierLedgerRows").innerHTML+='<tr><td colspan="6">Note: '+t.unknownReturns+' purchase return(s) have unverified cost and are excluded from return credit.</td></tr>';
}
function renderSupplierAccounts(){
 if(document.body.classList.contains("ss-desktop-mode")&&window.shekhDesktopSession?.role==="owner"){
  $("supplierAccountRows").innerHTML=sqliteSupplierSummary.map(s=>{
   const balance=Number(s.purchases_minor||0)-Number(s.returns_minor||0)-Number(s.payments_minor||0);
   return '<tr><td>'+esc(s.name)+'</td><td>'+formatMoney(Number(s.purchases_minor||0)/100)+'</td><td>'+formatMoney(Number(s.returns_minor||0)/100)+'</td><td>'+formatMoney(Number(s.payments_minor||0)/100)+'</td><td><strong>'+formatMoney(balance/100)+(balance<0?" Advance":" Due")+'</strong></td></tr>';
  }).join("")||'<tr><td colspan="5">No suppliers added</td></tr>';
  return;
 }
 $("supplierAccountRows").innerHTML=db.suppliers.map(s=>{const t=supplierTotals(s);return '<tr><td>'+esc(s.name)+'</td><td>'+formatMoney(t.purchases)+'</td><td>'+formatMoney(t.returns)+(t.unknownReturns?" *":"")+'</td><td>'+formatMoney(t.payments)+'</td><td><strong>'+formatMoney(t.balance)+(t.balance<0?" Advance":" Due")+'</strong></td></tr>';}).join("")||'<tr><td colspan="5">No suppliers added</td></tr>';
}
function renderSuppliers(){
 if(document.body.classList.contains("ss-desktop-mode")&&window.shekhDesktopSession?.role==="owner"&&!sqliteSuppliersLoaded){
  sqliteSuppliersLoaded=true;
  void refreshSqliteSuppliers().then(()=>renderSuppliers()).catch(error=>{sqliteSuppliersLoaded=false;appNotify(error.message||"Supplier list could not be loaded.");});
  return;
 }
 const q=($("supplierSearch")?.value||"").toLowerCase(),rows=db.suppliers.filter(s=>(s.name+" "+(s.phone||"")+" "+(s.gstin||"")+" "+(s.address||"")).toLowerCase().includes(q));
 $("supplierRows").innerHTML=rows.map(s=>'<tr><td>'+esc(s.name)+'</td><td>'+esc(s.phone||"-")+'</td><td>'+esc(s.gstin||"-")+'</td><td>'+esc(s.address||"-")+'</td><td><button type="button" class="secondary" data-ui-event="click" data-ui-action="editSupplier" data-record-id="'+esc(s.id)+'">Edit</button></td></tr>').join("")||'<tr><td colspan="5">No suppliers added</td></tr>';
 $("supplierOptions").innerHTML=db.suppliers.map(s=>'<option value="'+esc(s.name)+'"></option>').join("");
 $("purchaseReturnSupplier").innerHTML=db.suppliers.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join("")||'<option value="">Add supplier first</option>';
 $("supplierPaymentSupplier").innerHTML=db.suppliers.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join("");
 $("supplierLedgerSelect").innerHTML=db.suppliers.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join("");
 renderSupplierAccounts();renderSupplierLedger();
}
async function editSupplier(id){
 const s=db.suppliers.find(x=>x.id===id);if(!s)return;
 const name=prompt("Supplier name:",s.name);if(name===null)return;if(!name.trim())return appNotify("Supplier name required");
 const phone=prompt("Mobile number:",s.phone||"");if(phone===null)return;
 const gstin=prompt("GSTIN (optional):",s.gstin||"");if(gstin===null)return;
 if(gstin.trim()&&!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(gstin.trim()))return appNotify("Enter a valid 15-character GSTIN");
 const address=prompt("Address:",s.address||"");if(address===null)return;
 if(document.body.classList.contains("ss-desktop-mode")&&window.shekhDesktopSession?.role==="owner"){
  try{await window.shekhDesktop.updateSupplier({token:window.shekhDesktopSession.token,supplier:{supplierId:id,name:name.trim(),phone:phone.trim(),gstin:gstin.trim().toUpperCase(),address:address.trim(),note:s.note||""}});sqliteSuppliersLoaded=false;await refreshSqliteSuppliers();renderSuppliers();appNotify("Supplier details updated.");}
  catch(error){appNotify(error.message||"Supplier could not be updated.");}
  return;
 }
 const note=prompt("Note:",s.note||"");if(note===null)return;
 s.name=name.trim();s.phone=phone.trim();s.gstin=gstin.trim().toUpperCase();s.address=address.trim();s.note=note.trim();save();renderSuppliers();renderPurchases();
}
function syncPurchaseReturn(){
const supplierId=$("purchaseReturnSupplier").value,loc=$("purchaseReturnLocation").value,productSelect=$("purchaseReturnProduct"),previousProduct=productSelect.value,availableProducts=catalogProducts(loc);productSelect.innerHTML=availableProducts.map(p=>'<option value="'+esc(p.id)+'">'+esc(pname(p))+'</option>').join("");if(availableProducts.some(p=>p.id===previousProduct))productSelect.value=previousProduct;const p=product(productSelect.value),select=$("purchaseReturnBatch");
const prior=select.value;
const batches=p?db.batches.filter(b=>b.productId===p.id&&b.location===loc&&Number(b.qty)>0&&db.purchases.some(x=>x.id===b.purchaseId&&x.supplierId===supplierId)).sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||""))):[];
select.innerHTML=batches.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.barcode||b.id.slice(0,8))+' · Available '+Number(b.qty)+' · Cost '+(b.costVerified?'₹'+Number(b.unitCost).toFixed(2):'Unverified')+'</option>').join("")||'<option value="">No returnable purchase batch</option>';
if(batches.some(b=>b.id===prior))select.value=prior;
const mobile=p&&p.type==="mobile";$("purchaseReturnMobileWrap").style.display=mobile?"block":"none";$("purchaseReturnAccessoryWrap").style.display=mobile?"none":"block";
const batch=batches.find(b=>b.id===select.value);
$("purchaseReturnImei").innerHTML=mobile?db.devices.filter(d=>d.productId===p.id&&d.location===loc&&d.batchId===batch?.id).map(d=>'<option value="'+esc(d.imei)+'">'+esc(d.imei)+'</option>').join(""):"";
if(mobile&&!$("purchaseReturnImei").options.length)$("purchaseReturnImei").innerHTML='<option value="">No IMEI in selected batch</option>';
if(!mobile&&batch)$("purchaseReturnQty").max=Number(batch.qty);
}
function renderPurchaseReturns(){
const q=($("purchaseReturnSearch")?.value||"").toLowerCase();
$("purchaseReturnRows").innerHTML=db.purchaseReturns.slice().reverse().filter(x=>locationVisible(x.location)&&(x.supplier+" "+pname(product(x.productId)||{})+" "+(x.reference||"")+" "+x.reason).toLowerCase().includes(q)).map(x=>'<tr><td>'+date(x.at)+'</td><td>'+esc(x.supplier)+'</td><td>'+esc(pname(product(x.productId)||{}))+'</td><td>'+esc(x.imei||x.qty+" units")+'</td><td>'+esc(x.location)+'</td><td>₹'+Number(x.unitCost||0).toFixed(2)+'</td><td>'+esc(x.reason)+(x.reference?' / '+esc(x.reference):'')+'</td></tr>').join("")||'<tr><td colspan="7">No purchase returns yet</td></tr>';
}
async function renderSqlitePurchaseHistory(){
 const body=$("sqlitePurchaseRows"),status=$("sqlitePurchaseHistoryStatus");
 if(!body||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 body.innerHTML="<tr><td colspan='10'>Loading purchase records…</td></tr>";
 try{
  const rows=await window.shekhDesktop.getPurchaseHistory({token:window.shekhDesktopSession.token});
  const q=String($("purchaseSearch")?.value||"").trim().toLowerCase();
  const filtered=rows.filter(p=>(String(p.purchase_number||"")+" "+String(p.supplier_name||"")+" "+String(p.location_name||"")).toLowerCase().includes(q));
  body.innerHTML=filtered.map(p=>"<tr><td>"+esc(p.purchase_number)+"</td><td>"+date(p.supplier_bill_date||p.created_at)+(p.supplier_bill_date?"<small class='muted'>Bill date</small>":"<small class='muted'>Received date</small>")+"</td><td>"+esc(p.supplier_name||"—")+"</td><td>"+esc(p.location_name)+"</td><td>"+Number(p.item_count||0)+"</td><td>"+Number(p.total_units||0)+"</td><td>"+formatMoney(p.subtotal_minor/100)+"</td><td>"+formatMoney(p.tax_minor/100)+"</td><td><strong>"+formatMoney(p.total_minor/100)+"</strong></td><td><button type='button' class='secondary' data-sqlite-purchase-id='"+esc(p.id)+"'>View</button></td></tr>").join("")||"<tr><td colspan='10'>No purchase records found.</td></tr>";
  status.textContent=filtered.length+" purchase record(s). Owner-only read-only view.";
  body.querySelectorAll("button[data-sqlite-purchase-id]").forEach(button=>button.addEventListener("click",()=>showSqlitePurchaseDetails(button.dataset.sqlitePurchaseId)));
 }catch(error){body.innerHTML="<tr><td colspan='10'>Could not load purchase records.</td></tr>";status.textContent=error.message||"Purchase history could not be loaded.";}
}
async function showSqlitePurchaseDetails(purchaseId){
 const target=$("sqlitePurchaseDetails");if(!target)return;
 target.style.display="block";target.innerHTML="<p class='muted'>Loading purchase details…</p>";
 try{
  const result=await window.shekhDesktop.getPurchaseDetails({token:window.shekhDesktopSession.token,purchaseId});
  const p=result.purchase;
  target.innerHTML="<h3>Purchase "+esc(p.purchase_number)+"</h3><p class='muted'>"+esc(p.supplier_name||"—")+" · "+esc(p.location_name)+" · Bill date: "+date(p.supplier_bill_date||p.created_at)+" · Received: "+date(p.created_at)+"</p><div class='tablewrap'><table><thead><tr><th>Product</th><th>Type</th><th>Qty</th><th>IMEI(s)</th><th>Purchase Cost / Unit</th><th>GST</th><th>Returned Good / Damaged</th><th>Line Total</th><th>Batch</th></tr></thead><tbody>"+result.items.map(item=>"<tr><td>"+esc(item.product_name)+"</td><td>"+esc(item.product_type)+"</td><td>"+Number(item.quantity)+"</td><td>"+esc(item.imeis||"—")+"</td><td>"+formatMoney(item.unit_cost_minor/100)+"</td><td>"+Number(item.gst_percent||0)+"%</td><td>"+formatMoney(item.line_total_minor/100)+"</td><td>"+esc(item.batch_number||"—")+"</td></tr>").join("")+"</tbody></table></div><p><strong>Subtotal: "+formatMoney(p.subtotal_minor/100)+" · GST: "+formatMoney(p.tax_minor/100)+" · Total: "+formatMoney(p.total_minor/100)+"</strong></p>";
  target.scrollIntoView({behavior:"smooth",block:"nearest"});
 }catch(error){target.innerHTML="<p role='alert'>"+esc(error.message)+"</p>";}
}
function bindSqlitePurchaseHistory(){
 const button=$("refreshSqlitePurchaseHistory");if(button&&!button.dataset.bound){button.dataset.bound="1";button.addEventListener("click",renderSqlitePurchaseHistory);}
 renderSqlitePurchaseHistory();
}
async function renderSqliteSupplierSummary(){
 const body=$("sqliteSupplierSummaryRows"),status=$("sqliteSupplierSummaryStatus");
 if(!body||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 body.innerHTML="<tr><td colspan='5'>Loading supplier accounts…</td></tr>";
 try{
  const rows=await window.shekhDesktop.getSupplierAccountSummary({token:window.shekhDesktopSession.token});
  body.innerHTML=rows.map(s=>{
   const balance=Number(s.purchases_minor||0)-Number(s.returns_minor||0)-Number(s.payments_minor||0);
   return "<tr><td>"+esc(s.name)+"</td><td>"+formatMoney(Number(s.purchases_minor||0)/100)+"</td><td>"+formatMoney(Number(s.returns_minor||0)/100)+"</td><td>"+formatMoney(Number(s.payments_minor||0)/100)+"</td><td><strong>"+formatMoney(Math.abs(balance)/100)+(balance<0?" Advance":" Due")+"</strong></td></tr>";
  }).join("")||"<tr><td colspan='5'>No supplier accounts found yet. Add a supplier and record a purchase to begin.</td></tr>";
  status.textContent=rows.length+" supplier account(s). Purchases − returns − payments; owner view.";
 }catch(error){
  body.innerHTML="<tr><td colspan='5'>Could not load supplier accounts.</td></tr>";
  status.textContent=error.message||"Supplier accounts could not be loaded.";
 }
}
let sqliteActiveTransferId="";
let sqlitePendingMobileItemId="";
let sqliteTransferProductTypes=new Map();
let sqliteTransferCart=[];
function renderSqliteTransferCart(){const body=$("sqliteTransferCartRows");if(!body)return;body.innerHTML=sqliteTransferCart.map((item,index)=>`<tr><td>${index+1}</td><td>${esc(item.productName)}</td><td>${Number(item.availableQuantity??0)}</td><td>${item.productType==="mobile"?item.deviceIds.length+" IMEI(s)":item.quantity+" units"}</td><td><button type="button" class="secondary" data-transfer-cart-remove="${index}">Remove</button></td></tr>`).join("")||'<tr><td colspan="5">No items added yet.</td></tr>';const table=body.closest("#sqliteTransferCartWrap")?.querySelector("table");if(table){table.style.setProperty("width","100%","important");table.style.setProperty("min-width","0","important");table.style.setProperty("table-layout","fixed","important");}body.querySelectorAll("[data-transfer-cart-remove]").forEach(button=>button.addEventListener("click",()=>{sqliteTransferCart.splice(Number(button.dataset.transferCartRemove),1);delete $("sqliteTransferForm").dataset.requestKey;renderSqliteTransferCart();}));}
function selectedValues(select){return Array.from(select?.selectedOptions||[]).map(option=>option.value).filter(Boolean);}
async function getSqliteTransferAvailableCount(productId,locationId,productType){if(!productId||!locationId)return 0;const token=window.shekhDesktopSession.token;if(productType==="mobile"){const devices=await window.shekhDesktop.getAvailableDevices({token,filters:{locationId,productId}});return devices.length;}const batches=await window.shekhDesktop.getAvailableBatches({token,filters:{locationId,productId}});return batches.reduce((sum,batch)=>sum+Number(batch.quantityRemaining||0),0);}
async function refreshSqliteTransferAvailability(){const productId=$("sqliteTransferProduct")?.value,locationId=$("sqliteTransferFrom")?.value,product=sqliteTransferProductTypes.get(productId),node=$("sqliteTransferAvailable");if(!node)return;node.textContent="Loading…";try{node.textContent=String(await getSqliteTransferAvailableCount(productId,locationId,product?.product_type));}catch(error){node.textContent="—";const status=$("sqliteTransferStatus");if(status)status.textContent=error.message||"Available stock could not be loaded.";}}
async function refreshSqliteTransferImeis(){
 const productId=$("sqliteTransferProduct").value,locationId=$("sqliteTransferFrom").value,product=sqliteTransferProductTypes.get(productId),wrap=$("sqliteTransferImeiWrap"),qtyWrap=$("sqliteTransferQtyWrap"),list=$("sqliteTransferImeis");
 const mobile=product?.product_type==="mobile",ownerMobile=mobile&&window.shekhDesktopSession?.role==="owner";
 $("sqliteTransferQty").required=!ownerMobile;list.required=ownerMobile;
 if(!ownerMobile){wrap.style.display="none";qtyWrap.style.display="block";list.innerHTML="";return;}
 wrap.style.display="block";qtyWrap.style.display="none";list.innerHTML="";
 if(!locationId)return;
 try{const devices=await window.shekhDesktop.getAvailableDevices({token:window.shekhDesktopSession.token,filters:{locationId,productId}});list.innerHTML=devices.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.imei)+'</option>').join("")||'<option disabled>No available IMEIs at this location</option>';Array.from(list.options).forEach(option=>{option.selected=false;});}
 catch(error){$("sqliteTransferStatus").textContent=error.message||"Could not load available IMEIs.";}
}
async function loadSqliteTransferDetails(){
 if(!sqliteActiveTransferId)return;const token=window.shekhDesktopSession?.token,status=$("sqliteTransferStatus");
 try{
  const data=await window.shekhDesktop.getTransferDetails({token,transferId:sqliteActiveTransferId}),t=data.transfer,items=data.items||[],isOwner=window.shekhDesktopSession?.role==="owner";
  $("sqliteTransferActions").style.display="block";
  const requestedAt=t.created_at?new Date(String(t.created_at).replace(" ","T")):null;
  const dateLabel=requestedAt&&!Number.isNaN(requestedAt.getTime())?requestedAt.toLocaleString():(t.created_at||"Date unavailable");
  $("sqliteTransferDetails").textContent=t.transfer_number+" · "+t.from_location_name+" → "+t.to_location_name+" · "+t.status+" · Requested "+dateLabel+" · "+items.map(item=>item.product_name+": "+Number(item.requested_quantity)+" requested / "+Number(item.dispatched_quantity)+" dispatched / "+Number(item.received_quantity)+" received"+(item.product_type==="mobile"?" · IMEIs: "+(item.devices||[]).map(d=>d.imei+" ("+d.status+")").join(", "):"")).join(" | ");
  $("sqliteTransferApprove").style.display=isOwner&&t.status==="requested"?"inline-block":"none";
  $("sqliteTransferReject").style.display=isOwner&&t.status==="requested"?"inline-block":"none";
  const approvalWrap=$("sqliteTransferApproveImeiWrap"),mobileItems=isOwner&&t.status==="requested"?items.filter(item=>item.product_type==="mobile"):[];
  approvalWrap.innerHTML="";approvalWrap.style.display=mobileItems.length?"block":"none";
  for(const item of mobileItems){
   const available=await window.shekhDesktop.getAvailableDevices({token,filters:{locationId:t.from_location_id,productId:item.product_id}});
   const row=document.createElement("div");row.className="transfer-imei-assignment";
   row.innerHTML='<label>Owner: assign IMEIs for '+esc(item.product_name)+' ('+Number(item.requested_quantity)+')</label><select multiple size="5" data-transfer-assign-item="'+esc(item.id)+'" style="min-height:100px;width:100%"></select>';
   const select=row.querySelector("select");select.innerHTML=available.map(device=>'<option value="'+esc(device.id)+'">'+esc(device.imei)+'</option>').join("")||'<option disabled>No available IMEIs at source</option>';approvalWrap.appendChild(row);
  }
  $("sqliteTransferDispatch").style.display=t.status==="approved"?"inline-block":"none";
  const receiveWrap=$("sqliteTransferReceiveWrap"),receiveItems=$("sqliteTransferReceiveItems");receiveItems.innerHTML="";
  const pendingItems=items.filter(item=>Number(item.dispatched_quantity)>Number(item.received_quantity));
  receiveWrap.style.display=pendingItems.length?"block":"none";
  for(const item of pendingItems){
   const remaining=Number(item.dispatched_quantity)-Number(item.received_quantity),row=document.createElement("div");row.className="transfer-receive-item";
   if(item.product_type==="mobile"){
    const pending=(item.devices||[]).filter(device=>device.status==="dispatched");
    row.innerHTML='<label>'+esc(item.product_name)+' · '+remaining+' IMEI(s) awaiting receipt</label><select multiple size="5" data-transfer-receive-imeis="'+esc(item.id)+'" style="min-height:100px;width:100%"></select><small class="muted">Select only IMEIs physically received.</small>';
    row.querySelector("select").innerHTML=pending.map(device=>'<option value="'+esc(device.device_id)+'">'+esc(device.imei)+'</option>').join("")||'<option disabled>No dispatched IMEIs awaiting receipt</option>';
   }else{
    row.innerHTML='<label>'+esc(item.product_name)+' · '+remaining+' unit(s) awaiting receipt</label><input type="number" min="1" max="'+remaining+'" value="'+remaining+'" data-transfer-receive-qty="'+esc(item.id)+'">';
   }
   receiveItems.appendChild(row);
  }
  if(status)status.textContent=t.status==="requested"?"Awaiting owner approval. Stock has not moved.":t.status==="approved"?"Approved. Dispatch from the source, then record the actual quantities or IMEIs received at the destination.":pendingItems.length?"Record the actual quantities or IMEIs received at the destination.":"All dispatched items have been received.";
 }catch(error){if(status)status.textContent=error.message||"Transfer details could not be loaded.";}
}
function setSqliteTransferDate(){const field=$("sqliteTransferDate");if(!field)return;const now=new Date();field.value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");}
async function bindNormalizedTransfer(){
 const form=$("sqliteTransferForm");if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 setSqliteTransferDate();
 if(!form.dataset.bound){
  form.dataset.bound="1";form.addEventListener("input",()=>delete form.dataset.requestKey);form.addEventListener("change",()=>delete form.dataset.requestKey);
  $("sqliteTransferProduct").addEventListener("change",()=>{void refreshSqliteTransferImeis();void refreshSqliteTransferAvailability();});
  $("sqliteTransferAddItem").addEventListener("click",async()=>{
   const status=$("sqliteTransferStatus"),productId=$("sqliteTransferProduct").value,product=sqliteTransferProductTypes.get(productId),mobile=product?.product_type==="mobile",ownerMobile=mobile&&window.shekhDesktopSession?.role==="owner",deviceIds=ownerMobile?selectedValues($("sqliteTransferImeis")):[],quantity=ownerMobile?deviceIds.length:Number($("sqliteTransferQty").value);
   if(!productId||!Number.isInteger(quantity)||quantity<1){if(status)status.textContent=mobile?"Select at least one exact mobile IMEI.":"Enter a valid quantity before adding the item.";return;}
   let availableQuantity=0;try{availableQuantity=await getSqliteTransferAvailableCount(productId,$("sqliteTransferFrom").value,product?.product_type);}catch(error){if(status)status.textContent=error.message||"Could not verify available stock.";return;}if(quantity>availableQuantity){if(status)status.textContent="Only "+availableQuantity+" unit(s) are available at the selected source location.";return;}
   const existingDevices=new Set(sqliteTransferCart.flatMap(item=>item.deviceIds||[]));
   if(deviceIds.some(id=>existingDevices.has(id))){if(status)status.textContent="An IMEI is already included in this transfer list.";return;}
   const existing=sqliteTransferCart.find(item=>item.productId===productId&&item.productType!=="mobile"&&!mobile);
   if(existing){existing.quantity+=quantity;existing.availableQuantity=availableQuantity;}
   else sqliteTransferCart.push({productId,productName:product.name,productType:product.product_type,quantity,deviceIds,availableQuantity});
   if(ownerMobile)Array.from($("sqliteTransferImeis").options).forEach(option=>{if(deviceIds.includes(option.value))option.selected=false;});
   else $("sqliteTransferQty").value="1";
   delete form.dataset.requestKey;renderSqliteTransferCart();if(status)status.textContent=product.name+" added to transfer list.";
  });
  $("sqliteTransferFrom").addEventListener("change",()=>{void refreshSqliteTransferImeis();void refreshSqliteTransferAvailability();});
  form.addEventListener("reset",()=>{setTimeout(()=>{sqliteTransferCart=[];renderSqliteTransferCart();setSqliteTransferDate();const from=$("sqliteTransferFrom"),to=$("sqliteTransferTo");if(from&&to&&from.value===to.value){const next=Array.from(to.options).find(option=>option.value!==from.value);if(next)to.value=next.value;}void refreshSqliteTransferImeis();void refreshSqliteTransferAvailability();},0);});
  form.addEventListener("submit",async e=>{
   e.preventDefault();const status=$("sqliteTransferStatus"),fromLocationId=$("sqliteTransferFrom").value,toLocationId=$("sqliteTransferTo").value;
   if(!fromLocationId||!toLocationId||fromLocationId===toLocationId||!sqliteTransferCart.length){if(status)status.textContent="Choose two different locations and add at least one item to the transfer list.";return;}
   const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
   try{const items=sqliteTransferCart.map(item=>({productId:item.productId,quantity:item.quantity,...(item.productType==="mobile"?{deviceIds:item.deviceIds}:{})}));const result=await window.shekhDesktop.createTransfer({token:window.shekhDesktopSession.token,transfer:{fromLocationId,toLocationId,items,idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID()))}});delete form.dataset.requestKey;sqliteTransferCart=[];renderSqliteTransferCart();sqliteActiveTransferId=result.transferId;if(status)status.textContent="Transfer request "+result.transferNumber+" created with "+items.length+" item line(s).";await loadSqliteTransferDetails();await renderSqliteOperationalHistory();}
   catch(error){if(status)status.textContent=error.message||"Transfer request could not be created.";}finally{if(button)button.disabled=false;}
  });
  $("sqliteTransferApprove").addEventListener("click",async()=>{const status=$("sqliteTransferStatus");try{const data=await window.shekhDesktop.getTransferDetails({token:window.shekhDesktopSession.token,transferId:sqliteActiveTransferId}),deviceAssignments=[];for(const item of data.items.filter(row=>row.product_type==="mobile")){const select=document.querySelector(`[data-transfer-assign-item="${item.id}"]`),deviceIds=selectedValues(select);if(deviceIds.length!==Number(item.requested_quantity))throw new Error("Select exactly "+item.requested_quantity+" available IMEI(s) for "+item.product_name+".");deviceAssignments.push({itemId:item.id,deviceIds});}await window.shekhDesktop.approveTransfer({token:window.shekhDesktopSession.token,transferId:sqliteActiveTransferId,deviceAssignments});if(status)status.textContent="Transfer request approved. It can now be dispatched.";await loadSqliteTransferDetails();await renderSqliteOperationalHistory();}catch(error){if(status)status.textContent=error.message||"Transfer approval failed."; }});
  $("sqliteTransferReject").addEventListener("click",async()=>{const status=$("sqliteTransferStatus");try{if(!confirm("Reject this transfer request?"))return;await window.shekhDesktop.rejectTransfer({token:window.shekhDesktopSession.token,transferId:sqliteActiveTransferId,reason:"Rejected by owner"});if(status)status.textContent="Transfer request rejected. No stock was moved.";await loadSqliteTransferDetails();await renderSqliteOperationalHistory();}catch(error){if(status)status.textContent=error.message||"Transfer rejection failed."; }});
  $("sqliteTransferDispatch").addEventListener("click",async()=>{const status=$("sqliteTransferStatus");try{await window.shekhDesktop.dispatchTransfer({token:window.shekhDesktopSession.token,transferId:sqliteActiveTransferId});if(status)status.textContent="Transfer dispatched. Record the actual received quantity or IMEIs at the destination.";await loadSqliteTransferDetails();await renderSqliteOperationalHistory();}catch(error){if(status)status.textContent=error.message||"Transfer could not be dispatched."; }});
  $("sqliteTransferReceive").addEventListener("click",async()=>{
   const status=$("sqliteTransferStatus");
   try{
    const data=await window.shekhDesktop.getTransferDetails({token:window.shekhDesktopSession.token,transferId:sqliteActiveTransferId}),receipts=[];
    for(const item of data.items){
     const remaining=Number(item.dispatched_quantity)-Number(item.received_quantity);if(remaining<=0)continue;
     if(item.product_type==="mobile"){
      const select=document.querySelector(`[data-transfer-receive-imeis="${item.id}"]`),deviceIds=selectedValues(select);if(deviceIds.length)receipts.push({itemId:item.id,quantity:deviceIds.length,deviceIds});
     }else{
      const input=document.querySelector(`[data-transfer-receive-qty="${item.id}"]`);if(!input)continue;const quantity=Number(input.value);if(!Number.isInteger(quantity)||quantity<1||quantity>remaining)throw new Error("Enter a valid received quantity for "+item.product_name+".");receipts.push({itemId:item.id,quantity});
     }
    }
    if(!receipts.length)throw new Error("Enter received quantities or select the IMEIs physically received.");
    await window.shekhDesktop.receiveTransfer({token:window.shekhDesktopSession.token,transferId:sqliteActiveTransferId,items:receipts});if(status)status.textContent="Receipt recorded. Transfer status has been updated.";await loadSqliteTransferDetails();await renderSqliteOperationalHistory();await renderSqliteInventoryOverview();
   }catch(error){if(status)status.textContent=error.message||"Transfer receipt could not be recorded.";}
  });
 }
 try{
  const token=window.shekhDesktopSession.token,locations=await window.shekhDesktop.getLocations({token}),products=await window.shekhDesktop.getProducts({token}),from=$("sqliteTransferFrom"),to=$("sqliteTransferTo"),prod=$("sqliteTransferProduct"),oldFrom=from.value,oldTo=to.value,oldProd=prod.value;
  const options=locations.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");from.innerHTML=options;to.innerHTML=options;
  sqliteTransferProductTypes=new Map(products.map(x=>[x.id,x]));prod.innerHTML=products.filter(x=>["accessory","other","mobile"].includes(x.product_type)).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+(x.product_type==="mobile"?" · Mobile":"")+'</option>').join("");
  if(locations.some(x=>x.id===oldFrom))from.value=oldFrom;if(locations.some(x=>x.id===oldTo))to.value=oldTo;else if(!oldTo){const defaultDestination=locations.find(x=>x.id!==from.value);if(defaultDestination)to.value=defaultDestination.id;}if(products.some(x=>x.id===oldProd))prod.value=oldProd;
  await refreshSqliteTransferImeis();await refreshSqliteTransferAvailability();renderSqliteTransferCart();
  if(!locations.length||!prod.options.length){const status=$("sqliteTransferStatus");if(status)status.textContent="Add at least one shop or godown and an active product before creating a transfer.";}
 }catch(error){const status=$("sqliteTransferStatus");if(status)status.textContent=error.message||"Transfer setup could not be loaded.";}
}
let sqliteSaleProducts=[],sqliteSaleBatches=[],sqliteSaleDevices=[],sqliteSaleCart=[];
function renderSqliteSaleCart(){
 const body=$("sqliteSaleCartRows");if(!body)return;
 body.innerHTML=sqliteSaleCart.map((item,index)=>'<tr><td>'+esc(item.productName)+'</td><td>'+esc(item.imei||String(item.quantity)+" units")+'</td><td>'+formatMoney(item.unitPriceMinor/100)+'</td><td>'+Number(item.gstPercent)+'% '+(item.priceIncludesGst?'Inclusive':'Exclusive')+'</td><td>'+formatMoney(item.quantity*item.unitPriceMinor/100)+'</td><td><button type="button" class="secondary" data-sqlite-sale-remove="'+index+'">Remove</button></td></tr>').join("")||'<tr><td colspan="6">No items added yet.</td></tr>';
 body.querySelectorAll("[data-sqlite-sale-remove]").forEach(button=>button.addEventListener("click",()=>{sqliteSaleCart.splice(Number(button.dataset.sqliteSaleRemove),1);delete $("sqliteSaleEntryForm").dataset.requestKey;renderSqliteSaleCart();}));
 const count=sqliteSaleCart.reduce((sum,item)=>sum+Number(item.quantity||1),0),countNode=$("sqliteSaleItemCount"),hint=$("sqliteSaleSummaryHint");
 if(countNode)countNode.textContent=String(count);
 if(hint)hint.textContent=sqliteSaleCart.length?sqliteSaleCart.length+" product line"+(sqliteSaleCart.length===1?"":"s")+" added. Review the bill items, apply any permitted discount and choose payment.":"Scan a barcode or add a product to begin.";
}
function syncSqliteSaleDevicePrice(){const device=sqliteSaleDevices.find(x=>x.id===$("sqliteSaleImei").value);if(device&&Number.isSafeInteger(Number(device.selling_price_minor))&&Number(device.selling_price_minor)>=0)$("sqliteSalePrice").value=(Number(device.selling_price_minor)/100).toFixed(2);}
async function syncSqliteSaleProduct(){
 const p=sqliteSaleProducts.find(x=>x.id===$("sqliteSaleProduct").value),locationId=$("sqliteSaleLocation").value,mobile=p?.product_type==="mobile";
 $("sqliteSaleImeiWrap").style.display=mobile?"block":"none";$("sqliteSaleAccessoryWrap").style.display=mobile?"none":"block";$("sqliteSaleBatchWrap").style.display=mobile?"none":"block";
 $("sqliteSaleBatch").innerHTML='<option value="">Automatic FIFO</option>';sqliteSaleBatches=[];sqliteSaleDevices=[];
 if(!p)return;
 $("sqliteSalePrice").value=(Number(p.selling_price_minor||0)/100).toFixed(2);$("sqliteSaleGst").value=Number(p.gst_percent||0);
 if(mobile){sqliteSaleDevices=(await window.shekhDesktop.getAvailableDevices({token:window.shekhDesktopSession.token,filters:{locationId,productId:p.id}})).filter(x=>x.status==="in_stock");$("sqliteSaleImei").innerHTML=sqliteSaleDevices.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.imei)+'</option>').join("")||'<option value="">No available IMEI</option>';syncSqliteSaleDevicePrice();}
 else{sqliteSaleBatches=await window.shekhDesktop.getAvailableBatches({token:window.shekhDesktopSession.token,filters:{locationId,productId:p.id}});$("sqliteSaleBatch").innerHTML='<option value="">Automatic FIFO</option>'+sqliteSaleBatches.map(b=>'<option value="'+esc(b.id)+'" data-price="'+Number(b.sellingPriceMinor||0)+'" data-qty="'+Number(b.quantityRemaining)+'">'+esc(b.batchNumber||"Batch")+' · '+Number(b.quantityRemaining)+' units'+(b.barcode?' · '+esc(b.barcode):'')+'</option>').join("");}
}
async function bindNormalizedSaleEntry(){
 const form=$("sqliteSaleEntryForm");if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 if(!form.dataset.bound){
  form.dataset.bound="1";
  const ownerSession=window.shekhDesktopSession.role==="owner";
  $("sqliteSalePrice").readOnly=!ownerSession;$("sqliteSaleGst").readOnly=!ownerSession;
  if(!ownerSession){$("sqliteSaleDiscount").readOnly=true;$("sqliteSaleDiscount").value="0";}
  $("sqliteSaleProduct").addEventListener("change",syncSqliteSaleProduct);$("sqliteSaleLocation").addEventListener("change",syncSqliteSaleProduct);$("sqliteSaleImei").addEventListener("change",syncSqliteSaleDevicePrice);
  $("sqliteSaleBatch").addEventListener("change",()=>{const option=$("sqliteSaleBatch").selectedOptions[0],price=Number(option?.dataset.price||0);if($("sqliteSaleBatch").value&&price>=0)$("sqliteSalePrice").value=(price/100).toFixed(2);});
  let normalizedSaleBarcodeTimer=null,normalizedSaleBarcodeProcessing=false;
  const processNormalizedSaleBarcode=async()=>{const field=$("sqliteSaleBarcode"),code=field.value.trim();if(!code||normalizedSaleBarcodeProcessing)return;field.value="";normalizedSaleBarcodeProcessing=true;const status=$("sqliteSaleEntryStatus");try{if(/^\d{15}$/.test(code)){const devices=await window.shekhDesktop.getAvailableDevices({token:window.shekhDesktopSession.token,filters:{locationId:$("sqliteSaleLocation").value}}),device=devices.find(x=>x.imei===code&&x.status==="in_stock");if(!device)throw new Error("This IMEI is not available at the selected shop.");$("sqliteSaleProduct").value=device.product_id;await syncSqliteSaleProduct();$("sqliteSaleImei").value=device.id;syncSqliteSaleDevicePrice();}else{const batch=await window.shekhDesktop.getBatchByBarcode({token:window.shekhDesktopSession.token,filters:{locationId:$("sqliteSaleLocation").value,barcode:code}});if(batch){const product=sqliteSaleProducts.find(x=>x.id===batch.product_id);if(!product||product.product_type==="mobile")throw new Error("This batch barcode is not linked to a sellable accessory.");$("sqliteSaleProduct").value=product.id;await syncSqliteSaleProduct();$("sqliteSaleBatch").value=batch.id;$("sqliteSalePrice").value=(Number(batch.unit_selling_price_minor||0)/100).toFixed(2);}else{const product=sqliteSaleProducts.find(x=>x.barcode&&String(x.barcode).toLowerCase()===code.toLowerCase());if(!product)throw new Error("Product or batch barcode not found in normalized catalog.");if(product.product_type==="mobile")throw new Error("Scan the individual mobile IMEI, not the shared product barcode.");$("sqliteSaleProduct").value=product.id;await syncSqliteSaleProduct();}}$("sqliteSaleAddItem").click();}catch(error){if(status)status.textContent=error.message||"Barcode could not be added to the invoice.";field.select();}finally{normalizedSaleBarcodeProcessing=false;if(field.value.trim())processNormalizedSaleBarcode();}};
  $("sqliteSaleBarcode").addEventListener("input",()=>{clearTimeout(normalizedSaleBarcodeTimer);if(!$("sqliteSaleBarcode").value.trim())return;normalizedSaleBarcodeTimer=setTimeout(()=>processNormalizedSaleBarcode(),450);});
  $("sqliteSaleBarcode").addEventListener("change",()=>{clearTimeout(normalizedSaleBarcodeTimer);processNormalizedSaleBarcode();});
  $("sqliteSaleBarcode").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();clearTimeout(normalizedSaleBarcodeTimer);processNormalizedSaleBarcode();}});
  form.addEventListener("input",()=>delete form.dataset.requestKey);
  $("sqliteSaleAddItem").addEventListener("click",()=>{
   const p=sqliteSaleProducts.find(x=>x.id===$("sqliteSaleProduct").value),mobile=p?.product_type==="mobile",device=mobile?sqliteSaleDevices.find(x=>x.id===$("sqliteSaleImei").value):null,quantity=mobile?1:Number($("sqliteSaleQty").value),price=Math.round(Number($("sqliteSalePrice").value)*100),gst=Number($("sqliteSaleGst").value),batchId=mobile?null:($("sqliteSaleBatch").value||null),batch=sqliteSaleBatches.find(x=>x.id===batchId);
   if(!p||!Number.isInteger(quantity)||quantity<1||!Number.isSafeInteger(price)||price<0||!Number.isFinite(gst)||gst<0||gst>100||(mobile&&!device)){ $("sqliteSaleEntryStatus").textContent="Check product, available stock/IMEI, quantity, price and GST.";return;}
   if(mobile&&sqliteSaleCart.some(item=>item.deviceId===device.id)){$("sqliteSaleEntryStatus").textContent="This mobile IMEI is already added to the invoice.";return;}
   const batchAlreadyInCart=batch?sqliteSaleCart.filter(item=>item.batchId===batch.id).reduce((total,item)=>total+Number(item.quantity||0),0):0;
   if(batch&&batchAlreadyInCart+quantity>Number(batch.quantityRemaining||0)){$("sqliteSaleEntryStatus").textContent="Invoice quantity would exceed the selected batch's available stock.";return;}
   const alreadyInCart=sqliteSaleCart.filter(item=>item.productId===p.id).reduce((total,item)=>total+Number(item.quantity||0),0);
   const available=sqliteSaleBatches.reduce((n,x)=>n+Number(x.quantityRemaining||0),0);
   if(!mobile&&alreadyInCart+quantity>available){$("sqliteSaleEntryStatus").textContent="Invoice quantity would exceed total available stock for this product.";return;}
   sqliteSaleCart.push({productId:p.id,productName:p.name,quantity,unitPriceMinor:price,gstPercent:gst,priceIncludesGst:p.sale_tax_type==="inclusive",...(device?{deviceId:device.id,imei:device.imei}:{}),...(batch?{batchId:batch.id}:{})});delete form.dataset.requestKey;renderSqliteSaleCart();$("sqliteSaleQty").value="1";$("sqliteSaleEntryStatus").textContent="Item added to the invoice.";
  });
  form.addEventListener("submit",async e=>{
   e.preventDefault();const status=$("sqliteSaleEntryStatus"),discountMinor=Math.round(Number($("sqliteSaleDiscount").value||0)*100);if(!sqliteSaleCart.length||!Number.isSafeInteger(discountMinor)||discountMinor<0){if(status)status.textContent="Add invoice items and enter a valid discount.";return;}
   const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
   try{const isOwner=window.shekhDesktopSession.role==="owner";const sale={locationId:$("sqliteSaleLocation").value,invoiceType:$("sqliteSaleInvoiceType").value,customerStateCode:$("sqliteSaleCustomerState").value.trim(),paymentMethod:$("sqliteSalePayment").value,paymentReference:$("sqliteSalePaymentReference").value.trim(),customerName:$("sqliteSaleCustomer").value.trim(),customerPhone:$("sqliteSalePhone").value.trim(),discountMinor,idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID())),items:sqliteSaleCart.map(({productId,quantity,unitPriceMinor,gstPercent,priceIncludesGst,deviceId,batchId})=>({productId,quantity,...(isOwner?{unitPriceMinor,gstPercent,priceIncludesGst}:{}),...(deviceId?{deviceId}:{}),...(batchId?{batchId}:{})}))};const result=await window.shekhDesktop.createSale({token:window.shekhDesktopSession.token,sale});delete form.dataset.requestKey;sqliteSaleCart=[];renderSqliteSaleCart();form.reset();if(status)status.textContent="Invoice "+result.invoiceNumber+" completed. Total ₹"+(result.totalMinor/100).toFixed(2)+".";await renderSqliteSalesHistory();await renderSqliteInventoryOverview();await renderSqliteOperationalHistory();await bindNormalizedSaleEntry();}
   catch(error){if(status)status.textContent=error.message||"SQLite sale could not be completed.";}
   finally{if(button)button.disabled=false;}
  });
 }
 try{setStockOutDate();const token=window.shekhDesktopSession.token,[locations,products]=await Promise.all([window.shekhDesktop.getLocations({token}),window.shekhDesktop.getProducts({token})]);sqliteSaleProducts=products;const loc=$("sqliteSaleLocation"),prod=$("sqliteSaleProduct"),oldLoc=loc.value,oldProd=prod.value;loc.innerHTML=locations.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");const gstinHint=$("sqliteSaleGstinHint");const updateGstinHint=()=>{const selected=locations.find(x=>x.id===loc.value);if(gstinHint)gstinHint.textContent=selected?.gstin?"Shop GSTIN saved: "+selected.gstin:"This shop has no GSTIN saved. GST invoices will be blocked until the owner adds one.";};if(!loc.dataset.gstinHintBound){loc.dataset.gstinHintBound="1";loc.addEventListener("change",updateGstinHint);}updateGstinHint();prod.innerHTML=products.filter(x=>x.product_type!=="service").map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");if(locations.some(x=>x.id===oldLoc))loc.value=oldLoc;if(products.some(x=>x.id===oldProd))prod.value=oldProd;if(locations.length&&prod.options.length)await syncSqliteSaleProduct();else{const status=$("sqliteSaleEntryStatus");if(status)status.textContent="Add a shop or godown and at least one product before recording a purchase.";}}
 catch(error){const status=$("sqliteSaleEntryStatus");if(status)status.textContent=error.message||"Sale details could not be loaded.";}
}
let sqliteStockInProducts=[],sqliteStockInLocations=[];
async function bindNormalizedStockIn(){
 const form=$("stockForm");if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 const productSelect=$("stockProduct"),locationSelect=$("stockLocation"),scan=$("stockScanCode"),cost=$("stockUnitCost"),imeiWrap=$("stockMobile"),imeis=$("stockImeis"),qtyWrap=$("stockAccessory"),qty=$("stockQty"),statusId="stockInStatus";
 const status=()=>$(statusId);
 const syncType=(resetCost=false)=>{
  const p=sqliteStockInProducts.find(item=>item.id===productSelect.value),mobile=p?.product_type==="mobile";
  if(imeiWrap)imeiWrap.style.display=mobile?"flex":"none";
  if(qtyWrap)qtyWrap.style.display=mobile?"none":"flex";
  if(cost&&p&&(resetCost||!cost.value||Number(cost.value)<=0))cost.value=(Number(p.purchase_price_minor||0)/100).toFixed(2);
  if(qty&&!qty.value)qty.value="1";
 };
 const selectByBarcode=value=>{
  const code=String(value||"").trim().toUpperCase();
  if(!code)return false;
  const matches=sqliteStockInProducts.filter(p=>String(p.barcode||"").trim().toUpperCase()===code);
  if(matches.length!==1){if(status())status().textContent=matches.length?"More than one product uses this barcode. Select the product manually.":"No product matched this barcode. You can select it manually.";return false;}
  productSelect.value=matches[0].id;syncType(true);scan.value="";
  if(status())status().textContent="Product selected: "+matches[0].name+". Enter received quantity or IMEIs.";
  return true;
 };
 if(!form.dataset.normalizedStockInBound){
  form.dataset.normalizedStockInBound="1";
  form.addEventListener("submit",async event=>{
   event.preventDefault();event.stopImmediatePropagation();
   const message=status(),product=sqliteStockInProducts.find(p=>p.id===productSelect.value),locationId=locationSelect.value;
   if(!product||!locationId){if(message)message.textContent="Select a product and receiving location.";return;}
   const unitCostMinor=Math.round(Number(cost.value)*100);
   if(!Number.isSafeInteger(unitCostMinor)||unitCostMinor<0){if(message)message.textContent="Enter a valid purchase cost.";return;}
   const mobile=product.product_type==="mobile";
   const deviceImeis=mobile?imeis.value.split(/[\\n,]+/).map(value=>value.trim()).filter(Boolean):[];
   const quantity=mobile?deviceImeis.length:Number(qty.value);
   if(!Number.isSafeInteger(quantity)||quantity<1||(!mobile&&!Number.isSafeInteger(Number(qty.value)))){if(message)message.textContent=mobile?"Enter at least one 15-digit IMEI.":"Enter a valid whole-number quantity.";return;}
   if(mobile&&(deviceImeis.some(value=>!/^\\d{15}$/.test(value))||new Set(deviceImeis).size!==deviceImeis.length)){if(message)message.textContent="Every mobile device needs a unique 15-digit IMEI.";return;}
   const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
   try{
    const result=await window.shekhDesktop.createPurchase({token:window.shekhDesktopSession.token,purchase:{locationId,supplierName:"",purchaseNumber:"STOCK-IN-"+Date.now().toString(36).toUpperCase(),items:[{productId:product.id,quantity,unitCostMinor,unitSellingPriceMinor:Number(product.selling_price_minor||0),gstPercent:0,imeis:mobile?deviceImeis:[],batchNumber:"MANUAL-STOCK-IN"}],idempotencyKey:crypto.randomUUID()}});
    if(message)message.textContent="Stock received successfully. "+quantity+" unit(s) added to "+(sqliteStockInLocations.find(x=>x.id===locationId)?.name||"the selected location")+". Batch barcode generated.";
    cost.value=(unitCostMinor/100).toFixed(2);if(imeis)imeis.value="";if(qty)qty.value="1";
    await refreshSqliteCatalogCache();await renderSqliteInventoryOverview();
    form.dataset.requestKey="";
   }catch(error){if(message)message.textContent=error.message||"Stock could not be received.";}
   finally{if(button)button.disabled=false;}
  },true);
  productSelect.addEventListener("change",()=>syncType(true));
  scan.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();selectByBarcode(scan.value);}});
  scan.addEventListener("change",()=>selectByBarcode(scan.value));
 }
 try{
  const token=window.shekhDesktopSession.token;
  [sqliteStockInProducts,sqliteStockInLocations]=await Promise.all([window.shekhDesktop.getProducts({token}),window.shekhDesktop.getLocations({token})]);
  const oldProduct=productSelect.value,oldLocation=locationSelect.value;
  productSelect.innerHTML=sqliteStockInProducts.filter(p=>["mobile","accessory","other"].includes(p.product_type)).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name+(p.brand?" · "+p.brand:"")+(p.model?" "+p.model:""))+'</option>').join("");
  locationSelect.innerHTML=sqliteStockInLocations.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join("");
  if(sqliteStockInProducts.some(p=>p.id===oldProduct))productSelect.value=oldProduct;
  if(sqliteStockInLocations.some(item=>item.id===oldLocation))locationSelect.value=oldLocation;
  else if(sqliteStockInLocations.some(item=>item.name===activeLocation))locationSelect.value=sqliteStockInLocations.find(item=>item.name===activeLocation).id;
  syncType();
  const ownerCanReceive=window.shekhDesktopSession.role==="owner";
  form.querySelectorAll("input,select,textarea,button").forEach(control=>control.disabled=!ownerCanReceive);
  if(!ownerCanReceive&&status())status().textContent="Only the owner can receive new stock.";
  else if(status()&&status().textContent==="Only the owner can receive new stock.")status().textContent="";
 }catch(error){if(status())status().textContent=error.message||"Stock In setup could not be loaded.";}
}
async function syncSqlitePurchaseType(){
 const token=window.shekhDesktopSession?.token,products=await window.shekhDesktop.getProducts({token}),p=products.find(x=>x.id===$("sqlitePurchaseProduct").value),mobile=p?.product_type==="mobile";
 $("sqlitePurchaseMobileWrap").style.display=mobile?"block":"none";$("sqlitePurchaseQtyWrap").style.display=mobile?"none":"block";
 if(p){$("sqlitePurchaseCost").value=(Number(p.purchase_price_minor||0)/100).toFixed(2);$("sqlitePurchaseSelling").value=(Number(p.selling_price_minor||0)/100).toFixed(2);$("sqlitePurchaseGst").value=Number(p.gst_percent||0);}
}
async function bindNormalizedPurchase(){
 const form=$("sqlitePurchaseEntryForm");if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 const rows=$("sqlitePurchaseLines"),addButton=$("sqlitePurchaseAddLine"),status=$("sqlitePurchaseEntryStatus");
 let purchaseProducts=[];
 const lineElements=()=>Array.from(rows.querySelectorAll("[data-purchase-line]"));
 const options=()=>purchaseProducts.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name+(p.brand?' · '+p.brand:'')+(p.model?' '+p.model:''))+'</option>').join("");
 const money=value=>"₹"+(Number(value||0)/100).toFixed(2);
 const updateTotals=()=>{
  let subtotal=0,tax=0,valid=true;
  for(const row of lineElements()){
   const mobile=row.querySelector("[data-line-imei-wrap]").style.display!=="none";
   const qty=mobile?row.querySelector("[data-line-imeis]").value.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean).length:Number(row.querySelector("[data-line-qty]").value);
   const cost=Math.round(Number(row.querySelector("[data-line-cost]").value)*100),gst=Number(row.querySelector("[data-line-gst]").value);
   if(!Number.isInteger(qty)||qty<1||!Number.isSafeInteger(cost)||cost<0||!Number.isFinite(gst)||gst<0||gst>100){valid=false;row.querySelector("[data-line-total]").textContent="Complete this line to calculate its total";continue;}
   const line=qty*cost,lineTax=Math.round(line*gst/100);if(!Number.isSafeInteger(line)||!Number.isSafeInteger(lineTax)){valid=false;continue;}
   subtotal+=line;tax+=lineTax;row.querySelector("[data-line-total]").textContent=money(line+lineTax);
  }
  const total=subtotal+tax;if(!Number.isSafeInteger(total))valid=false;
  $("sqlitePurchaseSubtotal").textContent=money(subtotal);$("sqlitePurchaseTaxTotal").textContent=money(tax);$("sqlitePurchaseGrandTotal").textContent=money(total);
  $("sqlitePurchaseTotalLines").textContent=String(lineElements().length);
  return valid;
 };
 const setRowProduct=async(row,productId,keepValues=false)=>{
  const p=purchaseProducts.find(x=>x.id===productId),mobile=p?.product_type==="mobile";
  row.querySelector("[data-line-product]").value=p?.id||"";
  row.querySelector("[data-line-imei-wrap]").style.display=mobile?"block":"none";
  row.querySelector("[data-line-qty-wrap]").style.display="block";row.querySelector("[data-line-qty-wrap]").style.visibility=mobile?"hidden":"visible";
  if(p&&!keepValues){
   row.querySelector("[data-line-cost]").value=(Number(p.purchase_price_minor||0)/100).toFixed(2);
   row.querySelector("[data-line-selling]").value=(Number(p.selling_price_minor||0)/100).toFixed(2);
   row.querySelector("[data-line-gst]").value=Number(p.gst_percent||0);
  }
  updateTotals();
 };
 const rowTemplate=()=>'<article class="sqlite-purchase-line" data-purchase-line><div class="purchase-line-main"><div class="purchase-line-product"><select data-line-product required><option value="">Select product</option>'+options()+'</select><input data-line-scan autocomplete="off" placeholder="Scan barcode / IMEI"></div><div><input aria-label="Batch number" data-line-batch maxlength="80" placeholder="Batch no."></div><div data-line-qty-wrap><input aria-label="Received quantity" data-line-qty type="number" min="1" step="1" value="1"></div><div><input aria-label="Purchase cost per unit" data-line-cost type="number" min="0" step="0.01" value="0" required><small>₹ / unit</small></div><div><input aria-label="GST percent" data-line-gst type="number" min="0" max="100" step="0.01" value="0" required><small>% GST</small></div><div class="purchase-line-amount"><strong data-line-total>₹0.00</strong><input aria-label="Selling price per unit" data-line-selling type="number" min="0" step="0.01" value="0" required><small>Selling price</small></div><button type="button" class="purchase-line-remove" data-remove-purchase-line aria-label="Remove item">×</button></div><div data-line-imei-wrap class="purchase-line-imei" style="display:none"><label>Received IMEI(s), one per line</label><textarea data-line-imeis rows="2" placeholder="Each IMEI must contain 15 digits"></textarea></div></article>';
 const addLine=productId=>{
  rows.insertAdjacentHTML("beforeend",rowTemplate());
  const row=lineElements().at(-1);
  if(productId)setRowProduct(row,productId);else updateTotals();
  return row;
 };
 const scanLine=async row=>{
  const field=row.querySelector("[data-line-scan]"),code=field.value.trim();if(!code||row.dataset.scanBusy==="1")return;
  row.dataset.scanBusy="1";
  try{
   if(/^\d{15}$/.test(code)){
    const p=purchaseProducts.find(x=>x.id===row.querySelector("[data-line-product]").value);
    if(!p||p.product_type!=="mobile")throw new Error("Select a mobile product on this line before scanning a new IMEI.");
    const imeiField=row.querySelector("[data-line-imeis]"),existing=imeiField.value.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
    if(existing.includes(code))throw new Error("This IMEI is already listed on this purchase line.");
    imeiField.value=[...existing,code].join("\n");if(status)status.textContent="IMEI added to this purchase line.";
   }else{
    const p=purchaseProducts.find(x=>x.barcode&&String(x.barcode).toLowerCase()===code.toLowerCase());
    if(!p||p.product_type==="service")throw new Error("Product barcode not found in the active catalogue.");
    await setRowProduct(row,p.id);if(status)status.textContent=p.name+" added to this purchase line.";
   }
   field.value="";
  }catch(error){if(status)status.textContent=error.message||"Purchase scan failed.";field.select();}
  finally{row.dataset.scanBusy="0";updateTotals();}
 };
 if(!form.dataset.bound){
  form.dataset.bound="1";
  addButton.addEventListener("click",()=>addLine());
  rows.addEventListener("click",event=>{
   const remove=event.target.closest("[data-remove-purchase-line]");if(!remove)return;
   if(lineElements().length===1){if(status)status.textContent="A purchase invoice must contain at least one item.";return;}
   remove.closest("[data-purchase-line]").remove();updateTotals();
  });
  rows.addEventListener("change",event=>{
   const row=event.target.closest("[data-purchase-line]");if(!row)return;
   if(event.target.matches("[data-line-product]"))setRowProduct(row,event.target.value);else updateTotals();
  });
  rows.addEventListener("input",event=>{
   const row=event.target.closest("[data-purchase-line]");if(!row)return;
   if(event.target.matches("[data-line-scan]")){
    if(row.dataset.scanTimer)clearTimeout(Number(row.dataset.scanTimer));
    row.dataset.scanTimer=String(setTimeout(()=>{delete row.dataset.scanTimer;scanLine(row);},450));
   }else updateTotals();
  });
  rows.addEventListener("keydown",event=>{
   if(event.key!=="Enter"||!event.target.matches("[data-line-scan]"))return;
   event.preventDefault();const row=event.target.closest("[data-purchase-line]");
   if(row.dataset.scanTimer){clearTimeout(Number(row.dataset.scanTimer));delete row.dataset.scanTimer;}
   scanLine(row);
  });
  form.addEventListener("submit",async event=>{
   event.preventDefault();
   const token=window.shekhDesktopSession?.token,locationId=$("sqlitePurchaseLocation").value,supplierName=$("sqlitePurchaseSupplier").value.trim(),items=[],allImeis=[];
   if(!token||!locationId||supplierName.length<2){if(status)status.textContent="Enter supplier name and receiving location.";return;}
   for(const [index,row] of lineElements().entries()){
    const p=purchaseProducts.find(x=>x.id===row.querySelector("[data-line-product]").value),mobile=p?.product_type==="mobile";
    const imeis=mobile?row.querySelector("[data-line-imeis]").value.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean):[];
    const quantity=mobile?imeis.length:Number(row.querySelector("[data-line-qty]").value);
    const cost=Math.round(Number(row.querySelector("[data-line-cost]").value)*100),selling=Math.round(Number(row.querySelector("[data-line-selling]").value)*100),gst=Number(row.querySelector("[data-line-gst]").value);
    if(!p||p.product_type==="service"||!Number.isInteger(quantity)||quantity<1||!Number.isSafeInteger(cost)||cost<0||!Number.isSafeInteger(selling)||selling<0||!Number.isFinite(gst)||gst<0||gst>100){if(status)status.textContent="Purchase line "+(index+1)+": check product, quantity, prices and GST.";return;}
    if(mobile&&(imeis.some(x=>!/^\d{15}$/.test(x))||new Set(imeis).size!==imeis.length)){if(status)status.textContent="Purchase line "+(index+1)+": enter unique 15-digit IMEIs.";return;}
    if(mobile){for(const imei of imeis){if(allImeis.includes(imei)){if(status)status.textContent="Duplicate IMEI appears on more than one purchase line.";return;}allImeis.push(imei);}}
    const line=quantity*cost;if(!Number.isSafeInteger(line)){if(status)status.textContent="Purchase line "+(index+1)+" exceeds the supported amount.";return;}
    items.push({productId:p.id,quantity,unitCostMinor:cost,unitSellingPriceMinor:selling,gstPercent:gst,batchNumber:row.querySelector("[data-line-batch]").value.trim(),...(mobile?{imeis}:{})});
   }
   if(!items.length||!updateTotals()){if(status)status.textContent="Complete every purchase line before saving.";return;}
   const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
   try{
    const purchase={locationId,supplierName,purchaseNumber:$("sqlitePurchaseNumber").value.trim(),supplierBillDate:$("sqlitePurchaseBillDate").value,idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID())),items};
    const result=await window.shekhDesktop.createPurchase({token,purchase});delete form.dataset.requestKey;
    if(status)status.textContent="Purchase "+result.purchaseNumber+" saved with "+result.itemCount+" item line(s). Total "+money(result.totalMinor)+".";
    form.reset();$("sqlitePurchaseBillDate").value=localDateKey(new Date());rows.innerHTML="";addLine();await renderSqlitePurchaseHistory();sqliteSuppliersLoaded=false;await refreshSqliteSuppliers();renderSuppliers();await renderSqliteSupplierSummary();await loadSqliteSupplierPaymentOptions();await renderSqliteOperationalHistory();await renderSqliteInventoryOverview();
   }catch(error){if(status)status.textContent=error.message||"Purchase could not be saved.";}
   finally{if(button)button.disabled=false;}
  });
 }
 try{
  $("sqlitePurchaseBillDate").value=$("sqlitePurchaseBillDate").value||localDateKey(new Date());
  const token=window.shekhDesktopSession.token,[locations,products]=await Promise.all([window.shekhDesktop.getLocations({token}),window.shekhDesktop.getProducts({token})]);
  purchaseProducts=products.filter(x=>x.product_type!=="service");
  const loc=$("sqlitePurchaseLocation"),oldLoc=loc.value;
  loc.innerHTML=locations.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");if(locations.some(x=>x.id===oldLoc))loc.value=oldLoc;
  for(const row of lineElements()){
   const select=row.querySelector("[data-line-product]"),old=select.value;
   select.innerHTML='<option value="">Select product</option>'+options();
   if(purchaseProducts.some(x=>x.id===old))await setRowProduct(row,old,true);
  }
  if(!lineElements().length)addLine();
  if(!locations.length||!purchaseProducts.length){if(status)status.textContent="Add a shop or godown and at least one product before recording a purchase.";}
 }catch(error){if(status)status.textContent=error.message||"Purchase setup could not be loaded.";}
}
async function loadSqliteSupplierPaymentOptions(){
 const select=$("sqlitePaymentSupplier");if(!select||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 try{const rows=await window.shekhDesktop.getSupplierAccountSummary({token:window.shekhDesktopSession.token});select.innerHTML='<option value="">Select supplier</option>'+rows.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join("");if(!rows.length)select.innerHTML='<option value="">No normalized suppliers — run catalog staging first</option>';}
 catch(error){select.innerHTML='<option value="">Could not load suppliers</option>';const status=$("sqlitePaymentStatus");if(status)status.textContent=error.message||"Could not load suppliers.";}
}
function bindSqliteSupplierPayment(){
 const form=$("sqliteSupplierPaymentForm");if(!form||form.dataset.bound)return;form.dataset.bound="1";loadSqliteSupplierPaymentOptions();
 form.addEventListener("submit",async e=>{e.preventDefault();const status=$("sqlitePaymentStatus"),amount=Number($("sqlitePaymentAmount").value),amountMinor=Math.round(amount*100),token=window.shekhDesktopSession?.token;if(!token||!$("sqlitePaymentSupplier").value||!Number.isSafeInteger(amountMinor)||amountMinor<=0){if(status)status.textContent="Select a supplier and enter a valid payment amount.";return;}const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;try{await window.shekhDesktop.recordSupplierPayment({token,payment:{supplierId:$("sqlitePaymentSupplier").value,amountMinor,paymentMode:$("sqlitePaymentMode").value,reference:$("sqlitePaymentReference").value.trim(),note:$("sqlitePaymentNote").value.trim(),idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID()))}});delete form.dataset.requestKey;form.reset();if(status)status.textContent="Supplier payment saved.";await renderSqliteSupplierSummary();await renderSqliteOperationalHistory();}catch(error){if(status)status.textContent=error.message||"Supplier payment could not be saved.";}finally{if(button)button.disabled=false;}});
}
let sqliteReturnItems=[];
async function loadSqliteReturnItems(){
 const purchaseId=$("sqliteReturnPurchase")?.value,itemSelect=$("sqliteReturnItem"),status=$("sqlitePurchaseReturnStatus");if(!itemSelect)return;itemSelect.disabled=true;itemSelect.innerHTML='<option value="">Loading purchase items…</option>';sqliteReturnItems=[];if(!purchaseId){itemSelect.innerHTML='<option value="">Select a purchase first</option>';syncSqliteReturnItem();return;}
 try{const detail=await window.shekhDesktop.getPurchaseDetails({token:window.shekhDesktopSession.token,purchaseId});sqliteReturnItems=detail.items||[];itemSelect.innerHTML='<option value="">Select purchased item</option>'+sqliteReturnItems.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.product_name)+' · '+Number(item.returnable_quantity??item.quantity)+' returnable · '+esc(item.batch_number||"Batch")+'</option>').join("");itemSelect.disabled=false;if(status)status.textContent="Purchase loaded. Only the remaining original batch quantity can be returned.";}
 catch(error){itemSelect.innerHTML='<option value="">Could not load purchase items</option>';if(status)status.textContent=error.message||"Purchase items could not be loaded.";}syncSqliteReturnItem();
}
function syncSqliteReturnItem(){
 const item=sqliteReturnItems.find(x=>x.id===$("sqliteReturnItem")?.value),imeiWrap=$("sqliteReturnImeiWrap"),qtyWrap=$("sqliteReturnQtyWrap"),imei=$("sqliteReturnImei"),qty=$("sqliteReturnQty");if(!item){if(imeiWrap)imeiWrap.style.display="none";if(qtyWrap)qtyWrap.style.display="block";if(imei)imei.innerHTML="";return;}
 if(item.product_type==="mobile"){const refs=String(item.device_refs||"").split(",").filter(Boolean).map(x=>{const at=x.indexOf("|");return at>0?{id:x.slice(0,at),imei:x.slice(at+1)}:null;}).filter(Boolean);if(imei)imei.innerHTML=refs.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.imei)+'</option>').join("")||'<option value="">No available original IMEI</option>';if(imeiWrap)imeiWrap.style.display="block";if(qtyWrap)qtyWrap.style.display="none";}
 else{if(imeiWrap)imeiWrap.style.display="none";if(qtyWrap)qtyWrap.style.display="block";if(qty){qty.max=String(item.returnable_quantity??item.quantity);qty.value="1";}}
}
async function bindSqlitePurchaseReturn(){
 const form=$("sqlitePurchaseReturnForm");if(!form)return;
 if(!form.dataset.bound){form.dataset.bound="1";$("sqliteReturnPurchase").addEventListener("change",loadSqliteReturnItems);$("sqliteReturnItem").addEventListener("change",syncSqliteReturnItem);
 form.addEventListener("submit",async e=>{e.preventDefault();const status=$("sqlitePurchaseReturnStatus"),purchaseId=$("sqliteReturnPurchase").value,item=sqliteReturnItems.find(x=>x.id===$("sqliteReturnItem").value);if(!purchaseId||!item){if(status)status.textContent="Select an original purchase and item.";return;}const mobile=item.product_type==="mobile",quantity=mobile?1:Number($("sqliteReturnQty").value),deviceId=mobile?$("sqliteReturnImei").value:undefined;if(!Number.isInteger(quantity)||quantity<1||(!mobile&&quantity>Number(item.returnable_quantity??item.quantity))||(mobile&&!deviceId)){if(status)status.textContent="Enter a valid quantity or select an available original IMEI.";return;}const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;try{const purchaseReturn={purchaseId,items:[{purchaseItemId:item.id,quantity,...(deviceId?{deviceId}:{})}],reason:$("sqliteReturnReason").value.trim(),reference:$("sqliteReturnReference").value.trim(),idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID()))};const result=await window.shekhDesktop.createPurchaseReturn({token:window.shekhDesktopSession.token,purchaseReturn});delete form.dataset.requestKey;form.reset();sqliteReturnItems=[];$("sqliteReturnItem").innerHTML='<option value="">Select a purchase first</option>';if(status)status.textContent="Purchase return "+result.returnNumber+" saved. Stock reduced by "+quantity+" unit(s); supplier credit ₹"+(result.creditMinor/100).toFixed(2)+".";await loadSqliteReturnItems();await renderSqliteSupplierSummary();await renderSqliteOperationalHistory();}catch(error){if(status)status.textContent=error.message||"Purchase return could not be saved.";}finally{if(button)button.disabled=false;}});
 }
 try{const rows=await window.shekhDesktop.getPurchaseHistory({token:window.shekhDesktopSession.token});const select=$("sqliteReturnPurchase"),previous=select.value;select.innerHTML='<option value="">Select original purchase</option>'+(rows||[]).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.purchase_number)+' · '+esc(p.supplier_name||"Supplier")+' · '+esc(p.location_name)+'</option>').join("");if(previous&&(rows||[]).some(p=>p.id===previous))select.value=previous;if(select.value)await loadSqliteReturnItems();const status=$("sqlitePurchaseReturnStatus");if(status&&!rows.length)status.textContent="No purchases found. Record a purchase before creating a supplier return.";}
 catch(error){const status=$("sqlitePurchaseReturnStatus");if(status)status.textContent=error.message||"Purchase history could not be loaded.";}
}
function bindSqliteSupplierSummary(){
 const button=$("refreshSqliteSupplierSummary");
 if(button&&!button.dataset.bound){button.dataset.bound="1";button.addEventListener("click",renderSqliteSupplierSummary);}
 renderSqliteSupplierSummary();bindSqliteSupplierPayment();
}
function renderPurchases(){const body=$("purchaseRows");if(!body)return;let q=($("purchaseSearch").value||"").toLowerCase();body.innerHTML=db.purchases.slice().reverse().filter(x=>locationVisible(x.location)&&(x.supplier+" "+pname(product(x.productId)||{})+" "+x.reference).toLowerCase().includes(q)).map(x=>'<tr><td>'+date(x.at)+'</td><td>'+esc(x.supplier)+'</td><td>'+esc(pname(product(x.productId)||{}))+'</td><td>'+esc(x.imei||x.qty+" units")+'</td><td>'+esc(x.location)+'</td><td>₹'+Number(x.unitPrice||0).toFixed(2)+'</td><td>'+esc(x.reference||"-")+'</td></tr>').join("")||'<tr><td colspan="7">No purchases yet</td></tr>';}
async function renderSqliteOperationalHistory(){
 const status=$("sqliteOperationalHistoryStatus");
 if(!status||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 status.textContent="Loading stock activity…";
 const filters={from:$("reportFrom")?.value||null,to:$("reportTo")?.value||null};
 try{
  const data=await window.shekhDesktop.getOperationalHistory({token:window.shekhDesktopSession.token,filters});
  const rows=(id,items,columns,empty)=>{const el=$(id);if(!el)return;el.innerHTML=items.map(item=>"<tr>"+columns(item)+"</tr>").join("")||"<tr><td colspan='"+empty+"'>No records found.</td></tr>";};
  rows("sqliteCustomerReturnRows",data.customerReturns||[],r=>"<td>"+esc(r.return_number)+"</td><td>"+date(r.created_at)+"</td><td>"+esc(r.invoice_number)+"</td><td>"+esc(r.location_name)+"</td><td>"+Number(r.item_count)+"</td><td>"+Number(r.total_units)+"</td><td>"+formatMoney(r.cost_credit_minor/100)+"</td><td>"+esc(r.reason||"—")+"</td>",8);
  rows("sqlitePurchaseReturnRows",data.purchaseReturns||[],r=>"<td>"+esc(r.return_number)+"</td><td>"+date(r.created_at)+"</td><td>"+esc(r.supplier_name_snapshot||"—")+"</td><td>"+esc(r.location_name)+"</td><td>"+Number(r.item_count)+"</td><td>"+Number(r.total_units)+"</td><td>"+formatMoney(r.credit_minor/100)+"</td><td>"+esc(r.reference||"—")+"</td>",8);
  rows("sqliteDamageRows",data.damages||[],r=>"<td>"+esc(r.damage_number)+"</td><td>"+date(r.created_at)+"</td><td>"+esc(r.product_name)+"</td><td>"+esc(r.imei||"—")+"</td><td>"+esc(r.location_name)+"</td><td>"+Number(r.quantity)+"</td><td>"+formatMoney(r.loss_minor/100)+"</td><td>"+esc(r.reason||"—")+"</td>",8);
  rows("sqliteReplacementRows",data.replacements||[],r=>"<td>"+esc(r.replacement_number)+"</td><td>"+date(r.created_at)+"</td><td>"+esc(r.damage_number)+"</td><td>"+esc(r.product_name)+"<br>"+esc(r.imei||"—")+"</td><td>"+esc(r.location_name)+"</td><td>"+Number(r.quantity)+"</td><td>"+formatMoney(r.unit_cost_minor/100)+"</td><td>"+esc(r.company_name||"—")+"</td>",8);
  rows("sqliteTransferRows",data.transfers||[],r=>"<td>"+esc(r.transfer_number)+"</td><td>"+date(r.created_at)+"</td><td>"+esc(r.from_location_name)+"</td><td>"+esc(r.to_location_name)+"</td><td>"+esc(r.status)+"</td><td>"+Number(r.item_count)+"</td><td>"+Number(r.requested_units)+"</td><td>"+Number(r.dispatched_units)+"</td><td>"+Number(r.received_units)+"</td><td><button type='button' class='secondary' data-sqlite-transfer-id='"+esc(r.id)+"'>Open</button></td>",10);
  rows("sqliteAdjustmentRows",data.stockAdjustments||[],r=>"<td>"+date(r.created_at)+"</td><td>"+esc(r.location_name)+"</td><td>"+esc(r.reason||"—")+"</td><td>"+Number(r.item_count)+"</td><td>"+Number(r.changed_units)+"</td><td>"+esc(r.note||"—")+"</td>",6);
  rows("sqliteStockOutRows",data.stockOuts||[],r=>"<td>"+date(r.created_at)+"</td><td>"+esc(r.location_name)+"</td><td>"+esc(r.reason||"—")+"</td><td>"+esc(r.removal_method||"—")+"</td><td>"+Number(r.item_count)+"</td><td>"+Number(r.total_units)+"</td><td>"+esc(r.imeis||"—")+"</td><td>"+esc(r.note||"—")+"</td>",8);
  $("sqliteTransferRows")?.querySelectorAll("button[data-sqlite-transfer-id]").forEach(button=>button.addEventListener("click",()=>{sqliteActiveTransferId=button.dataset.sqliteTransferId;show("transfer");loadSqliteTransferDetails();}));
  rows("sqliteSupplierPaymentRows",data.supplierPayments||[],r=>"<td>"+date(r.created_at)+"</td><td>"+esc(r.supplier_name||r.supplier_name_snapshot||"—")+"</td><td>"+formatMoney(r.amount_minor/100)+"</td><td>"+esc(r.payment_mode||"—")+"</td><td>"+esc(r.reference||"—")+"</td><td>"+esc(r.note||"—")+"</td>",6);
  status.textContent="Loaded "+Object.values(data).reduce((n,list)=>n+(Array.isArray(list)?list.length:0),0)+" activity records across 8 sections. Owner view.";
 }catch(error){status.textContent=error.message||"Could not load stock activity history.";}
}
function bindSqliteOperationalHistory(){
 const button=$("refreshSqliteOperationalHistory");
 if(button&&!button.dataset.bound){button.dataset.bound="1";button.addEventListener("click",renderSqliteOperationalHistory);}
 renderSqliteOperationalHistory();
}
let normalizedReportsRequestId=0;
async function renderNormalizedReports(){
 const token=window.shekhDesktopSession?.token;if(!token||!window.shekhDesktop)return;
 const requestId=++normalizedReportsRequestId,from=$("reportFrom")?.value||null,to=$("reportTo")?.value||null;
 const owner=window.shekhDesktopSession.role==="owner",allView=isGodownView();
 try{
  const locations=await window.shekhDesktop.getLocations({token});
  const visible=allView?locations:locations.filter(location=>location.name===activeLocation);
  const selectedId=allView?null:(visible[0]?.id||null),filters={from,to,...(selectedId?{locationId:selectedId}:{})};
  const [inventoryRows,summaryAll,operations]=await Promise.all([
   window.shekhDesktop.getInventoryOverview({token}),
   window.shekhDesktop.getDashboardSummary({token,filters}),
   owner?window.shekhDesktop.getOperationalHistory({token,filters}):Promise.resolve({counts:{customerReturns:0,damages:0}})
  ]);
  const locationSummaries=await Promise.all(visible.map(async location=>({
   location,summary:await window.shekhDesktop.getDashboardSummary({token,filters:{from,to,locationId:location.id}})
  })));
  if(requestId!==normalizedReportsRequestId)return;
  const money=value=>"₹"+(Number(value||0)/100).toFixed(2);
  const profitOf=summary=>summary?.profit?.gross_profit_minor==null?null:Number(summary.profit.gross_profit_minor);
  const stockRows=visible.map(location=>{
   const rows=inventoryRows.filter(row=>row.location_id===location.id);
   const mobile=rows.filter(row=>row.product_type==="mobile").reduce((sum,row)=>sum+Number(row.quantity||0),0);
   const accessories=rows.filter(row=>row.product_type!=="mobile").reduce((sum,row)=>sum+Number(row.quantity||0),0);
   return '<tr><td>'+esc(location.name)+'</td><td>'+mobile+'</td><td>'+accessories+'</td></tr>';
  });
  $("reportStockRows").innerHTML=stockRows.join("")||'<tr><td colspan="3">No stock records</td></tr>';
  const salesRows=locationSummaries.map(({location,summary})=>'<tr><td>'+esc(location.name)+'</td><td>'+Number(summary.totals.invoice_count||0)+'</td><td>'+money(summary.totals.sales_minor)+'</td></tr>');
  $("reportLocationSales").innerHTML=salesRows.join("")||'<tr><td colspan="3">No sales</td></tr>';
  const businessRows=locationSummaries.map(({location,summary})=>{
   const profit=summary.profit||{},verified=profitOf(summary),unknown=Number(profit.unverified_sale_item_count||0)+Number(profit.unverified_return_item_count||0);
   return '<tr><td>'+esc(location.name)+'</td><td>'+Number(summary.totals.units_sold||0)+'</td><td>'+money(summary.totals.discount_minor)+'</td><td>'+(owner?(verified===null?"—*":money(verified)):"—")+'</td><td>'+(owner?unknown:"—")+'</td><td>'+(owner?money(profit.damage_loss_minor):"—")+'</td></tr>';
  });
  if(allView&&owner){
   const p=summaryAll.profit||{},unknown=Number(p.unverified_sale_item_count||0)+Number(p.unverified_return_item_count||0),verified=profitOf(summaryAll);
   businessRows.push('<tr><th>ALL LOCATIONS TOTAL</th><th>'+Number(summaryAll.totals.units_sold||0)+'</th><th>'+money(summaryAll.totals.discount_minor)+'</th><th>'+(verified===null?"—*":money(verified))+'</th><th>'+unknown+'</th><th>'+money(p.damage_loss_minor)+'</th></tr>');
  }
  $("reportBusinessRows").innerHTML=businessRows.join("")||'<tr><td colspan="6">No report data</td></tr>';
  $("reportSales").textContent=money(summaryAll.totals.sales_minor);
  $("reportInvoices").textContent=Number(summaryAll.totals.invoice_count||0);
  $("reportUnitsSold").textContent=Number(summaryAll.totals.units_sold||0);
  $("reportDiscount").textContent=money(summaryAll.totals.discount_minor);
  $("reportReturns").textContent=owner?Number(operations.counts?.customerReturns||0):"—";
  $("reportDamages").textContent=owner?Number(operations.counts?.damages||0):"—";
  const profit=summaryAll.profit||{},verifiedProfit=profitOf(summaryAll);
  $("reportProfit").textContent=owner?(verifiedProfit===null?"—":money(verifiedProfit)):"—";
  $("reportDamageLoss").textContent=owner?money(profit.damage_loss_minor):"—";
  $("reportProfitNote").textContent=owner
   ? "Profit is hidden when any sale or return item has unverified purchase cost ("+(Number(profit.unverified_sale_item_count||0)+Number(profit.unverified_return_item_count||0))+" item(s)). Damage loss is shown separately and is not deducted from profit."
   : "Profit and damage valuation are owner-only. Sales and stock quantities are read from SQLite.";
  const daily=new Map();
  for(const {location,summary} of locationSummaries){
   const getRow=day=>{const key=day+"|"+location.id;if(!daily.has(key))daily.set(key,{day,location:location.name,locationId:location.id,invoices:0,units:0,sales:0,discount:0,profit:0,profitKnown:true,damage:0});return daily.get(key);};
   for(const row of summary.dailySales||[]){const item=getRow(row.day);item.invoices+=Number(row.invoice_count||0);item.units+=Number(row.units_sold||0);item.sales+=Number(row.sales_minor||0);item.discount+=Number(row.discount_minor||0);}
   for(const row of summary.dailyProfit||[]){const item=getRow(row.day);if(row.profit_minor===null)item.profitKnown=false;else item.profit+=Number(row.profit_minor||0);item.damage+=Number(row.damage_loss_minor||0);}
  }
  const dayRows=[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.location.localeCompare(b.location));
  const html=dayRows.map(row=>'<tr><td>'+esc(row.day)+'</td><td>'+esc(row.location)+'</td><td>'+row.invoices+'</td><td>'+row.units+'</td><td>'+money(row.sales)+'</td><td>'+money(row.discount)+'</td><td>'+(owner?(row.profitKnown?money(row.profit):"—*"):"—")+'</td><td>'+(owner?money(row.damage):"—")+'</td></tr>');
  if(allView&&owner){
   const days=[...new Set(dayRows.map(row=>row.day))];
   for(const day of days){const group=dayRows.filter(row=>row.day===day),unknown=group.some(row=>!row.profitKnown);html.push('<tr><th>'+esc(day)+'</th><th>ALL LOCATIONS TOTAL</th><th>'+group.reduce((n,row)=>n+row.invoices,0)+'</th><th>'+group.reduce((n,row)=>n+row.units,0)+'</th><th>'+money(group.reduce((n,row)=>n+row.sales,0))+'</th><th>'+money(group.reduce((n,row)=>n+row.discount,0))+'</th><th>'+(unknown?"—*":money(group.reduce((n,row)=>n+row.profit,0)))+'</th><th>'+money(group.reduce((n,row)=>n+row.damage,0))+'</th></tr>');}
  }
  $("reportDailyRows").innerHTML=html.join("")||'<tr><td colspan="8">No sales or damage data in this date range</td></tr>';
 }catch(error){
  if(requestId!==normalizedReportsRequestId)return;
  $("reportDailyRows").innerHTML='<tr><td colspan="8">Could not load reports: '+esc(error.message)+'</td></tr>';
 }
}
function renderReports(){
if(window.shekhDesktopSession?.token){void renderNormalizedReports();return;}
let from=$("reportFrom").value,to=$("reportTo").value;
let inRange=x=>{let d=String(x.at||"").slice(0,10);return(!from||d>=from)&&(!to||d<=to);};
let sales=db.sales.filter(x=>inRange(x)&&locationVisible(x.location)),returns=db.returns.filter(x=>inRange(x)&&locationVisible(x.location)),damages=db.damages.filter(x=>inRange(x)&&locationVisible(x.location));
const money=n=>"₹"+Number(n||0).toFixed(2);
const units=s=>s.reduce((sum,x)=>sum+(x.items||[]).reduce((n,i)=>n+Number(i.qty||1),0),0);
const invoiceProfit=s=>{const items=s.items||[];if(!items.length||items.some(i=>i.costVerified!==true||i.costOfGoodsSold==null))return null;const subtotal=Number(s.subtotal??items.reduce((n,i)=>n+Number(i.amount||0),0));const discount=Number(s.discount||0);const cogs=items.reduce((n,i)=>n+Number(i.costOfGoodsSold||0),0);return subtotal-discount-cogs;};
const verified=sales.filter(s=>invoiceProfit(s)!==null),incomplete=sales.length-verified.length;
const profit=verified.reduce((n,s)=>n+invoiceProfit(s),0),discount=sales.reduce((n,s)=>n+Number(s.discount||0),0);
const damageLoss=damages.filter(d=>d.costVerified&&d.lossValue!=null).reduce((n,d)=>n+Number(d.lossValue||0),0);
const unverifiedDamage=damages.filter(d=>!d.costVerified||d.lossValue==null).length;
$("reportSales").textContent=money(sales.reduce((n,s)=>n+Number(s.total||0),0));$("reportInvoices").textContent=sales.length;$("reportReturns").textContent=returns.length;$("reportDamages").textContent=damages.length;
$("reportStockRows").innerHTML=scopedLocations().map(loc=>'<tr><td>'+esc(loc)+'</td><td>'+db.devices.filter(d=>d.location===loc).length+'</td><td>'+db.accessories.filter(a=>a.location===loc).reduce((n,a)=>n+a.qty,0)+'</td></tr>').join("");
$("reportLocationSales").innerHTML=scopedLocations().map(loc=>{let arr=sales.filter(s=>s.location===loc);return '<tr><td>'+esc(loc)+'</td><td>'+arr.length+'</td><td>'+money(arr.reduce((n,s)=>n+Number(s.total||0),0))+'</td></tr>';}).join("");
$("reportUnitsSold").textContent=units(sales);$("reportDiscount").textContent=money(discount);$("reportProfit").textContent=money(profit);$("reportDamageLoss").textContent=money(damageLoss);
$("reportProfitNote").textContent="Verified profit excludes "+incomplete+" invoice(s) with unverified batch cost. "+unverifiedDamage+" damage record(s) have unverified cost. Damage loss is separate and is not deducted from profit.";
const businessRows=scopedLocations().map(loc=>{const arr=sales.filter(s=>s.location===loc),good=arr.filter(s=>invoiceProfit(s)!==null),bad=arr.length-good.length,ds=damages.filter(d=>d.location===loc),dl=ds.filter(d=>d.costVerified&&d.lossValue!=null).reduce((n,d)=>n+Number(d.lossValue||0),0);return '<tr><td>'+esc(loc)+'</td><td>'+units(arr)+'</td><td>'+money(arr.reduce((n,s)=>n+Number(s.discount||0),0))+'</td><td>'+money(good.reduce((n,s)=>n+invoiceProfit(s),0))+(bad?' *':'')+'</td><td>'+bad+'</td><td>'+money(dl)+'</td></tr>';});if(isGodownView()){const good=sales.filter(s=>invoiceProfit(s)!==null),bad=sales.length-good.length,dl=damages.filter(d=>d.costVerified&&d.lossValue!=null).reduce((n,d)=>n+Number(d.lossValue||0),0);businessRows.push('<tr><th>ALL LOCATIONS TOTAL</th><th>'+units(sales)+'</th><th>'+money(discount)+'</th><th>'+money(good.reduce((n,s)=>n+invoiceProfit(s),0))+(bad?' *':'')+'</th><th>'+bad+'</th><th>'+money(dl)+'</th></tr>');}$("reportBusinessRows").innerHTML=businessRows.join("")||'<tr><td colspan="6">No data</td></tr>';
const days=[...new Set([...sales,...damages].map(x=>String(x.at||"").slice(0,10)).filter(Boolean))].sort();
const rows=[];days.forEach(day=>{let daySales=sales.filter(s=>String(s.at||"").slice(0,10)===day),dayDamages=damages.filter(d=>String(d.at||"").slice(0,10)===day);scopedLocations().forEach(loc=>{const arr=daySales.filter(s=>s.location===loc),ds=dayDamages.filter(d=>d.location===loc);if(!arr.length&&!ds.length)return;const good=arr.filter(s=>invoiceProfit(s)!==null),dl=ds.filter(d=>d.costVerified&&d.lossValue!=null).reduce((n,d)=>n+Number(d.lossValue||0),0);rows.push('<tr><td>'+esc(day)+'</td><td>'+esc(loc)+'</td><td>'+arr.length+'</td><td>'+units(arr)+'</td><td>'+money(arr.reduce((n,s)=>n+Number(s.total||0),0))+'</td><td>'+money(arr.reduce((n,s)=>n+Number(s.discount||0),0))+'</td><td>'+money(good.reduce((n,s)=>n+invoiceProfit(s),0))+(good.length<arr.length?' *':'')+'</td><td>'+money(dl)+'</td></tr>');});if(isGodownView()&&(daySales.length||dayDamages.length)){const good=daySales.filter(s=>invoiceProfit(s)!==null),dl=dayDamages.filter(d=>d.costVerified&&d.lossValue!=null).reduce((n,d)=>n+Number(d.lossValue||0),0);rows.push('<tr><th>'+esc(day)+'</th><th>ALL LOCATIONS TOTAL</th><th>'+daySales.length+'</th><th>'+units(daySales)+'</th><th>'+money(daySales.reduce((n,s)=>n+Number(s.total||0),0))+'</th><th>'+money(daySales.reduce((n,s)=>n+Number(s.discount||0),0))+'</th><th>'+money(good.reduce((n,s)=>n+invoiceProfit(s),0))+(good.length<daySales.length?' *':'')+'</th><th>'+money(dl)+'</th></tr>');}});
$("reportDailyRows").innerHTML=rows.join("")||'<tr><td colspan="8">No daily sales or damage data in this date range</td></tr>';
}

function locationOptions(selected,shopsOnly=false){
let names=locations.filter(name=>!shopsOnly||db.locationTypes[name]==="shop");
if(selected&&!names.includes(selected))selected="";
return names.map(name=>'<option value="'+esc(name)+'"'+(name===selected?' selected':'')+'>'+esc(name)+'</option>').join("");
}
function renderLocationControls(){
const configs=[["locationFilter",false],["pLocation",false],["stockLocation",false],["fromLocation",false],["toLocation",false],["outLocation",false],["customerReturnLocation",false],["shopReturnFrom",true],["damageLocation",false],["saleLocation",false],["adjustLocation",false],["purchaseLocation",false]];
configs.forEach(([id,shopsOnly])=>{const el=$(id);if(!el)return;if(id==="locationFilter"){el.innerHTML=locationOptions(activeLocation,false);el.value=activeLocation;return;}if(id==="fromLocation"||id==="toLocation"){el.innerHTML=locationOptions(el.value,false);return;}if(id==="shopReturnFrom"){el.innerHTML=locationOptions(el.value,true);return;}el.innerHTML=locationOptions(activeLocation,false);el.value=activeLocation;});
const shopReturnOption=$("returnType")?.querySelector('option[value="shop"]');if(shopReturnOption)shopReturnOption.hidden=!isGodownView();
const transferNav=[...document.querySelectorAll("nav button")].find(b=>b.getAttribute("onclick")==="show('transfer')");if(transferNav)transferNav.style.display=isGodownView()?"":"none";
const transferSection=$("transfer");if(transferSection)transferSection.style.display=isGodownView()?"":"none";
}
function locationInUse(name){
const has=(arr,key)=>Array.isArray(arr)&&arr.some(x=>x&&x[key]===name);
return has(db.devices,"location")||has(db.accessories,"location")||has(db.transfers,"from")||has(db.transfers,"to")||has(db.stockOuts,"location")||has(db.sales,"location")||has(db.returns,"location")||has(db.returns,"from")||has(db.damages,"location");
}
function renderLocationManager(){
const body=$("locationManageRows");if(!body)return;
body.innerHTML=locations.map(name=>{const gst=db.locationGstins?.[name]||"";const safeName=esc(name);return '<tr><td>'+safeName+'</td><td>'+((db.locationTypes[name]==="godown")?"Godown":"Shop")+'</td><td>'+(db.locationTypes[name]==="shop"?(gst?"GSTIN: "+esc(gst):"GSTIN not added")+' <button type="button" class="secondary" data-edit-location-gstin="'+safeName+'">'+(gst?"Edit GSTIN":"Add GSTIN")+'</button>':"—")+' <button type="button" class="secondary" data-remove-location="'+safeName+'">Remove</button></td></tr>';}).join("");
body.querySelectorAll("[data-edit-location-gstin]").forEach(button=>button.addEventListener("click",()=>editLocationGstin(button.dataset.editLocationGstin)));
body.querySelectorAll("[data-remove-location]").forEach(button=>button.addEventListener("click",()=>removeLocation(button.dataset.removeLocation)));
}
async function editLocationGstin(name){
if(db.locationTypes[name]!=="shop")return;
db.locationGstins=db.locationGstins||{};
const current=db.locationGstins[name]||"",value=prompt("Enter the shop GSTIN. Leave blank to remove the GSTIN:",current);
if(value===null)return;
const gst=value.trim().toUpperCase();
if(gst&&!/^[0-9A-Z]{15}$/.test(gst))return appNotify("GSTIN must contain exactly 15 letters/numbers");
try{
 const token=window.shekhDesktopSession?.token,rows=await window.shekhDesktop.getLocations({token}),location=rows.find(row=>row.name===name);
 if(!location)throw new Error("Shop was not found in SQLite.");
 await window.shekhDesktop.updateLocationGstin({token,locationId:location.id,gstin:gst});
 if(gst)db.locationGstins[name]=gst;else delete db.locationGstins[name];
 save();renderLocationManager();appNotify("Shop GSTIN updated in SQLite.");
}catch(error){appNotify(error.message||"GSTIN could not be updated.");}
}
async function removeLocation(name){
if(!locations.includes(name))return;
const type=db.locationTypes[name];
if(locations.filter(x=>db.locationTypes[x]===type).length<=1)return appNotify("At least one "+(type==="shop"?"shop":"godown")+" must remain.");
if(locationInUse(name))return appNotify("This location contains stock or transaction history and cannot be removed to protect your data.");
if(!confirm("Are you sure you want to deactivate "+name+"? It will be hidden from active locations; historical records will be preserved."))return;
try{
 const token=window.shekhDesktopSession?.token,rows=await window.shekhDesktop.getLocations({token}),location=rows.find(row=>row.name===name);
 if(!location)throw new Error("Location was not found in SQLite.");
 await window.shekhDesktop.deactivateLocation({token,locationId:location.id});
 locations=locations.filter(x=>x!==name);delete db.locationTypes[name];if(db.locationGstins)delete db.locationGstins[name];db.locations=locations;
 if(activeLocation===name){activeLocation=locations.find(x=>db.locationTypes[x]==="shop")||locations[0];localStorage.setItem(ACTIVE_LOCATION_KEY,activeLocation);}
 save();await refreshSqliteCatalogCache();render();appNotify(name+" has been deactivated. Historical records remain preserved.");
}catch(error){appNotify(error.message||"Location could not be deactivated.");}
}

function syncAddProductPreview(){const preview=$("addProductIconPreview");if(!preview)return;const type=$("pType").value==="mobile"?"Mobile · IMEI tracking":"Accessory · Quantity tracking",icon=$("pIcon").value==="custom"?$("pCustomIcon").value.trim()||"📦":$("pIcon").value,name=$("pName").value.trim()||"Product preview",detail=[$("pBrand").value.trim(),$("pModel").value.trim()].filter(Boolean).join(" · ");preview.innerHTML=iconMarkup(icon);$("addProductPreviewName").textContent=name;$("addProductPreviewMeta").textContent=detail?type+" · "+detail:type;}
function toggleType(){let m=$("pType").value==="mobile";$("mobileFields").style.display=m?"block":"none";$("accessoryFields").style.display=m?"none":"block";const c=$("pCategory");if(m&&(!c.value||c.value==="Accessories"))c.value="Mobile";else if(!m&&c.value==="Mobile")c.value="";syncAddProductPreview();}
function toggleCustomIcon(){$("pCustomIconWrap").style.display=$("pIcon").value==="custom"?"block":"none";syncAddProductPreview();}
function toggleEditCustomIcon(){$("editCustomIconWrap").style.display=$("editProductIcon").value==="custom"?"block":"none";}
function addOptions(){let stockOpts=catalogProducts(activeLocation).map(p=>`<option value="${esc(p.id)}">${esc(pname(p))}</option>`).join("");let from=$("fromLocation")?.value||activeLocation,transferOpts=catalogProducts(from).map(p=>`<option value="${esc(p.id)}">${esc(pname(p))}</option>`).join("");$("stockProduct").innerHTML=stockOpts;$("transferProduct").innerHTML=transferOpts;syncStock();syncTransfer()}
function syncStock(){let p=product($("stockProduct").value),m=p&&p.type==="mobile";$("stockMobile").style.display=m?"block":"none";$("stockAccessory").style.display=m?"none":"block";const cost=$("stockUnitCost");if(cost){cost.value=p&&Number(p.purchasePrice)>0?Number(p.purchasePrice).toFixed(2):"";}}
function syncTransfer(){let p=product($("transferProduct").value),m=p&&p.type==="mobile";$("transferMobile").style.display=m?"block":"none";$("transferAccessory").style.display=m?"none":"block";let from=$("fromLocation").value;$("transferImei").innerHTML=db.devices.filter(d=>d.productId===p?.id&&d.location===from).map(d=>`<option value="${esc(d.id)}">${esc(d.imei)}</option>`).join("")}
function syncOut(){
let manual=$("outMethod").value==="manual";
$("outScanFields").style.display=manual?"none":"block";
$("outManualFields").style.display=manual?"block":"none";
let p=product($("outProduct").value),mobile=p&&p.type==="mobile";
$("outManualMobile").style.display=mobile?"block":"none";
$("outManualAccessory").style.display=mobile?"none":"block";
$("outScanAccessoryQty").style.display=!manual&&$("outScanCode").dataset.kind==="accessory"?"block":"none";
let loc=$("outLocation").value;
$("outImei").innerHTML=db.devices.filter(d=>d.productId===p?.id&&d.location===loc).map(d=>`<option value="${esc(d.id)}">${esc(d.imei)}</option>`).join("");
}
function findSoldMobileByIMEI(imei){
let matches=[];
db.sales.forEach(s=>(s.items||[]).forEach(item=>{if(item.imei===imei)matches.push({sale:s,item});}));
matches.sort((a,b)=>new Date(b.sale.at)-new Date(a.sale.at));
return matches[0]||null;
}
function lookupCustomerReturnIMEI(){
let imei=$("customerReturnLookup").value.trim();
if(!/^\d{15}$/.test(imei)){ $("customerReturnLookupStatus").textContent="Please enter a valid 15-digit IMEI.";return appNotify("Enter a valid 15-digit IMEI");}
if(db.devices.some(d=>d.imei===imei)){ $("customerReturnLookupStatus").textContent="This IMEI is already in usable stock.";return appNotify("This IMEI is already in usable stock");}
if(db.returns.some(r=>r.type==="customer"&&r.imei===imei)){ $("customerReturnLookupStatus").textContent="This IMEI already has a customer return record.";return appNotify("This IMEI has already been returned");}
let found=findSoldMobileByIMEI(imei);
if(!found){$("customerReturnLookupStatus").textContent="IMEI not found in Sales History. Check the IMEI or sale record.";return appNotify("This IMEI was not found in Sales History. Please check the IMEI.");}
let p=product(found.item.productId);
if(!p||p.type!=="mobile"){ $("customerReturnLookupStatus").textContent="Matching mobile product could not be found.";return appNotify("Product record not found");}
$("customerReturnProduct").value=p.id;
$("customerReturnImei").value=imei;
$("customerReturnLookupStatus").textContent="Found: "+pname(p)+" · Invoice "+found.sale.invoiceNo+" · Sold at "+found.sale.location+". Choose return location and condition.";
syncReturnForms();
}
function accessorySaleReturnOptions(productId){
 const used={};db.returns.filter(r=>r.type==="customer"&&r.saleId&&Number.isInteger(r.saleItemIndex)).forEach(r=>{const k=r.saleId+"::"+r.saleItemIndex;used[k]=(used[k]||0)+Number(r.qty||0);});
 const options=[];db.sales.forEach(s=>(s.items||[]).forEach((item,index)=>{if(item.productId!==productId||item.imei||!Number(item.qty))return;const key=s.id+"::"+index,remaining=Number(item.qty)-Number(used[key]||0);if(remaining>0)options.push({key,sale:s,item,index,remaining});}));
 return options.sort((a,b)=>new Date(b.sale.at)-new Date(a.sale.at));
}
function updateCustomerReturnMaxQty(){
 const selected=$("customerReturnSaleItem")?.value||"",p=product($("customerReturnProduct").value),opt=accessorySaleReturnOptions(p?.id).find(x=>x.key===selected),qty=$("customerReturnQty");
 if(!qty)return;qty.max=opt?String(opt.remaining):"1";if(Number(qty.value)>Number(qty.max))qty.value=qty.max;
}
function syncReturnForms(){
let type=$("returnType").value,customer=type==="customer";
$("customerReturnFields").style.display=customer?"block":"none";
$("shopReturnFields").style.display=customer?"none":"block";
let cp=product($("customerReturnProduct").value),cm=cp&&cp.type==="mobile";
$("customerReturnMobile").style.display=cm?"block":"none";
$("customerReturnAccessory").style.display=cm?"none":"block";
if(cp&&!cm){const select=$("customerReturnSaleItem"),previous=select.value,opts=accessorySaleReturnOptions(cp.id);select.innerHTML=opts.map(o=>'<option value="'+esc(o.key)+'">'+esc(o.sale.invoiceNo||"Invoice")+' · '+date(o.sale.at)+' · Sold '+o.item.qty+' · Returnable '+o.remaining+' · '+esc(o.sale.location)+'</option>').join("")||'<option value="">No eligible accessory sale found</option>';if(opts.some(o=>o.key===previous))select.value=previous;updateCustomerReturnMaxQty();}
let sp=product($("shopReturnProduct").value),sm=sp&&sp.type==="mobile",from=$("shopReturnFrom").value;
$("shopReturnMobile").style.display=sm?"block":"none";
$("shopReturnAccessory").style.display=sm?"none":"block";
$("shopReturnImei").innerHTML=db.devices.filter(d=>d.productId===sp?.id&&d.location===from).map(d=>'<option value="'+esc(d.id)+'">'+esc(d.imei)+'</option>').join("");
}
function syncDamage(){
let p=product($("damageProduct").value),mobile=p&&p.type==="mobile",loc=$("damageLocation").value;
$("damageMobile").style.display=mobile?"block":"none";
$("damageAccessory").style.display=mobile?"none":"block";
$("damageImei").innerHTML=db.devices.filter(d=>d.productId===p?.id&&d.location===loc).map(d=>'<option value="'+esc(d.id)+'">'+esc(d.imei)+'</option>').join("");
}

function ensureDeviceBatch(device){
 if(device.batchId&&db.batches.some(b=>b.id===device.batchId))return db.batches.find(b=>b.id===device.batchId);
 const id=crypto.randomUUID(),cost=device.unitCost!=null?Number(device.unitCost):null;
 const p=product(device.productId),fallbackPrice=Number(device.sellingPrice??p?.salePrice);const batch={id,productId:device.productId,location:device.location,qty:1,unitCost:Number.isFinite(cost)&&cost>0?cost:null,sellingPrice:Number.isFinite(fallbackPrice)&&fallbackPrice>0?fallbackPrice:null,source:"legacy-untracked",costVerified:!!device.costVerified&&Number.isFinite(cost)&&cost>0,barcode:device.imei,createdAt:new Date().toISOString(),legacy:true};
 db.batches.push(batch);device.batchId=id;device.unitCost=batch.unitCost;device.costVerified=batch.costVerified;return batch;
}
function ensureAccessoryBatchCoverage(productId,location){
 const stock=db.accessories.find(a=>a.productId===productId&&a.location===location),total=Number(stock?.qty||0);
 const covered=db.batches.filter(b=>b.productId===productId&&b.location===location).reduce((n,b)=>n+Math.max(0,Number(b.qty||0)),0);
 const missing=Math.max(0,total-covered);
 if(missing>0){const id=crypto.randomUUID();const p=product(productId),price=Number(p?.salePrice);db.batches.push({id,productId,location,qty:missing,unitCost:null,sellingPrice:Number.isFinite(price)&&price>0?price:null,source:"legacy-untracked",costVerified:false,barcode:"SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase(),createdAt:new Date().toISOString(),legacy:true});if(stock){stock.batchIds=stock.batchIds||[];stock.batchIds.push(id);}}
}
function consumeAccessoryBatches(productId,location,qty,preferredBatchId=null){
 ensureAccessoryBatchCoverage(productId,location);
 let remaining=qty;const allocations=[];
 const layers=db.batches.filter(b=>b.productId===productId&&b.location===location&&Number(b.qty)>0).sort((a,b)=>{if(a.id===preferredBatchId)return -1;if(b.id===preferredBatchId)return 1;return String(a.createdAt||"").localeCompare(String(b.createdAt||""));});
 for(const b of layers){if(remaining<=0)break;const take=Math.min(remaining,Number(b.qty));b.qty-=take;allocations.push({batchId:b.id,qty:take,unitCost:b.unitCost??null,costVerified:!!b.costVerified});remaining-=take;}
 if(remaining>0)throw new Error("Batch quantity does not match available stock");
 return allocations;
}
function addAccessoryBatch(productId,location,qty,unitCost=null,source="stock-in"){
 const id=crypto.randomUUID(),cost=unitCost==null?null:Number(unitCost),verified=Number.isFinite(cost)&&cost>0;
 const p=product(productId),price=Number(p?.salePrice);const batch={id,productId,location,qty,unitCost:verified?cost:null,sellingPrice:Number.isFinite(price)&&price>0?price:null,source,costVerified:verified,barcode:"SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase(),createdAt:new Date().toISOString()};
 db.batches.push(batch);const stock=db.accessories.find(a=>a.productId===productId&&a.location===location);if(stock){stock.batchIds=stock.batchIds||[];stock.batchIds.push(id);}return batch;
}
function moveAccessoryBatches(productId,from,to,qty){
 const allocations=consumeAccessoryBatches(productId,from,qty),moved=[];
 allocations.forEach(layer=>{const source=db.batches.find(b=>b.id===layer.batchId),id=crypto.randomUUID();const copy={...source,id,location:to,qty:layer.qty,barcode:"SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase(),source:"transfer",transferredFromBatchId:source.id,createdAt:new Date().toISOString()};db.batches.push(copy);moved.push({sourceBatchId:source.id,batchId:id,qty:layer.qty,unitCost:layer.unitCost,costVerified:layer.costVerified});});
 return moved;
}
function restoreReturnedCostLayers(productId,location,qty,costLayers,source="customer-return"){
 let remaining=qty;const created=[];
 for(const layer of (costLayers||[])){if(remaining<=0)break;const take=Math.min(remaining,Number(layer.qty||0));if(!take)continue;const cost=layer.unitCost==null?null:Number(layer.unitCost),verified=!!layer.costVerified&&Number.isFinite(cost)&&cost>0,id=crypto.randomUUID();const p=product(productId),price=Number(p?.salePrice);db.batches.push({id,productId,location,qty:take,unitCost:verified?cost:null,sellingPrice:Number.isFinite(price)&&price>0?price:null,source, costVerified:verified,barcode:"SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase(),createdAt:new Date().toISOString(),returnedFromBatchId:layer.batchId||null});created.push({batchId:id,qty:take,unitCost:verified?cost:null,costVerified:verified});remaining-=take;}
 if(remaining>0){const b=addAccessoryBatch(productId,location,remaining,null,source);created.push({batchId:b.id,qty:remaining,unitCost:null,costVerified:false});}
 const stock=db.accessories.find(a=>a.productId===productId&&a.location===location);if(stock){stock.batchIds=stock.batchIds||[];created.forEach(x=>{if(!stock.batchIds.includes(x.batchId))stock.batchIds.push(x.batchId);});}
 return created;
}

function addDamageRecord({productId,location,qty,imeis=[],company="",reason="",source="damage",costLayers=[]}){
const verified=costLayers.length&&costLayers.every(x=>x.costVerified&&Number(x.unitCost)>0);
const lossValue=verified?costLayers.reduce((sum,x)=>sum+Number(x.qty)*Number(x.unitCost),0):null;
db.damages.push({id:crypto.randomUUID(),productId,location,qty,imeis:[...imeis],company,reason,source,costLayers,lossValue,costVerified:!!verified,at:now(),replacementReceived:0,replacementImeis:[],lossQty:0,status:"Pending"});
}
function syncSaleGstUI(){const gst=$("saleInvoiceType").value==="gst";$("saleGstRateWrap").style.display="none";if($("saleCustomerStateWrap"))$("saleCustomerStateWrap").style.display=gst?"grid":"none";syncCustomerState();}
function syncSale(){
syncSaleGstUI();$("saleCustomerState").onchange=()=>{if($("saleInvoiceType").value==="gst")renderSaleCart();};
$("saleLocation").value=activeLocation;
let p=product($("saleProduct").value),loc=activeLocation,mobile=p&&p.type==="mobile";
$("saleMobileFields").style.display=mobile?"block":"none";
$("saleAccessoryFields").style.display=mobile?"none":"block";
$("saleUnitPrice").value=p?Number(p.salePrice||0):0;
$("saleProductIcon").innerHTML=p?iconMarkup(p.icon)+" <span class=muted>"+esc(pname(p))+"</span>":"";
$("saleImei").innerHTML=db.devices.filter(d=>d.productId===p?.id&&d.location===loc).map(d=>`<option value="${esc(d.id)}">${esc(d.imei)}</option>`).join("");
renderSaleBatchOptions();
applySaleBatchPrice();
updateSalePreview();
}
function renderSaleBatchOptions(){
 const select=$("saleBatchSelect");if(!select)return;
 const p=product($("saleProduct").value),loc=activeLocation,previous=select.value;
 const batches=p&&p.type==="accessory"?db.batches.filter(b=>b.productId===p.id&&b.location===loc&&Number(b.qty)>0).sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||""))):[];
 select.innerHTML='<option value="">Automatic FIFO (batch price)</option><option value="__current__">Current Product Price</option>'+batches.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.barcode||"Batch")+' · '+Number(b.qty)+' units · Price ₹'+(Number(b.sellingPrice)>0?Number(b.sellingPrice).toFixed(2):"—")+' · '+(b.unitCost!=null?'Cost ₹'+Number(b.unitCost).toFixed(2):'Cost unverified')+'</option>').join("");
 if(previous==="__current__")select.value=previous;else if(batches.some(b=>b.id===previous))select.value=previous;
}
function setSalePriceFromBatch(batchId,fallback){
 const batch=db.batches.find(b=>b.id===batchId),price=Number(batch?.sellingPrice),fallbackPrice=Number(fallback||0);
 $("saleUnitPrice").value=Number.isFinite(price)&&price>0?price:(Number.isFinite(fallbackPrice)&&fallbackPrice>0?fallbackPrice:0);
 updateSalePreview();
}
function applySaleBatchPrice(){
 const p=product($("saleProduct").value);if(!p)return;
 if(p.type==="mobile"){
  const device=db.devices.find(d=>d.id===$("saleImei").value);
  setSalePriceFromBatch(device?.batchId,device?.sellingPrice??p.salePrice);return;
 }
 const selected=$("saleBatchSelect")?.value||"";
 if(selected==="__current__"){$("saleUnitPrice").value=Number(p.salePrice||0);updateSalePreview();return;}
 if(selected){setSalePriceFromBatch(selected,p.salePrice);return;}
 const first=db.batches.filter(b=>b.productId===p.id&&b.location===activeLocation&&Number(b.qty)>0).sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||"")))[0];
 setSalePriceFromBatch(first?.id,p.salePrice);
}
function updateSalePreview(){
$("saleLocation").value=activeLocation;
let p=product($("saleProduct").value),loc=activeLocation;
if(!p){$("saleAvailable").textContent="Select a product";$("saleLineAmount").textContent="₹0.00";return;}
let mobile=p.type==="mobile",available=mobile?db.devices.filter(d=>d.productId===p.id&&d.location===loc).length:(db.accessories.find(a=>a.productId===p.id&&a.location===loc)?.qty||0);
let qty=mobile?1:Number($("saleQty").value||0),price=Number($("saleUnitPrice").value||0);
$("saleAvailable").textContent=mobile?available+" device(s) available":available+" unit(s) available";
$("saleLineAmount").textContent="₹"+(Math.max(0,qty)*Math.max(0,price)).toFixed(2);
}
function addSaleItem(){
let p=product($("saleProduct").value),loc=activeLocation;if(!p)return appNotify("Add a product first");
let qty=1,device=null,imei="";
if(p.type==="mobile"){device=db.devices.find(d=>d.id===$("saleImei").value&&d.productId===p.id&&d.location===loc);if(!device)return appNotify("No available IMEI at this location");imei=device.imei;if(saleCart.some(x=>x.imei===imei))return appNotify("This IMEI is already in the invoice");}
else{qty=Number($("saleQty").value);let available=db.accessories.find(a=>a.productId===p.id&&a.location===loc)?.qty||0;let already=saleCart.filter(x=>x.productId===p.id).reduce((s,x)=>s+x.qty,0);if(!Number.isInteger(qty)||qty<1||qty+already>available)return appNotify("Quantity exceeds available stock");}
let rawPrice=$("saleUnitPrice").value.trim(),price=rawPrice===""?0:Number(rawPrice);if(!Number.isFinite(price)||price<0)return appNotify("Enter a valid sale price");
let batchAllocations=[];
if(p.type==="mobile"){
const b=db.batches.find(x=>x.id===device.batchId);
let unitCost=device.unitCost??b?.unitCost??null,verified=!!(device.costVerified??b?.costVerified);
if((!verified||!(Number(unitCost)>0))&&Number(p.purchasePrice)>0){unitCost=Number(p.purchasePrice);verified=true;device.unitCost=unitCost;device.costVerified=true;if(b){b.unitCost=unitCost;b.costVerified=true;}}
batchAllocations=[{batchId:b?.id||null,qty:1,unitCost,costVerified:verified}];
}
else{
let remaining=qty,preferredBatchId=$("saleBatchSelect")?.value||null;
const layers=db.batches.filter(b=>b.productId===p.id&&b.location===loc&&Number(b.qty)>0).sort((a,b)=>{if(a.id===preferredBatchId)return -1;if(b.id===preferredBatchId)return 1;return String(a.createdAt||"").localeCompare(String(b.createdAt||""));});
for(const b of layers){if(remaining<=0)break;const take=Math.min(remaining,Number(b.qty));let unitCost=b.unitCost??null,verified=!!b.costVerified;if((!verified||!(Number(unitCost)>0))&&Number(p.purchasePrice)>0){unitCost=Number(p.purchasePrice);verified=true;b.unitCost=unitCost;b.costVerified=true;}batchAllocations.push({batchId:b.id,qty:take,unitCost,costVerified:verified});remaining-=take;}
if(remaining>0){const legacyId=crypto.randomUUID();db.batches.push({id:legacyId,productId:p.id,location:loc,qty:remaining,unitCost:null,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,source:"legacy-untracked",costVerified:false,barcode:"",createdAt:new Date().toISOString(),legacy:true});batchAllocations.push({batchId:legacyId,qty:remaining,unitCost:null,costVerified:false});}
}
saleCart.push({productId:p.id,qty,imei,unitPrice:price,amount:qty*price,location:loc,gstRate:p.gstRate??null,taxType:p.saleTaxType||"exclusive",hsn:p.hsn||"",batchAllocations});
renderSaleCart();if(p.type==="mobile")syncSale();else updateSalePreview();
}
function updateSaleLinePrice(i,value){const item=saleCart[i];if(!item)return;const price=Number(value);if(value===""||!Number.isFinite(price)||price<=0){item.unitPrice=0;item.amount=0;renderSaleCart();return appNotify("Enter a selling price greater than ₹0.");}item.unitPrice=price;item.amount=price*Number(item.qty||1);renderSaleCart()}function updateSaleLineTax(i,key,value){if(!saleCart[i])return;saleCart[i][key]=key==="gstRate"?(value===""?null:Number(value)):value;renderSaleCart()}function removeSaleItem(i){saleCart.splice(i,1);renderSaleCart()}
const GST_STATE_CODES={"01":"Jammu and Kashmir","02":"Himachal Pradesh","03":"Punjab","04":"Chandigarh","05":"Uttarakhand","06":"Haryana","07":"Delhi","08":"Rajasthan","09":"Uttar Pradesh","10":"Bihar","11":"Sikkim","12":"Arunachal Pradesh","13":"Nagaland","14":"Manipur","15":"Mizoram","16":"Tripura","17":"Meghalaya","18":"Assam","19":"West Bengal","20":"Jharkhand","21":"Odisha","22":"Chhattisgarh","23":"Madhya Pradesh","24":"Gujarat","26":"Dadra and Nagar Haveli and Daman and Diu","27":"Maharashtra","29":"Karnataka","30":"Goa","31":"Lakshadweep","32":"Kerala","33":"Tamil Nadu","34":"Puducherry","35":"Andaman and Nicobar Islands","36":"Telangana","37":"Andhra Pradesh","38":"Ladakh","97":"Other Territory"};function stateFromGstin(gstin){return GST_STATE_CODES[String(gstin||"").slice(0,2)]||"";}function syncCustomerState(){const el=$("saleCustomerState");if(!el)return;const current=el.value,opts=Object.values(GST_STATE_CODES).sort((a,b)=>a.localeCompare(b));el.innerHTML='<option value="">Select customer state</option>'+opts.map(s=>'<option value="'+esc(s)+'">'+esc(s)+'</option>').join("");const shopState=stateFromGstin(db.locationGstins?.[activeLocation]);el.value=current||shopState||"";}function gstPlaceSplit(gstAmount,sellerState,buyerState){const inter=!!sellerState&&!!buyerState&&sellerState!==buyerState;return {type:inter?"IGST":"CGST + SGST",igst:inter?gstAmount:0,cgst:inter?0:gstAmount/2,sgst:inter?0:gstAmount/2};}
function saleTaxBreakdown(items,discount,defaultRate){const subtotal=items.reduce((n,x)=>n+Number(x.amount||0),0);let gst=0,taxableTotal=0,grand=0;const rows=items.map(x=>{const share=subtotal?discount*Number(x.amount||0)/subtotal:0,rate=Number(x.gstRate==null?(defaultRate??0):x.gstRate),gross=Math.max(0,Number(x.amount||0)-share);let taxable=0,tax=0,total=0;if((x.taxType||"exclusive")==="inclusive"){taxable=rate?gross/(1+rate/100):gross;tax=gross-taxable;total=gross;}else{taxable=gross;tax=taxable*rate/100;total=taxable+tax;}gst+=tax;taxableTotal+=taxable;grand+=total;return {...x,taxableValue:taxable,taxAmount:tax,discountShare:share,lineTotal:total,appliedGstRate:rate};});return {gst,taxableTotal,grand,rows};}function calculateSaleGst(items,discount,defaultRate){return saleTaxBreakdown(items,discount,defaultRate).gst;}
function renderSaleCart(){
if(!$("saleCartRows"))return;
const gstOn=$("saleInvoiceType").value==="gst",discount=Number($("saleDiscount").value)||0,defaultRate=null;
const subtotal=saleCart.reduce((sum,x)=>sum+Number(x.amount||0),0);
const breakdown=gstOn?saleTaxBreakdown(saleCart,discount,defaultRate):null;
$("saleCartRows").innerHTML=saleCart.map((x,i)=>{
 const p=product(x.productId)||{},taxMode=(x.taxType||"exclusive")==="inclusive"?"Inclusive":"Extra";
 const rates=[0,5,12,18,28];if(x.gstRate!=null&&!rates.includes(Number(x.gstRate)))rates.push(Number(x.gstRate));
 const gstControl=gstOn?'<select class="sale-line-gst" aria-label="GST percentage" data-ui-event="change" data-ui-action="saleLineTax" data-ui-index="'+i+'" data-ui-key="gstRate"><option value="">Select %</option>'+rates.sort((a,b)=>a-b).map(v=>'<option value="'+v+'" '+(x.gstRate!=null&&Number(x.gstRate)===v?'selected':'')+'>'+v+'%</option>').join('')+'</select><small class="muted">'+taxMode+'</small>':"—";
 return "<tr><td>"+iconMarkup(p.icon)+" <strong>"+esc(pname(p))+"</strong><br><small>HSN: "+esc(x.hsn||p.hsn||"-")+"</small></td><td>"+esc(x.imei||x.qty+" units")+"</td><td><input aria-label=\"Selling price per unit\" type=\"number\" min=\"0\" step=\"0.01\" value=\""+(Number(x.unitPrice)>0?Number(x.unitPrice):"")+"\" placeholder=\""+(Number(x.unitPrice)>0?"Rate":"Price required")+"\" data-ui-event=\"change\" data-ui-action=\"saleLinePrice\" data-ui-index=\""+i+"\" style=\"width:105px;min-width:90px\">"+(Number(x.unitPrice)>0?"":"<small>Price Missing</small>")+"</td><td>"+gstControl+"</td><td>₹"+Number(x.amount).toFixed(2)+"</td><td><button class=\"secondary sales-remove-item\" type=\"button\" data-ui-event=\"click\" data-ui-action=\"saleRemove\" data-ui-index=\""+i+"\">Remove</button></td></tr>";
 }).join("")||"<tr><td colspan='6' class='sales-empty-cart'>No products have been added to the invoice yet.</td></tr>";
 const total=gstOn?(breakdown?.grand||0):Math.max(0,subtotal-discount);
 $("saleTotal").textContent=total.toFixed(2);
 const preview=$("saleGstPreview");
 if(preview){
  const money=v=>"₹"+Number(v||0).toFixed(2);
  if(!saleCart.length){preview.innerHTML='<span class="muted">Invoice details will appear here when products are added.</span>';}
  else if(!gstOn){preview.innerHTML='<div class="sales-tax-row"><span>Subtotal</span><strong>'+money(subtotal)+'</strong></div><div class="sales-tax-row"><span>Discount</span><strong>− '+money(discount)+'</strong></div><div class="sales-tax-row"><span>GST</span><strong>Not applied</strong></div>';}
  else{
   const shopState=stateFromGstin(db.locationGstins?.[activeLocation]),buyerState=$("saleCustomerState")?.value||shopState,split=gstPlaceSplit(breakdown.gst,shopState,buyerState);
   preview.innerHTML='<div class="sales-tax-row"><span>Items Total</span><strong>'+money(subtotal)+'</strong></div><div class="sales-tax-row"><span>Discount</span><strong>− '+money(discount)+'</strong></div><div class="sales-tax-row"><span>Taxable Amount</span><strong>'+money(breakdown.taxableTotal)+'</strong></div>'+(split.type==="IGST"?'<div class="sales-tax-row"><span>IGST</span><strong>'+money(split.igst)+'</strong></div>':'<div class="sales-tax-row"><span>CGST</span><strong>'+money(split.cgst)+'</strong></div><div class="sales-tax-row"><span>SGST</span><strong>'+money(split.sgst)+'</strong></div>')+'<div class="sales-tax-note">The GST rate defaults from the product settings. You can change it in the Bill Items section if needed.</div>';
  }
 }
}
function invoiceMarkup(s){
const gstOn=s.invoiceType==="gst",subtotal=Number(s.subtotal||0),discount=Number(s.discount||0),sellerState=stateFromGstin(s.gstin),buyerState=s.customerState||sellerState,gstSplit=gstPlaceSplit(Number(s.gstAmount||0),sellerState,buyerState);
const taxRows=gstOn?saleTaxBreakdown(s.items,discount,s.defaultGstRate):null;let lines=s.items.map((x,i)=>{let p=product(x.productId)||{},t=taxRows?.rows[i],rate=t?.appliedGstRate??0;return `<tr><td>${iconMarkup(p.icon)} ${esc(pname(p))}<br><small>HSN: ${esc(x.hsn||p.hsn||"-")}</small></td><td>${esc(x.imei||x.qty)}</td><td>₹${Number(x.unitPrice).toFixed(2)}</td><td>₹${Number(x.amount).toFixed(2)}</td>${gstOn?`<td>${rate}%</td><td>₹${Number(t?.taxableValue||0).toFixed(2)}</td><td>₹${Number(t?.taxAmount||0).toFixed(2)}</td>`:""}</tr>`}).join("");
return `<div class="invoice-paper"><div style="display:flex;justify-content:space-between;gap:20px"><div><h2 style="margin:0;color:#17345d">SHEKH STOCK</h2>${gstOn?"<p>GST Invoice</p>":""}${gstOn?`<p><strong>GSTIN:</strong> ${esc(s.gstin||"")}</p>`:""}</div><div style="text-align:right"><strong>${esc(s.invoiceNo)}</strong><br>${esc(date(s.at))}<br>${esc(s.location)}</div></div><hr><p><strong>Customer:</strong> ${esc(s.customer||"Walk-in Customer")}<br><strong>Mobile:</strong> ${esc(s.phone||"-")}<br><strong>Staff:</strong> ${esc(s.staff)}</p><table style="width:100%"><thead><tr><th>Product</th><th>IMEI / Qty</th><th>Rate</th><th>Amount</th>${gstOn?"<th>GST %</th><th>Taxable Value</th><th>GST Amount</th>":""}</tr></thead><tbody>${lines}</tbody></table><div style="text-align:right;margin-top:18px"><p>Subtotal: ₹${subtotal.toFixed(2)}</p><p>Discount: ₹${discount.toFixed(2)}</p>${gstOn?`<p>Taxable Value: ₹${Number(s.taxableTotal??(subtotal-discount)).toFixed(2)}</p>${gstSplit.type==="IGST"?`<p>IGST: ₹${gstSplit.igst.toFixed(2)}</p>`:`<p>CGST: ₹${gstSplit.cgst.toFixed(2)}</p><p>SGST: ₹${gstSplit.sgst.toFixed(2)}</p>`}<p>Customer State: ${esc(buyerState||"Not selected")}</p>`:""}<h3>Grand Total: ₹${Number(s.total||0).toFixed(2)}</h3><p>Payment: ${esc(s.payment)}</p></div><hr><p style="text-align:center">Thank you for your purchase!</p>${gstOn?"<small>Computer-generated GST invoice</small>":"<small>Computer-generated invoice</small>"}</div>`;
}
function showInvoice(s){
if(!s)return;
const savedSale=db.sales.find(x=>x.id===s.id);if(!savedSale)return;
if(!$("salesHistory").classList.contains("active"))show("salesHistory");
const preview=$("invoicePreview");
preview.innerHTML='<div class="panel" style="border-color:#ded8f2"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><strong>Saved Invoice · Read Only</strong><span class="muted">Completed sale details cannot be changed here.</span></div></div>'+invoiceMarkup(savedSale)+`<div class="invoice-actions"><button type="button" data-print-invoice="1">Print Invoice</button><button type="button" class="secondary" data-ui-event="click" data-ui-action="closeInvoicePreview">Close</button></div>`;
preview.querySelector("[data-print-invoice]")?.addEventListener("click",()=>printInvoice(savedSale.id));
preview.style.display="block";
requestAnimationFrame(()=>preview.scrollIntoView({behavior:"smooth",block:"start"}));
}
function closeInvoicePreview(){
const preview=$("invoicePreview");if(preview){preview.innerHTML="";preview.style.display="none";}
}
function printInvoice(id){
let s=db.sales.find(x=>x.id===id);if(!s)return;
let w=window.open("","_blank","width=850,height=700");if(!w)return appNotify("Please allow pop-ups to print the invoice");
w.document.write(`<!doctype html><html><head><title>${esc(s.invoiceNo)}</title><style>body{font:14px Arial;margin:24px;color:#111}.invoice-paper{max-width:760px;margin:auto}.product-icon{width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;background:#edf4fb;color:#245b91;vertical-align:middle}.product-icon svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px;border-bottom:1px solid #ddd}@media print{button{display:none}}</style></head><body>${invoiceMarkup(s)}<script>window.onload=()=>window.print()<\/script></body></html>`);
w.document.close();
}
function completeSale(){
let staff=$("saleStaff").value.trim();if(!staff)return appNotify("Enter staff name");if(!saleCart.length){addSaleItem();if(!saleCart.length)return;}
let loc=activeLocation;
for(let x of saleCart){if(!Number.isFinite(Number(x.unitPrice))||Number(x.unitPrice)<=0)return appNotify("Selling price missing for "+pname(product(x.productId)||{name:"a product"})+". Enter a price in Bill Items before completing the invoice.");if(x.location!==loc)return appNotify("All invoice items must be from the selected sale location. Clear the invoice and add items again.");let p=product(x.productId);if(!p)return appNotify("A product is missing");if(p.type==="mobile"){if(!db.devices.some(d=>d.imei===x.imei&&d.location===loc&&d.productId===p.id))return appNotify("IMEI stock changed. Please refresh invoice items");}else{let stock=db.accessories.find(a=>a.productId===p.id&&a.location===loc)?.qty||0;if(stock<x.qty)return appNotify("Not enough stock for "+pname(p));}}
let subtotal=saleCart.reduce((s,x)=>s+x.amount,0),discount=Number($("saleDiscount").value)||0;if(discount<0||discount>subtotal)return appNotify("Discount cannot exceed subtotal");
let seq=db.sales.length+1,invoiceNo="SHS-"+localDateKey(new Date()).replace(/-/g,"")+"-"+String(seq).padStart(4,"0");
const invoiceType=$("saleInvoiceType").value,gstRateRaw=$("saleGstRate").value.trim(),defaultGstRate=gstRateRaw===""?null:Number(gstRateRaw),gstin=db.locationGstins?.[loc]||"",customerState=$("saleCustomerState").value,sellerState=stateFromGstin(gstin);if(invoiceType==="gst"&&!gstin)return appNotify("Add this shop's GSTIN using the Add GSTIN option in Manage Shops / Godowns.");if(invoiceType==="gst"&&!sellerState)return appNotify("The state code in the shop GSTIN could not be identified. Please check the GSTIN.");if(invoiceType==="gst"&&!customerState)return appNotify("Select a customer state for the GST invoice.");if(invoiceType==="gst"&&defaultGstRate!==null&&(!Number.isFinite(defaultGstRate)||defaultGstRate<0||defaultGstRate>100))return appNotify("Enter a valid GST rate from 0 to 100");let items=saleCart.map(x=>({...x,gstRate:x.gstRate==null?defaultGstRate:Number(x.gstRate)}));if(invoiceType==="gst"&&items.some(x=>x.gstRate==null||!Number.isFinite(x.gstRate)||x.gstRate<0||x.gstRate>100))return appNotify("Select a GST rate for every product using the GST column in Bill Items.");let gstAmount=invoiceType==="gst"?calculateSaleGst(items,discount,defaultGstRate):0;let taxSummary=invoiceType==="gst"?saleTaxBreakdown(items,discount,defaultGstRate):null;let sale={id:crypto.randomUUID(),invoiceNo,at:now(),location:loc,staff,customer:$("saleCustomer").value.trim(),phone:$("salePhone").value.trim(),customerState,sellerState,payment:$("salePayment").value,invoiceType,gstin:invoiceType==="gst"?gstin:"",defaultGstRate,items,subtotal,discount,gstAmount,taxableTotal:taxSummary?.taxableTotal??subtotal-discount,total:invoiceType==="gst"?taxSummary.grand:subtotal-discount};
for(let x of sale.items){let p=product(x.productId);if(p.type==="mobile"){const device=db.devices.find(d=>d.imei===x.imei&&d.location===loc&&d.productId===p.id);if(device?.batchId){const batch=db.batches.find(b=>b.id===device.batchId);if(batch)batch.qty=Math.max(0,Number(batch.qty||0)-1);}db.devices=db.devices.filter(d=>d.imei!==x.imei);}else{let stock=db.accessories.find(a=>a.productId===p.id&&a.location===loc);stock.qty-=x.qty;(x.batchAllocations||[]).forEach(layer=>{const batch=db.batches.find(b=>b.id===layer.batchId);if(batch)batch.qty=Math.max(0,Number(batch.qty||0)-layer.qty);});}const costs=(x.batchAllocations||[]).map(layer=>({batchId:layer.batchId,qty:layer.qty,unitCost:layer.unitCost,costVerified:layer.costVerified}));x.costLayers=costs;x.costOfGoodsSold=costs.every(c=>c.costVerified&&Number(c.unitCost)>0)?costs.reduce((sum,c)=>sum+c.qty*Number(c.unitCost),0):null;x.costVerified=x.costOfGoodsSold!==null;}
db.sales.push(sale);save();saleCart=[];render();showInvoice(sale);appNotify("Sale saved successfully. Invoice "+invoiceNo+" has been generated below. Use Print Invoice to print or save as PDF.");
}
function renderReturns(){
if(!$("returnRows"))return;
let q=($("returnSearch").value||"").toLowerCase();
$("returnRows").innerHTML=db.returns.slice().reverse().filter(r=>locationVisible(r.location)&&(pname(product(r.productId)||{})+" "+(r.imei||"")+" "+r.location+" "+(r.customer||"")+" "+(r.note||"")+" "+(r.invoiceNo||"")+" "+r.type).toLowerCase().includes(q)).map(r=>'<tr><td>'+date(r.at)+'</td><td>'+esc(r.type==="customer"?"Customer Return":"Shop Return")+'</td><td>'+esc(pname(product(r.productId)||{}))+'</td><td>'+esc(r.imei||r.qty+" units")+'</td><td>'+esc(r.location)+'</td><td>'+esc(r.condition||r.note||"")+(r.invoiceNo?'<br><small>Original Invoice: '+esc(r.invoiceNo)+'</small>':"")+'</td></tr>').join("")||'<tr><td colspan="6">No return records yet</td></tr>';
}
function renderDamages(){
if(!$("damageRows"))return;
let q=($("damageSearch").value||"").toLowerCase();
$("damageRows").innerHTML=db.damages.slice().reverse().filter(d=>locationVisible(d.location)&&(pname(product(d.productId)||{})+" "+d.imeis.join(" ")+" "+d.company+" "+d.status).toLowerCase().includes(q)).map(d=>{
let pending=d.qty-d.replacementReceived-d.lossQty,ids=d.imeis.length?d.imeis.join(", "):d.qty+" units";
let destinations=locations.filter(x=>db.locationTypes[x]==="shop"&&x!==d.location);
let move=destinations.length?'<div style="min-width:150px"><select id="damageMove_'+d.id+'">'+destinations.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("")+'</select><button type="button" class="secondary" data-ui-event="click" data-ui-action="moveDamageRecord" data-record-id="'+esc(d.id)+'">Send to Shop</button></div>':"";
let action=pending>0?'<button type="button" data-ui-event="click" data-ui-action="receiveReplacement" data-record-id="'+esc(d.id)+'">Receive Replacement</button> <button type="button" class="secondary" data-ui-event="click" data-ui-action="markTotalLoss" data-record-id="'+esc(d.id)+'">Mark Total Loss</button>':"Closed";
return '<tr><td>'+date(d.at)+'</td><td>'+esc(pname(product(d.productId)||{}))+'</td><td>'+esc(ids)+'</td><td>'+esc(d.company||"-")+'</td><td>'+d.replacementReceived+'</td><td>'+pending+'</td><td>'+d.lossQty+'</td><td>'+esc(d.status)+'<br>Current location: '+esc(d.location)+'<br>'+move+action+'</td></tr>';
}).join("")||'<tr><td colspan="8">No damage records for this location</td></tr>';
}
function moveDamageRecord(id){
const d=db.damages.find(x=>x.id===id);if(!d)return;
const target=$("damageMove_"+id)?.value;if(!target||target===d.location)return appNotify("Select a different destination shop");
const from=d.location;d.location=target;if(!Array.isArray(d.movements))d.movements=[];
d.movements.push({from,to:target,at:now()});save();render();
appNotify("The damage/replacement record has been transferred from "+from+" to "+target+". The replacement will now be received for the selected shop.");
}
function receiveReplacement(id){
let d=db.damages.find(x=>x.id===id);if(!d)return;
let pending=d.qty-d.replacementReceived-d.lossQty;if(pending<1)return appNotify("No pending quantity");
let shops=locations.filter(x=>db.locationTypes[x]==="shop"),choice=prompt("Select the shop where the replacement should be received.\n"+shops.map((x,i)=>(i+1)+". "+x).join("\n")+"\nLeave blank to use the current damage location: "+d.location);
if(choice===null)return;let destination=d.location;
if(choice.trim()){let n=Number(choice);if(!Number.isInteger(n)||n<1||n>shops.length)return appNotify("Select a valid shop number.");destination=shops[n-1];}
let raw=prompt("How many replacement items received? Pending: "+pending);if(raw===null)return;
let qty=Number(raw);if(!Number.isInteger(qty)||qty<1||qty>pending)return appNotify("Enter a valid quantity up to "+pending);
let p=product(d.productId);
let costRaw=prompt("Enter the actual per-unit cost of the replacement item (₹). Leave blank if the cost is unknown; it will remain unverified.");
if(costRaw===null)return;
let replacementCost=costRaw.trim()===""?null:Number(costRaw);
if(replacementCost!==null&&(!Number.isFinite(replacementCost)||replacementCost<0))return appNotify("Enter a valid replacement cost or leave the field blank.");
if(p.type==="mobile"){
let rawImeis=prompt("Enter "+qty+" NEW replacement IMEI(s), one per line (15 digits):");if(rawImeis===null)return;
let arr=rawImeis.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
if(arr.length!==qty||arr.some(x=>!/^[0-9]{15}$/.test(x))||new Set(arr).size!==arr.length||arr.some(x=>db.devices.some(v=>v.imei===x)))return appNotify("Enter exactly "+qty+" unique, unused 15-digit IMEI(s)");
arr.forEach(imei=>{const batchId=crypto.randomUUID(),verified=replacementCost!==null&&replacementCost>0;db.batches.push({id:batchId,productId:p.id,location:destination,qty:1,unitCost:verified?replacementCost:null,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,source:"replacement",costVerified:verified,barcode:imei,createdAt:new Date().toISOString(),replacementForDamageId:d.id});db.devices.push({id:crypto.randomUUID(),productId:p.id,imei,location:destination,batchId,unitCost:verified?replacementCost:null,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,costVerified:verified});});
d.replacementImeis.push(...arr);
}else{
let stock=db.accessories.find(a=>a.productId===p.id&&a.location===destination);if(!stock){stock={productId:p.id,location:destination,qty:0,batchIds:[]};db.accessories.push(stock);}
const batch=addAccessoryBatch(p.id,destination,qty,replacementCost,"replacement");stock.qty+=qty;stock.batchIds=stock.batchIds||[];if(!stock.batchIds.includes(batch.id))stock.batchIds.push(batch.id);
}
p.catalogLocations=p.catalogLocations||[];if(!p.catalogLocations.includes(destination))p.catalogLocations.push(destination);
db.categoryLocations=db.categoryLocations||{};db.categoryLocations[p.category]=db.categoryLocations[p.category]||[];if(!db.categoryLocations[p.category].includes(destination))db.categoryLocations[p.category].push(destination);
d.replacementReceived+=qty;d.replacementLocations=d.replacementLocations||[];d.replacementLocations.push({location:destination,qty,unitCost:replacementCost,costVerified:replacementCost!==null&&replacementCost>0,at:now()});
let left=d.qty-d.replacementReceived-d.lossQty;d.status=left===0?(d.lossQty>0?"Closed - Partial Replacement / Loss":"Replacement Received"):"Partially Received";
save();render();appNotify(qty+" replacement item(s) added to "+destination+" stock.");
}
function markTotalLoss(id){
let d=db.damages.find(x=>x.id===id);if(!d)return;
let pending=d.qty-d.replacementReceived-d.lossQty;if(pending<1)return;
if(!confirm("Mark remaining "+pending+" item(s) as Total Loss? This cannot be undone from this screen."))return;
d.lossQty+=pending;d.status=d.replacementReceived>0?"Closed - Partial Replacement / Loss":"Total Loss";
save();render();appNotify("Remaining quantity marked as Total Loss.");
}
async function renderSqliteSalesHistory(){
 const body=$("sqliteSalesRows"),status=$("sqliteSalesHistoryStatus");
 if(!body||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 body.innerHTML="<tr><td colspan='9'>Loading SQLite invoices…</td></tr>";
 try{
  const token=window.shekhDesktopSession.token;
  const filters=salesHistoryDateFilter?{from:salesHistoryDateFilter,to:salesHistoryDateFilter}:salesHistoryFromDate||salesHistoryToDate?{...(salesHistoryFromDate?{from:salesHistoryFromDate}:{}),...(salesHistoryToDate?{to:salesHistoryToDate}:{})}:{};
  if(!isGodownView()){
   const visibleLocations=await window.shekhDesktop.getLocations({token});
   const selectedLocation=visibleLocations.find(location=>location.name===activeLocation);
   if(!selectedLocation)throw new Error("Select a valid active shop to view its invoices.");
   filters.locationId=selectedLocation.id;
  }
  const rows=await window.shekhDesktop.getSalesHistory({token,filters});
  const q=String(($("sqliteSalesSearch")||$("salesSearch"))?.value||"").trim().toLowerCase();
  const filtered=rows.filter(s=>(String(s.invoice_number||"")+" "+String(s.customer_name||"")+" "+String(s.customer_phone||"")+" "+String(s.location_name||"")).toLowerCase().includes(q));
  body.innerHTML=filtered.map(s=>"<tr><td>"+esc(s.invoice_number)+"</td><td>"+date(s.created_at)+"</td><td>"+esc(s.customer_name||"Walk-in")+"</td><td>"+esc(s.location_name)+"</td><td>"+formatMoney(s.subtotal_minor/100)+"</td><td>"+formatMoney(s.discount_minor/100)+"</td><td>"+formatMoney(s.taxable_total_minor/100)+"</td><td>"+formatMoney(s.tax_minor/100)+"</td><td><strong>"+formatMoney(s.total_minor/100)+"</strong></td><td><button type='button' class='secondary' data-sqlite-sale-id='"+esc(s.id)+"'>View</button></td></tr>").join("")||"<tr><td colspan='10'>No invoices found for this filter.</td></tr>";
  status.textContent=filtered.length+" invoice(s). Completed invoices are read-only."; 
  if(salesHistoryDateFilter||salesHistoryFromDate||salesHistoryToDate){const totalEl=$("salesDateTotal");if(totalEl)totalEl.textContent="Total Sales: "+formatMoney(filtered.reduce((sum,row)=>sum+Number(row.total_minor||0)/100,0));}
  body.querySelectorAll("button[data-sqlite-sale-id]").forEach(button=>button.addEventListener("click",()=>showSqliteSaleDetails(button.dataset.sqliteSaleId)));
 }catch(error){body.innerHTML="<tr><td colspan='10'>Could not load SQLite invoices.</td></tr>";status.textContent=error.message||"Invoice history could not be loaded.";}
}
async function showSqliteSaleDetails(saleId){
 const target=$("sqliteInvoiceDetails");if(!target)return;
 target.style.display="block";target.innerHTML="<p class='muted'>Loading invoice details…</p>";
 try{
  const result=await window.shekhDesktop.getSaleDetails({token:window.shekhDesktopSession.token,saleId});
  const s=result.sale;
  const taxMinor=Number(s.tax_minor||0),hasStateSnapshot=Boolean(s.seller_state_code&&s.customer_state_code),sameState=hasStateSnapshot&&s.seller_state_code===s.customer_state_code;
  const taxSummary=s.invoice_type==="gst"?(hasStateSnapshot?(sameState?"CGST: "+formatMoney(Math.floor(taxMinor/2)/100)+" · SGST: "+formatMoney((taxMinor-Math.floor(taxMinor/2))/100):"IGST: "+formatMoney(taxMinor/100)):"GST: "+formatMoney(taxMinor/100)+" · State snapshot unavailable"):"GST: "+formatMoney(taxMinor/100);
  target.innerHTML="<h3>Invoice "+esc(s.invoice_number)+"</h3><p class='muted'>"+esc(s.location_name)+" · "+date(s.created_at)+" · "+esc(s.customer_name||"Walk-in")+"</p><p><strong>"+(s.invoice_type==="gst"?"GST Tax Invoice":s.invoice_type==="non_gst"?"Non-GST Invoice":"Legacy Invoice")+"</strong>"+(s.seller_gstin_snapshot?" · Seller GSTIN: "+esc(s.seller_gstin_snapshot):"")+(s.customer_state_code?" · Customer State Code: "+esc(s.customer_state_code):"")+"</p><p>Payment: "+esc(s.payment_method||"Not recorded")+(s.payment_reference?" · Ref: "+esc(s.payment_reference):"")+"</p><div class='tablewrap'><table><thead><tr><th>Product</th><th>HSN</th><th>IMEI</th><th>Qty</th><th>Unit Price</th><th>GST / Price Basis</th><th>Taxable Value</th><th>GST Amount</th><th>Returned (Good / Damaged)</th><th>Line Total</th></tr></thead><tbody>"+result.items.map(item=>"<tr><td>"+esc(item.product_name)+"</td><td>"+esc(item.hsn_snapshot||"—")+"</td><td>"+esc(item.imei||"—")+"</td><td>"+item.quantity+"</td><td>"+formatMoney(item.unit_price_minor/100)+"</td><td>"+Number(item.gst_percent||0)+"%</td><td>"+formatMoney(item.taxable_line_minor/100)+"</td><td>"+formatMoney((Number(item.line_total_minor||0)-Number(item.taxable_line_minor||0))/100)+"</td><td>"+Number(item.returned_good_quantity||0)+" / "+Number(item.returned_damaged_quantity||0)+"</td><td>"+formatMoney(item.line_total_minor/100)+"</td></tr>").join("")+"</tbody></table></div><p><strong>Subtotal: "+formatMoney(s.subtotal_minor/100)+" · Discount: "+formatMoney(s.discount_minor/100)+" · Taxable: "+formatMoney(s.taxable_total_minor/100)+" · "+taxSummary+" · Total: "+formatMoney(s.total_minor/100)+"</strong></p><button type='button' class='secondary' id='sqlitePrintInvoice'>Print Invoice</button>";
  target.querySelector("#sqlitePrintInvoice")?.addEventListener("click",()=>printSqliteInvoice(s,result.items,taxSummary));
  target.scrollIntoView({behavior:"smooth",block:"nearest"});
 }catch(error){target.innerHTML="<p role='alert'>"+esc(error.message)+"</p>";}
}
function printSqliteInvoice(sale,items,taxSummary){
 const win=window.open("","_blank","width=850,height=700");
 if(!win)return appNotify("Please allow pop-ups to print the invoice");
 const rows=items.map(item=>"<tr><td>"+esc(item.product_name)+"</td><td>"+esc(item.hsn_snapshot||"—")+"</td><td>"+esc(item.imei||"—")+"</td><td>"+Number(item.quantity||0)+"</td><td>"+formatMoney(Number(item.unit_price_minor||0)/100)+"</td><td>"+Number(item.gst_percent||0)+"% "+(item.price_includes_gst?"Inclusive":"Exclusive")+"</td><td>"+formatMoney(Number(item.taxable_line_minor||0)/100)+"</td><td>"+formatMoney((Number(item.line_total_minor||0)-Number(item.taxable_line_minor||0))/100)+"</td><td>"+formatMoney(Number(item.line_total_minor||0)/100)+"</td></tr>").join("");
 const title=esc(sale.invoice_number);
 const invoiceType=sale.invoice_type==="gst"?"GST Tax Invoice":sale.invoice_type==="non_gst"?"Non-GST Invoice":"Legacy Invoice";
 const content="<main><h1>Shekh Stock</h1><h2>"+invoiceType+"</h2><p><strong>Invoice:</strong> "+title+"</p><p><strong>Shop:</strong> "+esc(sale.location_name)+"</p><p><strong>Date:</strong> "+esc(date(sale.created_at))+"</p><p><strong>Customer:</strong> "+esc(sale.customer_name||"Walk-in")+(sale.customer_phone?" · "+esc(sale.customer_phone):"")+"</p>"+(sale.seller_gstin_snapshot?"<p><strong>Seller GSTIN:</strong> "+esc(sale.seller_gstin_snapshot)+"</p>":"")+(sale.seller_state_code?"<p><strong>Seller state code:</strong> "+esc(sale.seller_state_code)+"</p>":"")+(sale.customer_state_code?"<p><strong>Place of supply (state code):</strong> "+esc(sale.customer_state_code)+"</p>":"")+"<p><strong>Payment:</strong> "+esc(sale.payment_method||"Not recorded")+(sale.payment_reference?" · "+esc(sale.payment_reference):"")+"</p><table><thead><tr><th>Product</th><th>HSN</th><th>IMEI</th><th>Qty</th><th>Unit Price</th><th>GST</th><th>Taxable Value</th><th>GST Amount</th><th>Line Total</th></tr></thead><tbody>"+rows+"</tbody></table><section class='totals'><p>Subtotal: "+formatMoney(sale.subtotal_minor/100)+"</p><p>Discount: "+formatMoney(sale.discount_minor/100)+"</p><p>Taxable Value: "+formatMoney(sale.taxable_total_minor/100)+"</p><p>"+esc(taxSummary)+"</p><h2>Total: "+formatMoney(sale.total_minor/100)+"</h2></section><p class='foot'>Thank you for your business.</p></main>";
 win.onload=()=>win.print();
 win.document.write("<!doctype html><html><head><meta charset='utf-8'><title>"+title+"</title><style>body{font:14px Arial,sans-serif;color:#111;margin:24px}main{max-width:780px;margin:auto}h1,h2{margin:0 0 12px}h1{font-size:22px}p{margin:8px 0}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{padding:9px 7px;border-bottom:1px solid #ddd;text-align:left;font-size:12px}.totals{margin:20px 0 0 auto;max-width:300px}.totals h2{border-top:2px solid #222;padding-top:10px}.foot{text-align:center;margin-top:36px}@media print{body{margin:10mm}}</style></head><body>"+content+"</body></html>");
 win.document.close();
}
function bindSqliteSalesHistory(){
 const button=$("refreshSqliteSalesHistory");if(button&&!button.dataset.bound){button.dataset.bound="1";button.addEventListener("click",renderSqliteSalesHistory);}
 renderSqliteSalesHistory();
}
async function renderSqliteInventoryOverview(){
 const body=$("sqliteInventoryRows"),status=$("sqliteInventoryStatus");
 if(!body||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 body.innerHTML="<tr><td colspan='6'>Loading inventory…</td></tr>";
 try{
  await refreshSqliteCatalogCache();
  const all=await window.shekhDesktop.getInventoryOverview({token:window.shekhDesktopSession.token});
  const rows=all.filter(row=>isGodownView()||row.location_name===activeLocation);
  body.innerHTML=rows.map(row=>"<tr><td>"+esc(row.name)+"</td><td>"+esc(row.category||"Uncategorized")+"</td><td>"+esc(row.product_type)+"</td><td>"+esc(row.location_name)+"</td><td><strong>"+Number(row.quantity||0)+"</strong></td><td>"+(row.is_low_stock?"<span style='color:#b77908;font-weight:750'>Low</span>":"<span style='color:#16813a'>OK</span>")+"</td></tr>").join("")||"<tr><td colspan='6'>No products or active locations found.</td></tr>";
  status.textContent=rows.length+" product/location rows from SQLite. "+(isGodownView()?"Godown view: all active locations are shown.":"Shop view: only "+activeLocation+" is shown.")+" Only current location stock is shown.";
 }catch(error){body.innerHTML="<tr><td colspan='6'>Could not load inventory.</td></tr>";status.textContent=error.message||"Inventory could not be loaded.";}
}
function bindSqliteInventoryOverview(){
 const button=$("refreshSqliteInventory");if(button&&!button.dataset.bound){button.dataset.bound="1";button.addEventListener("click",renderSqliteInventoryOverview);}
 renderSqliteInventoryOverview();
}
function renderSalesHistory(){
if(!$("salesRows"))return;
let q=($("salesSearch").value||"").toLowerCase();
const info=$("salesDateFilterInfo");
if(info){info.style.display=(salesHistoryDateFilter||salesHistoryFromDate||salesHistoryToDate)?"flex":"none";const span=info.querySelector("span");if(span)span.textContent=salesHistoryDateFilter?"Showing sales for "+salesHistoryDateFilter.split("-").reverse().join("-"):"Showing sales from "+(salesHistoryFromDate||"beginning")+" to "+(salesHistoryToDate||"today");const totalEl=$("salesDateTotal");if(totalEl){if(document.body.classList.contains("ss-desktop-mode")&&window.shekhDesktopSession?.token)totalEl.textContent="Loading filtered total…";else{const daySales=db.sales.filter(s=>locationVisible(s.location)&&(!salesHistoryDateFilter||localDateKey(s.at)===salesHistoryDateFilter)&&(!salesHistoryFromDate||localDateKey(s.at)>=salesHistoryFromDate)&&(!salesHistoryToDate||localDateKey(s.at)<=salesHistoryToDate));const dayTotal=daySales.reduce((sum,s)=>sum+Number(s.total||0),0);totalEl.textContent="Total Sales: "+formatMoney(dayTotal);}} }
if($("sqliteSalesRows"))renderSqliteSalesHistory();
$("salesRows").innerHTML=db.sales.slice().reverse().filter(s=>locationVisible(s.location)&&(!salesHistoryDateFilter||localDateKey(s.at)===salesHistoryDateFilter)&&(!salesHistoryFromDate||localDateKey(s.at)>=salesHistoryFromDate)&&(!salesHistoryToDate||localDateKey(s.at)<=salesHistoryToDate)&&(s.invoiceNo+" "+s.customer+" "+s.phone+" "+s.staff).toLowerCase().includes(q)).map(s=>'<tr><td>'+esc(s.invoiceNo)+'</td><td>'+date(s.at)+'</td><td>'+esc(s.customer||"Walk-in")+'</td><td>'+esc(s.location)+'</td><td>₹'+Number(s.total||0).toFixed(2)+'</td><td>'+esc(s.payment)+'</td><td><button type="button" data-sale-id="'+esc(s.id)+'" data-ui-event="click" data-ui-action="viewSale">View / Print</button></td></tr>').join("")||"<tr><td colspan='7'>No sales found for the selected filter.</td></tr>";
}

function code39Svg(value){
const p={"0":"nnnwwnwnn","1":"wnnwnnnnw","2":"nnwwnnnnw","3":"wnwwnnnnn","4":"nnnwwnnnw","5":"wnnwwnnnn","6":"nnwwwnnnn","7":"nnnwnnwnw","8":"wnnwnnwnn","9":"nnwwnnwnn","A":"wnnnnwnnw","B":"nnwnnwnnw","C":"wnwnnwnnn","D":"nnnnwwnnw","E":"wnnnwwnnn","F":"nnwnwwnnn","G":"nnnnnwwnw","H":"wnnnnwwnn","I":"nnwnnwwnn","J":"nnnnwwwnn","K":"wnnnnnnww","L":"nnwnnnnww","M":"wnwnnnnwn","N":"nnnnwnnww","O":"wnnnwnnwn","P":"nnwnwnnwn","Q":"nnnnnnwww","R":"wnnnnnwwn","S":"nnwnnnwwn","T":"nnnnwnwwn","U":"wwnnnnnnw","V":"nwwnnnnnw","W":"wwwnnnnnn","X":"nwnnwnnnw","Y":"wwnnwnnnn","Z":"nwwnwnnnn","-":"nwnnnnwnw",".":"wwnnnnwnn"," ":"nwwnnnwnn","$":"nwnwnwnnn","/":"nwnwnnnwn","+":"nwnnnwnwn","%":"nnnwnwnwn","*":"nwnnwnwnn"};
const s=String(value||"").toUpperCase();if(!s||![...s].every(c=>p[c]))throw new Error("Invalid Code 39 value");
const all="*"+s+"*";let x=10,bars=[];
for(let a=0;a<all.length;a++){const pat=p[all[a]];for(let j=0;j<9;j++){const width=pat[j]==="w"?5:2;if(j%2===0)bars.push("<rect x='"+x+"' y='0' width='"+width+"' height='120'/>");x+=width;}if(a<all.length-1)x+=2;}
return "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 "+(x+10)+" 120'><rect width='100%' height='100%' fill='white'/>"+bars.join("")+"</svg>";
}
function renderBarcodeOptions(){
const ps=$("barcodeProduct"),ls=$("barcodeLocation"),it=$("barcodeItem");if(!ps||!ls||!it)return;
const oldProduct=ps.value,oldItem=it.value;ps.innerHTML=db.products.map(p=>"<option value='"+esc(p.id)+"'>"+esc(pname(p))+"</option>").join("");if(db.products.some(p=>p.id===oldProduct))ps.value=oldProduct;
ls.innerHTML="<option value='"+esc(activeLocation)+"'>"+esc(activeLocation)+"</option>";ls.value=activeLocation;
const p=product(ps.value);let items=p&&p.type==="mobile"?db.devices.filter(d=>d.productId===p.id&&d.location===activeLocation).map(d=>({id:d.id,kind:"imei",code:d.imei,qty:1,label:"IMEI: "+d.imei})):p?db.batches.filter(x=>x.productId===p.id&&x.location===activeLocation&&Number(x.qty)>0).map(x=>({id:x.id,kind:"batch",code:x.barcode||"",qty:Number(x.qty),label:(x.barcode||"Barcode missing")+" · Batch stock: "+Number(x.qty)})):[];if(p&&p.type==="accessory"&&p.barcode){const total=productLocationQty(p,activeLocation);items.unshift({id:"product-sku",kind:"sku",code:p.barcode,qty:total,label:"Product SKU · Product-level barcode · "+total+" units in stock"});}
it.innerHTML=items.map(x=>"<option value='"+esc(x.id)+"' data-kind='"+x.kind+"' data-code='"+esc(x.code)+"' data-qty='"+x.qty+"'>"+esc(x.kind==="sku"?"Product SKU: "+x.code+" · "+x.qty+" units in stock":x.kind==="imei"?"IMEI: "+x.code:"Batch: "+(x.code||"Barcode missing")+" · "+x.qty+" units")+"</option>").join("");if(items.some(x=>x.id===oldItem))it.value=oldItem;
if($("barcodeItemHint"))$("barcodeItemHint").textContent=p&&p.type==="mobile"?"Mobile labels use each device's unique IMEI.":"Product SKU is shared by the product; batch barcodes identify individual purchase/stock batches. The unit count beside a SKU is total stock, not a separate one-unit batch.";
updateBarcodePreview();
}
async function generateMissingBarcode(){
const p=product($("barcodeProduct").value);if(!p||p.type==="mobile")return appNotify("Mobile devices use their original IMEI as the barcode.");
const selectedId=$("barcodeItem").value;
let b=db.batches.find(x=>x.id===selectedId&&x.productId===p.id&&x.location===activeLocation);
if(!b||b.barcode)b=db.batches.find(x=>x.productId===p.id&&x.location===activeLocation&&Number(x.qty)>0&&!x.barcode);
if(!b)return appNotify("All available stock batches for this product already have barcodes. No new barcode is required.");
let code;do{code="SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase();}while(db.batches.some(x=>x.barcode===code)||db.products.some(x=>x.barcode===code));
try{
 if(window.shekhDesktopSession?.token&&window.shekhDesktop?.setBatchBarcode){
  const result=await window.shekhDesktop.setBatchBarcode({token:window.shekhDesktopSession.token,batchId:b.id,barcode:code});
  code=result.barcode;
 }
 b.barcode=code;save();renderBarcodeOptions();renderBatchInventory();$("barcodeItem").value=b.id;updateBarcodePreview();appNotify("The missing batch barcode has been saved to the database.");
}catch(error){appNotify(error.message||"Batch barcode could not be saved.");}
}
function setBarcodeCopiesToBatchQty(){
const p=product($("barcodeProduct").value),o=$("barcodeItem").selectedOptions[0];if(!p||!o)return appNotify("Select a product and barcode item.");const qty=p.type==="mobile"?1:Number(o.dataset.qty||1);$("barcodeCopies").value=Math.min(qty,500);if(qty>500)appNotify("Maximum 500 labels per print. Repeat for remaining labels.");if(o.dataset.kind==="sku")appNotify("Product SKU selected: printing labels for total current stock. Each scan adds one unit to a sale.");
}

function printBarcodeLabel(){
const p=product($("barcodeProduct").value),o=$("barcodeItem").selectedOptions[0];if(!p||!o)return appNotify("Select a product and location stock item.");
const code=o.dataset.code||"",copies=p.type==="mobile"?1:Number($("barcodeCopies").value);if(!code)return appNotify("Barcode is missing. Generate a barcode or select another item.");
if(!Number.isInteger(copies)||copies<1||copies>500)return appNotify("Enter a copy count between 1 and 500.");
let svg;try{svg=code39Svg(code)}catch(e){return appNotify(e.message)}
const z=$("barcodeSize").value.split("x").map(Number);let labels="";
for(let i=0;i<copies;i++)labels+="<div class='label'><b>"+esc(pname(p))+"</b>"+svg+"<small>"+esc(code)+"</small></div>";
const w=window.open("","_blank","width=600,height=600");if(!w)return appNotify("Allow pop-ups in your browser to print barcode labels.");
const css="@page{size:"+z[0]+"mm "+z[1]+"mm;margin:0}body{margin:0;font-family:Arial}.label{width:"+z[0]+"mm;height:"+z[1]+"mm;box-sizing:border-box;padding:2mm;display:flex;flex-direction:column;align-items:center;justify-content:center;page-break-after:always}.label svg{width:100%;max-height:"+(z[1]-12)+"mm;fill:black}b{font-size:9pt}small{font-size:8pt}";
w.document.write("<html><head><style>"+css+"\\n\\n</style></head><body>"+labels+"<script>window.onload=function(){window.print()}<"+"/script></body></html>");w.document.close();
}

function renderBatchInventory(){
 const body=$("batchInventoryRows");if(!body)return;
 const q=($("batchInventorySearch")?.value||"").trim().toLowerCase();
 const rows=db.batches.filter(b=>b.location===activeLocation&&Number(b.qty)>0&&catalogProducts(activeLocation).some(p=>p.id===b.productId)).filter(b=>{const p=product(b.productId)||{};return (pname(p)+" "+(b.barcode||"")).toLowerCase().includes(q);}).sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||"")));
 body.innerHTML=rows.map(b=>{const p=product(b.productId)||{};return '<tr><td>'+esc(pname(p))+'</td><td>'+esc(b.barcode||"—")+'</td><td>'+Number(b.qty)+'</td><td>'+(b.costVerified&&Number(b.unitCost)>0?'₹'+Number(b.unitCost).toFixed(2):'<span class="muted">Unverified</span>')+'</td><td>'+esc(b.source||"—")+'</td><td>'+esc(b.createdAt?date(b.createdAt):"—")+'</td></tr>';}).join("")||"<tr><td colspan='6'>No batch stock found at this location</td></tr>";
}
function renderProductSummary(){
const products=catalogProducts(activeLocation),mobiles=db.devices.filter(d=>d.location===activeLocation),accessories=db.accessories.filter(a=>a.location===activeLocation).reduce((n,a)=>n+Number(a.qty||0),0),batches=db.batches.filter(b=>b.location===activeLocation&&Number(b.qty)>0&&products.some(p=>p.id===b.productId)).length;
if($("productPageLocation"))$("productPageLocation").textContent=activeLocation;
if($("productSummaryCount"))$("productSummaryCount").textContent=products.length.toLocaleString("en-IN");
if($("productSummaryMobiles"))$("productSummaryMobiles").textContent=mobiles.length.toLocaleString("en-IN");
if($("productSummaryAccessories"))$("productSummaryAccessories").textContent=accessories.toLocaleString("en-IN");
if($("productSummaryBatches"))$("productSummaryBatches").textContent=batches.toLocaleString("en-IN");
}
function renderProductManager(){
const body=$("productManageRows");if(!body)return;
const q=($("manageProductSearch").value||"").toLowerCase();
body.innerHTML=catalogProducts().filter(p=>(pname(p)+" "+productCategory(p)+" "+(p.barcode||"")).toLowerCase().includes(q)).map(p=>{
const stockText=String(productLocationQty(p,activeLocation));
return '<tr><td class="icon-preview">'+iconMarkup(p.icon)+'</td><td>'+esc(pname(p))+'</td><td><span class="category-chip">'+esc(productCategory(p))+'</span></td><td>'+(p.type==="mobile"?"Mobile":"Accessory")+'</td><td>'+stockText+'</td><td>'+esc(p.barcode||"-")+'</td><td><button type="button" data-ui-event="click" data-ui-action="editProduct" data-record-id="'+esc(p.id)+'">Edit</button> <button type="button" class="secondary" data-ui-event="click" data-ui-action="deleteProduct" data-record-id="'+esc(p.id)+'">Delete</button></td></tr>';
}).join("")||"<tr><td colspan='7'>No products found</td></tr>";
}
function editProduct(id){
const p=product(id);if(!p)return appNotify("Product not found");
$("editProductId").value=p.id;$("editProductName").value=p.name||"";$("editProductBrand").value=p.brand||"";$("editProductModel").value=p.model||"";$("editProductCategory").value=productCategory(p);
$("editProductSalePrice").value=Number(p.salePrice||0);$("editProductPurchasePrice").value=p.purchasePrice==null?"":p.purchasePrice;$("editProductGstRate").value=p.gstRate==null?"":String(p.gstRate);$("editProductTaxType").value=p.saleTaxType||"exclusive";$("editProductHsn").value=p.hsn||"";
$("editProductMinStock").value=Number(p.minStock||0);$("editProductBarcode").value=p.barcode||"";const knownIcons=["phone","charger","earbuds","battery","box","case","watch","laptop","parts","gadget"];if(knownIcons.includes(p.icon||"box")){$("editProductIcon").value=p.icon||"box";$("editCustomIcon").value="";}else{$("editProductIcon").value="custom";$("editCustomIcon").value=p.icon||"";}toggleEditCustomIcon();
$("productEditPanel").style.display="block";$("productEditPanel").scrollIntoView({behavior:"smooth",block:"start"});
}
function cancelProductEdit(){$("productEditForm").reset();$("productEditPanel").style.display="none";}
async function deleteProduct(id){
const p=product(id);if(!p)return;
const qty=p.type==="mobile"?db.devices.some(d=>d.productId===id):db.accessories.some(x=>x.productId===id&&Number(x.qty||0)>0);
if(qty)return appNotify("This product still has stock. Sell, transfer, or otherwise clear the stock before deleting the product.");
const historyKeys=["transfers","stockOuts","sales","returns","damages","adjustments","purchases"];
const hasHistory=historyKeys.some(k=>Array.isArray(db[k])&&db[k].some(x=>x&&(x.productId===id||(Array.isArray(x.items)&&x.items.some(it=>it&&it.productId===id)))));
if(hasHistory)return appNotify("This product has transaction history and cannot be deleted to preserve your records.");
if(!p.sqliteId)return appNotify("This product is not linked to the SQLite catalog and cannot be safely deactivated.");
if(!confirm('"'+pname(p)+'" will be archived from active products. Historical records will be preserved. Continue?'))return;
try{await window.shekhDesktop.deactivateProduct({token:window.shekhDesktopSession?.token,productId:p.sqliteId});}
catch(error){return appNotify("SQLite product archive failed: "+error.message);}
db.products=db.products.filter(x=>x.id!==id);db.accessories=db.accessories.filter(x=>x.productId!==id);save();cancelProductEdit();render();appNotify("Product archived. Historical records have been preserved.");
}$("productEditForm").onsubmit=async e=>{
e.preventDefault();const p=product($("editProductId").value);if(!p)return appNotify("Product not found");
const name=$("editProductName").value.trim(),barcode=$("editProductBarcode").value.trim(),salePrice=Number($("editProductSalePrice").value),purchaseRaw=$("editProductPurchasePrice").value.trim(),purchasePrice=purchaseRaw===""?null:Number(purchaseRaw),minStock=Number($("editProductMinStock").value);
if(!name)return appNotify("Enter a product name.");
if(!Number.isFinite(salePrice)||salePrice<0)return appNotify("Enter a valid selling price.");
if(purchasePrice!==null&&(!Number.isFinite(purchasePrice)||purchasePrice<0))return appNotify("Enter a valid purchase price.");
if(!Number.isInteger(minStock)||minStock<0)return appNotify("Minimum stock must be zero or a positive whole number.");
if(barcode&&db.products.some(x=>x.id!==p.id&&x.barcode&&x.barcode.toLowerCase()===barcode.toLowerCase()))return appNotify("This barcode is already assigned to another product.");
const category=$("editProductCategory").value.trim();if(!category)return appNotify("Enter a category.");const selectedIcon=$("editProductIcon").value,customIcon=$("editCustomIcon").value.trim();if(selectedIcon==="custom"&&!customIcon)return appNotify("Enter a custom emoji icon.");
const gr=$("editProductGstRate").value.trim(),gstRate=gr===""?null:Number(gr);
if(gstRate!==null&&(!Number.isFinite(gstRate)||gstRate<0||gstRate>100))return appNotify("Enter a valid GST rate between 0 and 100.");
if(!p.sqliteId)return appNotify("This product is not linked to the SQLite catalog. Update is blocked to prevent mismatched stock data.");
const productUpdate={name,brand:$("editProductBrand").value.trim(),model:$("editProductModel").value.trim(),category,barcode:barcode||null,icon:selectedIcon==="custom"?customIcon:selectedIcon,hsnCode:$("editProductHsn").value.trim(),saleTaxType:$("editProductTaxType").value,sellingPriceMinor:Math.round(salePrice*100),gstPercent:gstRate===null?undefined:gstRate,lowStockLimit:minStock};
if(purchasePrice!==null)productUpdate.purchasePriceMinor=Math.round(purchasePrice*100);
try{await window.shekhDesktop.updateProduct({token:window.shekhDesktopSession?.token,productId:p.sqliteId,product:productUpdate});}
catch(error){return appNotify("SQLite product update failed: "+error.message);}
p.name=name;p.brand=productUpdate.brand;p.model=productUpdate.model;p.category=category;if(!db.categories.includes(category))db.categories.push(category);p.gstRate=gstRate===null?p.gstRate:gstRate;p.saleTaxType=$("editProductTaxType").value;p.hsn=$("editProductHsn").value.trim();p.salePrice=salePrice;if(purchasePrice!==null)p.purchasePrice=purchasePrice;p.minStock=minStock;p.barcode=barcode;p.icon=selectedIcon==="custom"?customIcon:selectedIcon;
save();cancelProductEdit();render();appNotify("Product details updated in SQLite.");
};
let editingCategoryName=null;
function renderCategoryManager(){
const list=$("categoryManagerList");if(!list)return;
$("categoryManagerLocation").textContent=activeLocation;
const query=($("categoryManagerSearch")?.value||"").trim().toLowerCase();
const categories=catalogCategories(activeLocation);
$("categoryManagerCount").textContent=categories.length+" categories";
const rows=categories.filter(c=>c.toLowerCase().includes(query)).map(category=>{
 const linked=catalogProducts(activeLocation).filter(p=>productCategory(p)===category).length;
 const encoded=encodeURIComponent(category).replaceAll("'","%27");
 return '<div class="category-manager-item"><div><strong>'+esc(category)+'</strong><small>'+linked+' linked product(s)</small></div><div class="category-manager-item-actions"><button type="button" class="secondary" data-ui-event="click" data-ui-action="startCategoryEdit" data-category="'+encoded+'">Edit</button><button type="button" class="danger" data-ui-event="click" data-ui-action="deleteCategory" data-category="'+encoded+'">Delete</button></div></div>';
}).join("");
list.innerHTML=rows||'<p class="muted">No categories found. Add your first category above.</p>';
}
function cancelCategoryEdit(){
editingCategoryName=null;
$("categoryManagerName").value="";
$("categoryManagerSave").textContent="Add Category";
$("categoryManagerCancel").style.display="none";
}
function startCategoryEdit(category){
 const linked=catalogProducts(activeLocation).filter(p=>productCategory(p)===category);
 if(linked.length)return appNotify('This category is linked to '+linked.length+' product(s). Change their categories in Product Edit. The category can be renamed once no products are linked to it.');
 editingCategoryName=category;
 $("categoryManagerName").value=category;
 $("categoryManagerSave").textContent="Save Changes";
 $("categoryManagerCancel").style.display="inline-block";
 $("categoryManagerName").focus();
}
async function getSqliteCategoryId(category){
 const token=window.shekhDesktopSession?.token;
 if(!token)throw new Error("Please sign in again.");
 const locationRows=await window.shekhDesktop.getLocations({token});
 const location=locationRows.find(row=>row.name===activeLocation);
 if(!location)throw new Error("The active location is not available in SQLite.");
 const rows=await window.shekhDesktop.listCatalogCategories({token,locationId:location.id});
 const found=rows.find(row=>row.name.toLowerCase()===String(category).toLowerCase());
 if(!found)throw new Error("This category is not yet saved in SQLite. Refresh the product catalog and try again.");
 return {locationId:location.id,categoryId:found.id};
}
$("categoryManagerForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const name=$("categoryManagerName").value.trim();
 if(!name)return appNotify("Enter a category name.");
 const button=$("categoryManagerSave");button.disabled=true;
 try{
  const token=window.shekhDesktopSession?.token;
  const locationRows=await window.shekhDesktop.getLocations({token});
  const location=locationRows.find(row=>row.name===activeLocation);
  if(!location)throw new Error("The active location is not available in SQLite.");
  if(editingCategoryName){
   const current=await getSqliteCategoryId(editingCategoryName);
   await window.shekhDesktop.renameCatalogCategory({token,category:{...current,name}});
   db.categoryLocations=db.categoryLocations||{};
   db.categoryLocations[editingCategoryName]=(db.categoryLocations[editingCategoryName]||[]).filter(locationName=>locationName!==activeLocation);
   if(!db.categoryLocations[editingCategoryName].length)delete db.categoryLocations[editingCategoryName];
   db.categoryLocations[name]=[...new Set([...(db.categoryLocations[name]||[]),activeLocation])];
   db.categories=[...new Set([...Object.keys(db.categoryLocations),...db.products.map(product=>product.category).filter(Boolean)])];save();
   appNotify("Category renamed successfully.");
  }else{
   await window.shekhDesktop.createCatalogCategory({token,category:{locationId:location.id,name}});
   db.categoryLocations=db.categoryLocations||{};
   db.categoryLocations[name]=[...new Set([...(db.categoryLocations[name]||[]),activeLocation])];
   db.categories=[...new Set([...(db.categories||[]),name])];save();
   appNotify("Category added successfully.");
  }
  await refreshSqliteCatalogCache();cancelCategoryEdit();render();
 }catch(error){appNotify(error.message||"Category could not be saved.");}
 finally{button.disabled=false;}
});
async function deleteCategoryByName(category){
 const assigned=catalogProducts(activeLocation).filter(p=>productCategory(p)===category);
 if(assigned.length){
  const inStock=assigned.filter(p=>productLocationQty(p,activeLocation)>0);
  const details=inStock.length?inStock.length+" product(s) still have stock.":"This category has "+assigned.length+" product(s) linked to it.";
  return appNotify("WARNING: CATEGORY CANNOT BE DELETED\n\n"+details+"\n\nChange these products to another category first. Product records, stock, and history will not be deleted.");
 }
 const warning="WARNING: You are about to delete '"+category+"' from '"+activeLocation+"'.\n\n• The category will be removed only from this location.\n• Categories at other locations will not be affected.\n• No product, stock, or transaction history will be deleted.\n\nAre you sure you want to continue?";
 if(!confirm(warning)||!confirm("FINAL CONFIRMATION\n\nDelete '"+category+"' from '"+activeLocation+"'?"))return;
 try{
  const token=window.shekhDesktopSession?.token,current=await getSqliteCategoryId(category);
  await window.shekhDesktop.deleteCatalogCategory({token,category:current});
  db.categoryLocations=db.categoryLocations||{};
  db.categoryLocations[category]=(db.categoryLocations[category]||[]).filter(locationName=>locationName!==activeLocation);
  if(!db.categoryLocations[category].length)delete db.categoryLocations[category];
  db.categories=[...new Set([...Object.keys(db.categoryLocations),...db.products.map(product=>product.category).filter(Boolean)])];save();
  if(editingCategoryName===category)cancelCategoryEdit();
  await refreshSqliteCatalogCache();render();
  appNotify("'"+category+"' category at '"+activeLocation+"' has been deleted. Product and stock data remain safe.");
 }catch(error){appNotify(error.message||"Category could not be deleted.");}
}
async function deleteUnusedCategory(){
 const currentCategories=catalogCategories(activeLocation);
 if(!currentCategories.length)return appNotify("No categories are available at this location.");
 const choice=prompt(activeLocation+": Select a category to delete from \n"+currentCategories.map((category,index)=>(index+1)+". "+category).join("\n")+"\nEnter the category number:");
 if(choice===null)return;
 const index=Number(choice);
 if(!Number.isInteger(index)||index<1||index>currentCategories.length)return appNotify("Enter a valid category number.");
 await deleteCategoryByName(currentCategories[index-1]);
}
function toggleProductCategory(category){
if(expandedProductCategories.has(category))expandedProductCategories.delete(category);else expandedProductCategories.add(category);
renderProducts();
}
function searchProducts(){
 const q=($("productSearch").value||"").trim();
 if(q&&$("productCategoryFilter"))$("productCategoryFilter").value="All Categories";
 renderProducts();
}
function openProductCategory(category){
 const filter=$("productCategoryFilter");
 if(filter)filter.value=category||"All Categories";
 renderProducts();
}
function backToProductCategories(){
 if($("productSearch"))$("productSearch").value="";
 if($("productCategoryFilter"))$("productCategoryFilter").value="All Categories";
 renderProducts();
}
async function viewProductHistory(productId){
 const dialog=$("productHistoryDialog"),body=$("productHistoryRows"),title=$("productHistoryTitle"),status=$("productHistoryStatus");
 if(!dialog||!body)return;
 const close=$("closeProductHistoryDialog");if(close&&!close.dataset.bound){close.dataset.bound="1";close.addEventListener("click",()=>dialog.close());}
 const p=product(productId);if(title)title.textContent=(p?pname(p):"Product")+" · Batch History";
 body.innerHTML='<tr><td colspan="9">Loading batch history…</td></tr>';if(status)status.textContent="";
 try{
  const token=window.shekhDesktopSession.token,locations=await window.shekhDesktop.getLocations({token}),selectedLocation=locations.find(location=>location.name===activeLocation||location.id===activeLocation);
  if(!selectedLocation)throw new Error("The selected shop or godown could not be identified. Refresh locations and try again.");
  const result=await window.shekhDesktop.getProductBatchHistory({token,productId,filters:{locationId:selectedLocation.id}});
  body.innerHTML=(result.batches||[]).map(b=>'<tr><td>'+esc(b.locationName)+'</td><td>'+esc(b.purchaseDate||b.receivedAt||"—")+'</td><td>'+esc(b.batchNumber||"—")+'</td><td>'+esc(b.supplierName||"Legacy / Unknown")+(b.replacementCompany&&b.replacementCompany!==b.supplierName?' · Replacement: '+esc(b.replacementCompany):'')+'</td><td>'+esc(b.purchaseNumber||b.sourceType||"—")+'</td><td>'+esc(b.originalQuantity)+'</td><td>'+esc(b.receivedQuantity)+'</td><td>'+esc(b.remainingQuantity)+'</td><td>'+(b.purchaseRateMinor==null?"—":formatMoney(b.purchaseRateMinor/100))+'</td></tr>').join("")||'<tr><td colspan="9">No batch history found.</td></tr>';
  if(status)status.textContent=(result.batches||[]).length+" batch record(s), including depleted batches. Purchase cost is visible only to the owner.";
  if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");
 }catch(error){body.innerHTML='<tr><td colspan="9">Could not load batch history.</td></tr>';if(status)status.textContent=error.message||"Product history could not be loaded.";if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");}
}
function renderProducts(){
 if(!$("productRows"))return;
 const loc=activeLocation,q=($("productSearch").value||"").trim().toLowerCase(),selectedCategory=$("productCategoryFilter")?.value||"All Categories";
 const allProducts=catalogProducts(loc);
 const categories=catalogCategories(loc);
 const browser=$("productCategoryBrowser"),results=$("productCategoryResults");
 const showBrowser=selectedCategory==="All Categories"&&!q;
 if(browser)browser.style.display=showBrowser?"block":"none";
 if(results)results.style.display=showBrowser?"none":"block";
 if(showBrowser){
   const grid=$("productCategoryGrid");
   if(grid){
     grid.innerHTML=categories.map(category=>{
       const group=allProducts.filter(p=>productCategory(p)===category);
       const units=group.reduce((sum,p)=>sum+productLocationQty(p,loc),0);
       const representative=group[0];
       const label=category.toLowerCase();
       const categoryIcon=label.includes("mobile")||label.includes("phone")?"phone":label.includes("battery")||label.includes("power bank")?"battery":label.includes("charger")||label.includes("cable")?"charger":label.includes("ear")||label.includes("speaker")?"earbuds":label.includes("cover")||label.includes("glass")?"case":label.includes("watch")?"watch":label.includes("repair")||label.includes("part")?"parts":representative?.icon||"box";
       const icon=iconMarkup(categoryIcon);
       return '<button type="button" class="product-category-card" data-category="'+esc(category)+'" data-ui-event="click" data-ui-action="openCategory"><span class="product-category-card-icon">'+icon+'</span><span class="product-category-card-info"><strong>'+esc(category)+'</strong><small>'+group.length+' product'+(group.length===1?'':'s')+'</small><em>'+units+' units / IMEIs</em></span><span class="product-category-card-arrow">›</span></button>';
     }).join("")||'<div class="inventory-empty-row">No categories available yet.</div>';
   }
   if($("productCategoryCount"))$("productCategoryCount").textContent=categories.length+" categories";
 }
 const products=allProducts.filter(p=>{
  const category=productCategory(p),base=(pname(p)+" "+category+" "+(p.brand||"")+" "+(p.model||"")+" "+(p.barcode||"")).toLowerCase();
  const imeiMatch=p.type==="mobile"&&db.devices.some(d=>d.productId===p.id&&d.location===loc&&String(d.imei||"").toLowerCase().includes(q));
  return (selectedCategory==="All Categories"||category===selectedCategory)&&(!q||base.includes(q)||imeiMatch);
 }).sort((a,b)=>productCategory(a).localeCompare(productCategory(b))||pname(a).localeCompare(pname(b)));
 const money=v=>v==null||v===""||!Number.isFinite(Number(v))?"—":formatMoney(Number(v));
 const rows=products.map(p=>{
  const qty=productLocationQty(p,loc),mobile=p.type==="mobile",min=Number(p.minStock||0);
  const status=qty===0?'<span class="inventory-status inventory-empty">Out of stock</span>':min>0&&qty<=min?'<span class="inventory-status inventory-low">Low stock</span>':'<span class="inventory-status inventory-good">In stock</span>';
  const stockLabel=mobile?qty+" IMEI"+(qty===1?"":"s"):qty+" units";
  const subtitle=[p.brand,p.model].filter(Boolean).join(" · ")||productCategory(p);
  const kind=mobile?"Mobile":p.type==="accessory"?"Accessory":"Other",kindIcon=mobile?"📱":p.type==="accessory"?"🎧":"📦";
  const extra='<small class="product-card-meta">'+kindIcon+" "+kind+" · "+esc(p.brand||"General")+'</small>';
  return '<article class="product-item-card"><div class="product-item-icon">'+iconMarkup(p.icon)+'</div><div class="product-item-info"><strong class="product-item-name">'+esc(pname(p))+'</strong>'+extra+'<small class="product-item-subtitle">'+esc(subtitle)+(p.barcode?' · '+esc(p.barcode):'')+'</small><div class="product-item-prices"><span>Purchase: <b>'+money(p.purchasePrice)+'</b></span><i></i><span>Selling: <b>'+money(p.salePrice)+'</b></span></div></div><div class="product-item-stock"><strong>'+stockLabel+'</strong>'+status+'</div><button type="button" class="secondary" title="View supplier and batch history" data-ui-event="click" data-ui-action="viewProductHistory" data-record-id="'+esc(p.id)+'">History</button><button type="button" class="product-item-edit" title="Edit product" data-ui-event="click" data-ui-action="editProduct" data-record-id="'+esc(p.id)+'">✎</button></article>';
 });
 $("productRows").innerHTML=rows.join("")||'<div class="inventory-empty-row">No products match this search in '+esc(loc)+'.</div>';
 const meta=$("productList").querySelector(".product-table-meta small");
 if(meta)meta.textContent=products.length+" product"+(products.length===1?"":"s")+" · "+loc+" · "+(isGodownView()?"Location stock overview":"This shop only");
 if($("productSelectedCategory"))$("productSelectedCategory").textContent=q&&selectedCategory==="All Categories"?"Search Results":selectedCategory;
 if($("productSelectedCount"))$("productSelectedCount").textContent=products.length+" products";
}
let sqliteReturnSaleItems=[];
async function loadSqliteSaleItems(){
 const saleId=$("sqliteReturnSale")?.value,select=$("sqliteReturnSaleItem"),status=$("sqliteCustomerReturnStatus");if(!select)return;select.disabled=true;select.innerHTML='<option value="">Loading invoice items…</option>';sqliteReturnSaleItems=[];if(!saleId){select.innerHTML='<option value="">Select an invoice first</option>';return;}
 try{const detail=await window.shekhDesktop.getSaleDetails({token:window.shekhDesktopSession.token,saleId});sqliteReturnSaleItems=detail.items||[];select.innerHTML='<option value="">Select sold item</option>'+sqliteReturnSaleItems.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.product_name)+' · '+(item.imei?('IMEI '+esc(item.imei)):Number(item.returnable_quantity??item.quantity)+' returnable unit(s)')+'</option>').join("");select.disabled=false;if(status)status.textContent="Invoice "+detail.sale.invoice_number+" loaded. Returnable quantities are shown for each item.";}
 catch(error){select.innerHTML='<option value="">Could not load invoice items</option>';if(status)status.textContent=error.message||"Invoice items could not be loaded.";}syncSqliteSaleReturnItem();
}
function syncSqliteSaleReturnItem(){
 const item=sqliteReturnSaleItems.find(x=>x.id===$("sqliteReturnSaleItem")?.value),wrap=$("sqliteCustomerReturnQtyWrap"),qty=$("sqliteCustomerReturnQty");if(!item){if(wrap)wrap.style.display="block";return;}
 if(item.device_id){if(wrap)wrap.style.display="none";}else{if(wrap)wrap.style.display="block";if(qty){qty.max=String(item.returnable_quantity??item.quantity);qty.value="1";}}
}
async function bindNormalizedCustomerReturn(){
 const form=$("sqliteCustomerReturnForm");if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 if(!form.dataset.bound){form.dataset.bound="1";$("sqliteReturnSale").addEventListener("change",loadSqliteSaleItems);$("sqliteReturnSaleItem").addEventListener("change",syncSqliteSaleReturnItem);
 form.addEventListener("submit",async e=>{e.preventDefault();const status=$("sqliteCustomerReturnStatus"),saleId=$("sqliteReturnSale").value,item=sqliteReturnSaleItems.find(x=>x.id===$("sqliteReturnSaleItem").value);if(!saleId||!item){if(status)status.textContent="Select the original invoice and sold item.";return;}const quantity=item.device_id?1:Number($("sqliteCustomerReturnQty").value);if(!Number.isInteger(quantity)||quantity<1||(!item.device_id&&quantity>Number(item.returnable_quantity??item.quantity))||(item.device_id&&Number(item.returnable_quantity??0)<1)){if(status)status.textContent="This item has no remaining returnable quantity or the quantity is invalid.";return;}const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;try{const result=await window.shekhDesktop.createReturn({token:window.shekhDesktopSession.token,return:{saleId,reason:$("sqliteCustomerReturnReason").value.trim(),items:[{saleItemId:item.id,quantity,condition:$("sqliteReturnCondition").value,...(item.device_id?{deviceId:item.device_id}:{})}],idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID()))}});delete form.dataset.requestKey;if(status)status.textContent="Customer return "+result.returnNumber+" saved against the original invoice. "+(result.damagedItemCount?"Damaged item recorded separately; it was not added to usable stock.":"Good item returned to usable stock.");form.reset();sqliteReturnSaleItems=[];$("sqliteReturnSaleItem").innerHTML='<option value="">Select an invoice first</option>';await loadSqliteSaleItems();await renderSqliteOperationalHistory();await renderSqliteInventoryOverview();}catch(error){if(status)status.textContent=error.message||"Customer return could not be saved.";}finally{if(button)button.disabled=false;}});
 }
 try{const rows=await window.shekhDesktop.getSalesHistory({token:window.shekhDesktopSession.token}),select=$("sqliteReturnSale"),previous=select.value;select.innerHTML='<option value="">Select original invoice</option>'+(rows||[]).map(s=>'<option value="'+esc(s.id)+'">'+esc(s.invoice_number)+' · '+esc(s.customer_name||"Walk-in")+' · '+esc(s.location_name)+'</option>').join("");if(previous&&(rows||[]).some(s=>s.id===previous))select.value=previous;if(select.value)await loadSqliteSaleItems();const status=$("sqliteCustomerReturnStatus");if(status&&!rows.length)status.textContent="No completed invoices found yet.";}
 catch(error){const status=$("sqliteCustomerReturnStatus");if(status)status.textContent=error.message||"Sales history could not be loaded.";}
}
async function syncSqliteDamageDevices(){
 const productId=$("sqliteDamageProduct")?.value,locationId=$("sqliteDamageLocation")?.value,products=await window.shekhDesktop.getProducts({token:window.shekhDesktopSession.token}),product=products.find(x=>x.id===productId),mobile=product?.product_type==="mobile";
 $("sqliteDamageImeiWrap").style.display=mobile?"block":"none";$("sqliteDamageQtyWrap").style.display=mobile?"none":"block";
 $("sqliteDamageImei").required=mobile;$("sqliteDamageQty").required=!mobile;
 if(mobile){const devices=await window.shekhDesktop.getAvailableDevices({token:window.shekhDesktopSession.token,filters:{locationId,productId}});$("sqliteDamageImei").innerHTML=devices.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.imei)+'</option>').join("")||'<option value="">No available IMEI</option>';}
}
async function bindNormalizedDamage(){
 const form=$("sqliteDamageForm");if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 if(!form.dataset.bound){form.dataset.bound="1";let submitting=false;$("sqliteDamageLocation").addEventListener("change",syncSqliteDamageDevices);$("sqliteDamageProduct").addEventListener("change",syncSqliteDamageDevices);
 form.addEventListener("input",()=>{if(!submitting)delete form.dataset.requestKey;});form.addEventListener("change",()=>{if(!submitting)delete form.dataset.requestKey;});
 form.addEventListener("submit",async e=>{e.preventDefault();if(submitting)return;submitting=true;const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;const status=$("sqliteDamageStatus");try{const token=window.shekhDesktopSession.token,products=await window.shekhDesktop.getProducts({token}),product=products.find(x=>x.id===$("sqliteDamageProduct").value),mobile=product?.product_type==="mobile",quantity=mobile?1:Number($("sqliteDamageQty").value),deviceId=mobile?$("sqliteDamageImei").value:undefined;if(!product||!Number.isInteger(quantity)||quantity<1||(mobile&&!deviceId)){if(status)status.textContent="Select a valid product, quantity or available IMEI.";return;}const damage={locationId:$("sqliteDamageLocation").value,productId:product.id,quantity,...(deviceId?{deviceId}:{}),reason:$("sqliteDamageReason").value.trim(),idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID()))};const result=await window.shekhDesktop.createDamage({token,damage});delete form.dataset.requestKey;if(status)status.textContent="Damage "+result.damageNumber+" saved. Recorded quantity: "+quantity+"; damage cost is tracked separately."+(result.replayed?" (previous request confirmed)":"");form.reset();await syncSqliteDamageDevices();await renderSqliteOperationalHistory();await renderSqliteInventoryOverview();}catch(error){if(status)status.textContent=error.message||"Damage record could not be saved.";}finally{submitting=false;if(button)button.disabled=false;}});
 }
 try{const token=window.shekhDesktopSession.token,[locations,products]=await Promise.all([window.shekhDesktop.getLocations({token}),window.shekhDesktop.getProducts({token})]);const loc=$("sqliteDamageLocation"),prod=$("sqliteDamageProduct"),oldLoc=loc.value,oldProd=prod.value;loc.innerHTML=locations.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");prod.innerHTML=products.filter(x=>x.product_type==="mobile"||x.product_type==="accessory"||x.product_type==="other").map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");if(locations.some(x=>x.id===oldLoc))loc.value=oldLoc;if(products.some(x=>x.id===oldProd))prod.value=oldProd;if(locations.length&&prod.options.length)await syncSqliteDamageDevices();else{const status=$("sqliteDamageStatus");if(status)status.textContent="Add a shop or godown and an active product before recording damage.";}}
 catch(error){const status=$("sqliteDamageStatus");if(status)status.textContent=error.message||"Damage setup could not be loaded.";}
}
async function syncSqliteReplacementFields(){
 const damage=(window.sqliteReplacementDamages||[]).find(x=>x.id===$("sqliteReplacementDamage")?.value);
 const product=(window.sqliteReplacementProducts||[]).find(x=>x.id===damage?.product_id);
 const mobile=product?.product_type==="mobile";
 $("sqliteReplacementMobileWrap").style.display=mobile?"block":"none";
 $("sqliteReplacementQtyWrap").style.display=mobile?"none":"block";
 $("sqliteReplacementImei").required=mobile;$("sqliteReplacementQty").required=!mobile;
}
async function bindNormalizedReplacement(){
 const form=$("sqliteReplacementForm");
 if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 if(!form.dataset.bound){
  form.dataset.bound="1";
  $("sqliteReplacementDamage").addEventListener("change",syncSqliteReplacementFields);
  form.addEventListener("submit",async e=>{
   e.preventDefault();
   const status=$("sqliteReplacementStatus"),damage=(window.sqliteReplacementDamages||[]).find(x=>x.id===$("sqliteReplacementDamage").value);
   const product=(window.sqliteReplacementProducts||[]).find(x=>x.id===damage?.product_id),mobile=product?.product_type==="mobile";
   const quantity=mobile?1:Number($("sqliteReplacementQty").value);
   const cost=Number($("sqliteReplacementCost").value),priceRaw=$("sqliteReplacementPrice").value.trim(),price=priceRaw===""?null:Number(priceRaw),imei=$("sqliteReplacementImei").value.trim();
   if(!damage||!product||!Number.isInteger(quantity)||quantity<1||!Number.isFinite(cost)||cost<0||(price!==null&&(!Number.isFinite(price)||price<0))||(mobile&&!/^[0-9]{15}$/.test(imei))){
    if(status)status.textContent="Select a pending damage record and enter valid replacement details. Mobile replacements need a new 15-digit IMEI.";return;
   }
   const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
   try{
    const result=await window.shekhDesktop.createReplacement({token:window.shekhDesktopSession.token,replacement:{
     damageRecordId:damage.id,locationId:damage.location_id,quantity,unitCostMinor:Math.round(cost*100),
     ...(price===null?{}:{unitSellingPriceMinor:Math.round(price*100)}),...(mobile?{imei}:{}),
     companyName:$("sqliteReplacementCompany").value.trim(),note:$("sqliteReplacementNote").value.trim(),
     idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID()))
    }});
    delete form.dataset.requestKey;
    if(status)status.textContent="Replacement "+result.replacementNumber+" received. "+quantity+" unit(s) added to "+damage.location_name+" stock.";
    form.reset();await loadSqliteReplacementOptions();await renderSqliteOperationalHistory();await renderSqliteInventoryOverview();
   }catch(error){if(status)status.textContent=error.message||"Replacement could not be received.";}
   finally{if(button)button.disabled=false;}
  });
 }
 await loadSqliteReplacementOptions();
}
async function loadSqliteReplacementOptions(){
 const status=$("sqliteReplacementStatus");if(!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 try{
  const token=window.shekhDesktopSession.token;
  const [history,products]=await Promise.all([window.shekhDesktop.getOperationalHistory({token,filters:{}}),window.shekhDesktop.getProducts({token})]);
  window.sqliteReplacementProducts=products||[];
  const received={};(history.replacements||[]).forEach(r=>{received[r.damage_record_id]=(received[r.damage_record_id]||0)+Number(r.quantity||0);});
  window.sqliteReplacementDamages=(history.damages||[]).filter(d=>Number(d.quantity)-Number(received[d.id]||0)>0);
  const select=$("sqliteReplacementDamage"),previous=select.value;
  select.innerHTML=window.sqliteReplacementDamages.map(d=>{
   const pending=Number(d.quantity)-Number(received[d.id]||0);
   return '<option value="'+esc(d.id)+'">'+esc(d.damage_number)+' · '+esc(d.product_name)+' · '+esc(d.imei||pending+" units")+' · Pending '+pending+' · '+esc(d.location_name)+'</option>';
  }).join("")||'<option value="">No pending damage record</option>';
  if(window.sqliteReplacementDamages.some(d=>d.id===previous))select.value=previous;
  await syncSqliteReplacementFields();
  if(status&&!window.sqliteReplacementDamages.length)status.textContent="No pending damage records are available for replacement.";
 }catch(error){if(status)status.textContent=error.message||"Pending damage records could not be loaded.";}
}

async function loadOwnerNotifications(){
 const status=$("ownerNotificationStatus"),rows=$("ownerNotificationRows"),badge=$("notificationCount");
 if(!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 try{
  const result=await window.shekhDesktop.getNotifications({token:window.shekhDesktopSession.token});
  const unread=Number(result.unreadCount||0);
  if(badge){badge.hidden=unread===0;badge.textContent=unread>99?"99+":String(unread);}
  if(rows){
   rows.innerHTML=(result.notifications||[]).map(n=>{
    const type=n.type==="low_stock"?"Low stock":"Transfer request";
    const location=n.location_name||"—";
    const state=n.is_active?"Active":(n.transfer_status==="approved"?"Approved":n.transfer_status==="rejected"?"Rejected":"Resolved");
    const read=n.is_read?"Read":"Unread";
    const action=n.is_read?"—":'<button type="button" class="secondary" data-owner-notification-id="'+esc(n.id)+'">Mark read</button>';
    return "<tr><td>"+type+"</td><td><strong>"+esc(n.title)+"</strong><br><small>"+esc(n.message)+"</small></td><td>"+esc(location)+"</td><td>"+date(n.created_at)+"</td><td>"+state+" · "+read+"</td><td>"+action+"</td></tr>";
   }).join("")||'<tr><td colspan="6">No notifications yet.</td></tr>';
   rows.querySelectorAll("button[data-owner-notification-id]").forEach(button=>button.addEventListener("click",()=>markOwnerNotificationRead(button.dataset.ownerNotificationId)));
  }
  if(status)status.textContent=unread+" unread notification(s). Low-stock alerts resolve when stock rises above the product limit; transfer requests resolve when the owner decides.";
 }catch(error){if(status)status.textContent=error.message||"Notifications could not be loaded.";}
}
function openOwnerNotifications(){show("notifications");loadOwnerNotifications();}
async function markOwnerNotificationRead(notificationId){
 try{await window.shekhDesktop.markNotificationRead({token:window.shekhDesktopSession.token,notificationId});await loadOwnerNotifications();}
 catch(error){const status=$("ownerNotificationStatus");if(status)status.textContent=error.message||"Notification could not be marked as read.";}
}
async function markAllOwnerNotificationsRead(){
 try{await window.shekhDesktop.markAllNotificationsRead({token:window.shekhDesktopSession.token});await loadOwnerNotifications();}
 catch(error){const status=$("ownerNotificationStatus");if(status)status.textContent=error.message||"Notifications could not be marked as read.";}
}
function bindOwnerNotifications(){loadOwnerNotifications();}
async function renderSqliteAdjustmentPreview(){
 const currentEl=$("sqliteAdjustCurrentQty"),deltaEl=$("sqliteAdjustDelta"),newEl=$("sqliteAdjustNewQty");
 if(!currentEl||!deltaEl||!newEl||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 const productSelect=$("sqliteAdjustProduct"),locationSelect=$("sqliteAdjustLocation"),productId=productSelect?.value,locationId=locationSelect?.value;
 if(!productId||!locationId){currentEl.textContent="—";newEl.textContent="—";return;}
 try{
  const rows=await window.shekhDesktop.getInventoryOverview({token:window.shekhDesktopSession.token});
  const productName=String(productSelect.selectedOptions[0]?.textContent||"").trim(),locationName=String(locationSelect.selectedOptions[0]?.textContent||"").trim();
  const row=rows.find(item=>(item.product_id===productId||item.productId===productId||item.product_name===productName||item.name===productName)&&(item.location_id===locationId||item.locationId===locationId||item.location_name===locationName||item.location===locationName));
  const current=Number(row?.quantity??row?.accessory_units??row?.stock??0),quantity=Math.max(1,Number($("sqliteAdjustQty")?.value)||1),decrease=$("sqliteAdjustDirection")?.value==="decrease",delta=decrease?-quantity:quantity,next=current+delta;
  currentEl.textContent=current.toLocaleString("en-IN");
  deltaEl.textContent=(delta>0?"+":"")+delta.toLocaleString("en-IN");
  newEl.textContent=next.toLocaleString("en-IN");
  newEl.style.color=next<0?"#c62828":"#30234a";
 }catch(error){currentEl.textContent="—";deltaEl.textContent="—";newEl.textContent="—";}
}
async function loadSqliteAdjustmentBatches(){
 const method=$("sqliteAdjustMethod")?.value,wrap=$("sqliteAdjustBatchWrap"),select=$("sqliteAdjustBatch");if(!select||!wrap)return;wrap.style.display=method==="manual"?"block":"none";if(method!=="manual")return;
 try{const rows=await window.shekhDesktop.getAvailableBatches({token:window.shekhDesktopSession.token,filters:{locationId:$("sqliteAdjustLocation").value,productId:$("sqliteAdjustProduct").value}});select.innerHTML=rows.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.batchNumber||"Batch")+' · '+Number(b.quantityRemaining)+' units</option>').join("")||'<option value="">No available batches</option>';}
 catch(error){select.innerHTML='<option value="">Could not load batches</option>';const status=$("sqliteStockAdjustmentStatus");if(status)status.textContent=error.message||"Batch list could not be loaded.";}
}
async function bindNormalizedStockAdjustment(){
 const form=$("sqliteStockAdjustmentForm");if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 if(!form.dataset.bound){
  form.dataset.bound="1";
  const refreshPreview=()=>void renderSqliteAdjustmentPreview();
  $("sqliteAdjustDirection").addEventListener("change",()=>{$("sqliteAdjustMethodWrap").style.display=$("sqliteAdjustDirection").value==="decrease"?"block":"none";loadSqliteAdjustmentBatches();refreshPreview();});
  $("sqliteAdjustQty").addEventListener("input",refreshPreview);
  $("sqliteAdjustLocation").addEventListener("change",()=>{loadSqliteAdjustmentBatches();refreshPreview();});$("sqliteAdjustProduct").addEventListener("change",()=>{loadSqliteAdjustmentBatches();refreshPreview();});$("sqliteAdjustMethod").addEventListener("change",loadSqliteAdjustmentBatches);
  form.addEventListener("submit",async e=>{e.preventDefault();const status=$("sqliteStockAdjustmentStatus"),quantity=Number($("sqliteAdjustQty").value),decrease=$("sqliteAdjustDirection").value==="decrease",method=$("sqliteAdjustMethod").value;if(!Number.isInteger(quantity)||quantity<1||!$("sqliteAdjustLocation").value||!$("sqliteAdjustProduct").value||(decrease&&method==="manual"&&!$("sqliteAdjustBatch").value)){if(status)status.textContent="Select valid location, product, quantity and batch if required.";return;}const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;try{const adjustment={locationId:$("sqliteAdjustLocation").value,reason:$("sqliteAdjustReason").value.trim(),note:$("sqliteAdjustNote").value.trim(),idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID())),items:[{productId:$("sqliteAdjustProduct").value,quantityDelta:decrease?-quantity:quantity,...(decrease&&method==="manual"?{batchId:$("sqliteAdjustBatch").value}:{})}]};const result=await window.shekhDesktop.createStockAdjustment({token:window.shekhDesktopSession.token,adjustment});delete form.dataset.requestKey;if(status)status.textContent="SQLite adjustment saved. Net quantity change: "+result.totalDelta+" unit(s).";form.reset();$("sqliteAdjustQty").value="1";$("sqliteAdjustMethodWrap").style.display="none";await loadSqliteAdjustmentBatches();await renderSqliteAdjustmentPreview();await renderSqliteOperationalHistory();await renderSqliteInventoryOverview();}catch(error){if(status)status.textContent=error.message||"Stock adjustment could not be saved.";}finally{if(button)button.disabled=false;}});
 }
 try{const token=window.shekhDesktopSession.token,[locations,products]=await Promise.all([window.shekhDesktop.getLocations({token}),window.shekhDesktop.getProducts({token})]);const loc=$("sqliteAdjustLocation"),prod=$("sqliteAdjustProduct"),oldLoc=loc.value,oldProd=prod.value;loc.innerHTML=locations.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");prod.innerHTML=products.filter(x=>x.product_type==="accessory"||x.product_type==="other").map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");if(locations.some(x=>x.id===oldLoc))loc.value=oldLoc;if(products.some(x=>x.id===oldProd))prod.value=oldProd;if(!locations.length||!prod.options.length){const status=$("sqliteStockAdjustmentStatus");if(status)status.textContent="Normalized locations and accessory products are required. Complete catalog staging first.";return;}await loadSqliteAdjustmentBatches();await renderSqliteAdjustmentPreview();}
 catch(error){const status=$("sqliteStockAdjustmentStatus");if(status)status.textContent=error.message||"Normalized adjustment setup could not be loaded.";}
}
async function loadSqliteStockOutBatches(){
 const productId=$("sqliteOutProduct")?.value,locationId=$("sqliteOutLocation")?.value,method=$("sqliteOutMethod")?.value,wrap=$("sqliteOutBatchWrap"),batchSelect=$("sqliteOutBatch"),imeiWrap=$("sqliteOutImeiWrap"),imeiSelect=$("sqliteOutImeis"),methodWrap=$("sqliteOutMethodWrap");
 if(!batchSelect||!wrap)return;
 const selected=$("sqliteOutProduct")?.selectedOptions?.[0],type=selected?.dataset?.type||"",isMobile=type==="mobile",available=$("sqliteOutAvailable");
 const locationName=$("sqliteOutLocation")?.selectedOptions?.[0]?.textContent||"Select location";
 if($("sqliteOutLocationName"))$("sqliteOutLocationName").textContent=locationName;
 if(available)available.textContent="Loading…";
 if(methodWrap)methodWrap.style.display=isMobile?"none":"block";
 wrap.style.display=!isMobile&&method==="manual"?"block":"none";
 if(imeiWrap)imeiWrap.style.display=isMobile?"block":"none";
 if(!productId||!locationId){if(available)available.textContent="—";return;}
 if(isMobile){
  batchSelect.innerHTML="";
  if(!imeiSelect)return;
  imeiSelect.innerHTML='<option>Loading IMEIs…</option>';
  try{const rows=await window.shekhDesktop.getAvailableDevices({token:window.shekhDesktopSession.token,filters:{productId,locationId}});imeiSelect.innerHTML=rows.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.imei)+' · '+esc(d.product_name)+'</option>').join("")||'<option value="">No available IMEIs at this location</option>';if(available)available.textContent=String(rows.length);}
  catch(error){imeiSelect.innerHTML='<option value="">Could not load IMEIs</option>';if(available)available.textContent="—";const status=$("sqliteStockOutStatus");if(status)status.textContent=error.message||"IMEI list could not be loaded.";}
  return;
 }
 try{
  const rows=await window.shekhDesktop.getAvailableBatches({token:window.shekhDesktopSession.token,filters:{productId,locationId}});
  if(available)available.textContent=String(rows.reduce((sum,b)=>sum+Number(b.quantityRemaining||0),0));
  if(method!=="manual")return;
  batchSelect.innerHTML=rows.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.batchNumber||"Batch")+' · '+Number(b.quantityRemaining)+' units</option>').join("")||'<option value="">No available batches</option>';
 }catch(error){if(available)available.textContent="—";if(method==="manual")batchSelect.innerHTML='<option value="">Could not load batches</option>';const status=$("sqliteStockOutStatus");if(status)status.textContent=error.message||"Batch list could not be loaded.";}
}
async function processNormalizedStockOutScan(){
 const field=$("sqliteOutScanCode"),status=$("sqliteOutScanStatus"),code=String(field?.value||"").trim();
 if(!code)return false;
 const token=window.shekhDesktopSession?.token,locationId=$("sqliteOutLocation")?.value;
 if(!token||!locationId)return false;
 const setStatus=message=>{if(status)status.textContent=message;};
 try{
  const deviceRows=/^\d{15}$/.test(code)?await window.shekhDesktop.getAvailableDevices({token,filters:{locationId}}):[];
  const device=deviceRows.find(row=>String(row.imei||"")===code);
  if(device){
   $("sqliteOutProduct").value=device.product_id;
   await loadSqliteStockOutBatches();
   $("sqliteOutImeis").value=device.id;
   $("sqliteOutQty").value="1";
   setStatus("Mobile selected by exact IMEI. Confirm the removal reason, then save Stock Out.");
   field.value="";
   return true;
  }
  const batch=await window.shekhDesktop.getBatchByBarcode({token,filters:{barcode:code,locationId}});
  if(batch&&batch.id&&batch.product_id){
   $("sqliteOutProduct").value=batch.product_id;
   $("sqliteOutMethod").value="manual";
   await loadSqliteStockOutBatches();
   $("sqliteOutBatch").value=batch.id;
   $("sqliteOutQty").value="1";
   setStatus("Exact batch selected by barcode. Confirm the removal reason, then save Stock Out.");
   field.value="";
   return true;
  }
  const products=await window.shekhDesktop.getProducts({token});
  const product=products.find(row=>String(row.barcode||"").trim().toLowerCase()===code.toLowerCase());
  if(product){
   $("sqliteOutProduct").value=product.id;
   $("sqliteOutMethod").value="fifo";
   await loadSqliteStockOutBatches();
   $("sqliteOutQty").value="1";
   setStatus(product.product_type==="mobile"?"Mobile product selected. Scan or select its exact IMEI before saving.":"Product selected. FIFO will remove the oldest available batch; confirm the reason, then save Stock Out.");
   field.value="";
   return true;
  }
  setStatus("No available stock matched this barcode or IMEI at the selected location. Check the location or enter the product manually.");
  return false;
 }catch(error){setStatus(error.message||"Barcode / IMEI could not be matched.");return false;}
}
async function bindNormalizedStockOut(){
 const form=$("sqliteStockOutForm");if(!form||!window.shekhDesktop||!window.shekhDesktopSession?.token)return;
 const setStockOutDate=()=>{const field=$("sqliteOutDate");if(!field)return;const now=new Date();field.value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");};
 if(!form.dataset.bound){
  form.dataset.bound="1";
  form.addEventListener("reset",()=>setTimeout(()=>{setStockOutDate();void loadSqliteStockOutBatches();},0));
  let scanTimer=null;
  $("sqliteOutScanCode")?.addEventListener("input",()=>{clearTimeout(scanTimer);scanTimer=setTimeout(()=>void processNormalizedStockOutScan(),220);});
  $("sqliteOutScanCode")?.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();clearTimeout(scanTimer);void processNormalizedStockOutScan();}});
  $("sqliteOutLocation").addEventListener("change",loadSqliteStockOutBatches);
  $("sqliteOutProduct").addEventListener("change",loadSqliteStockOutBatches);
  $("sqliteOutMethod").addEventListener("change",loadSqliteStockOutBatches);
  $("sqliteOutImeis").addEventListener("change",()=>{const selected=$("sqliteOutImeis").selectedOptions.length;$("sqliteOutQty").value=String(Math.max(1,selected));});
  form.addEventListener("submit",async e=>{
   e.preventDefault();const status=$("sqliteStockOutStatus"),qty=Number($("sqliteOutQty").value),method=$("sqliteOutMethod").value,productId=$("sqliteOutProduct").value,locationId=$("sqliteOutLocation").value,isMobile=$("sqliteOutProduct").selectedOptions[0]?.dataset?.type==="mobile",deviceIds=isMobile?[...$("sqliteOutImeis").selectedOptions].map(x=>x.value):[];
   if(!Number.isInteger(qty)||qty<1||!productId||!locationId||(isMobile?deviceIds.length!==qty:method==="manual"&&!$("sqliteOutBatch").value)){if(status)status.textContent=isMobile?"Select exactly one IMEI for each quantity unit.":"Select a location, product, valid quantity and batch if using manual removal.";return;}
   const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
   try{const stockOut={locationId,reason:$("sqliteOutReason").value.trim(),note:$("sqliteOutNote").value.trim(),removalMethod:method,idempotencyKey:(form.dataset.requestKey||(form.dataset.requestKey=crypto.randomUUID())),items:[{productId,quantity:qty,...(isMobile?{deviceIds}:method==="manual"?{batchId:$("sqliteOutBatch").value}:{})}]};const result=await window.shekhDesktop.createStockOut({token:window.shekhDesktopSession.token,stockOut});delete form.dataset.requestKey;if(status)status.textContent="SQLite stock out saved. "+result.totalUnits+" unit(s); recorded cost ₹"+(result.costMinor/100).toFixed(2)+".";form.reset();$("sqliteOutQty").value="1";await loadSqliteStockOutBatches();await renderSqliteOperationalHistory();await renderSqliteInventoryOverview();}
   catch(error){if(status)status.textContent=error.message||"Stock out could not be saved.";}
   finally{if(button)button.disabled=false;}
  });
 }
 try{const token=window.shekhDesktopSession.token,[locations,products]=await Promise.all([window.shekhDesktop.getLocations({token}),window.shekhDesktop.getProducts({token})]);const loc=$("sqliteOutLocation"),prod=$("sqliteOutProduct"),oldLoc=loc.value,oldProd=prod.value;loc.innerHTML=locations.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");prod.innerHTML=products.filter(x=>["mobile","accessory","other"].includes(x.product_type)).map(x=>'<option data-type="'+esc(x.product_type)+'" value="'+esc(x.id)+'">'+esc(x.name)+(x.product_type==="mobile"?" · IMEI":"")+'</option>').join("");if(locations.some(x=>x.id===oldLoc))loc.value=oldLoc;if(products.some(x=>x.id===oldProd))prod.value=oldProd;if(!locations.length||!prod.options.length){const status=$("sqliteStockOutStatus");if(status)status.textContent="Normalized active locations and stock products are required. Complete catalog staging first.";return;}await loadSqliteStockOutBatches();}
 catch(error){const status=$("sqliteStockOutStatus");if(status)status.textContent=error.message||"Normalized stock-out setup could not be loaded.";}
}
function renderOutHistory(){
if(!$("outHistoryRows"))return;
let q=($("outHistorySearch").value||"").toLowerCase();
$("outHistoryRows").innerHTML=db.stockOuts.slice().reverse().filter(t=>locationVisible(t.location)&&(pname(product(t.productId)||{})+" "+(t.imei||"")+" "+t.location+" "+t.staff+" "+(t.note||"")).toLowerCase().includes(q)).map(t=>`<tr><td>${date(t.at)}</td><td>${esc(pname(product(t.productId)||{}))}</td><td>${esc(t.imei||t.qty+" units")}</td><td>${esc(t.location)}</td><td>${esc(t.method==="scan"?"Barcode Scan":"Manual Entry")}</td><td>${esc(t.staff)}</td><td>${esc(t.note||"")}</td></tr>`).join("")||"<tr><td colspan='7'>No stock out records yet</td></tr>";
}
$("barcodeProduct").onchange=renderBarcodeOptions;$("barcodeLocation").onchange=renderBarcodeOptions;$("barcodeItem").onchange=updateBarcodePreview;$("barcodeCopies").oninput=updateBarcodePreview;$("barcodePrintTab").onclick=()=>setBarcodeMode("print");$("barcodeMissingTab").onclick=()=>setBarcodeMode("missing");$("barcodeGenerateMissing").onclick=generateMissingBarcode;$("barcodeUseBatchQty").onclick=setBarcodeCopiesToBatchQty;$("barcodeForm").onsubmit=e=>{e.preventDefault();printBarcodeLabel();};
$("stockProduct").onchange=syncStock;$("transferProduct").onchange=syncTransfer;$("fromLocation").onchange=syncTransfer;
$("saleProduct").onchange=syncSale;$("saleBatchSelect").onchange=applySaleBatchPrice;$("saleImei").onchange=applySaleBatchPrice;
function processSaleBarcodeScan(){
 const field=$("saleScanCode"),code=field.value.trim();if(!code)return false;
 const normalized=code.toLowerCase();
 const device=db.devices.find(d=>d.imei===code&&d.location===activeLocation);
 if(device){
  $("saleProduct").value=device.productId;syncSale();$("saleImei").value=device.id;setSalePriceFromBatch(device.batchId,device.sellingPrice??product(device.productId)?.salePrice);
 }else{
  const batch=db.batches.find(b=>b.barcode&&b.barcode.toLowerCase()===normalized&&b.location===activeLocation&&Number(b.qty)>0);
  if(batch){
   $("saleProduct").value=batch.productId;syncSale();
   if($("saleBatchSelect"))$("saleBatchSelect").value=batch.id;
   if($("saleQty"))$("saleQty").value=1;
   setSalePriceFromBatch(batch.id,product(batch.productId)?.salePrice);
  }else{
   const p=db.products.find(x=>x.type==="accessory"&&x.barcode&&x.barcode.toLowerCase()===normalized);
   if(!p){appNotify("Barcode or IMEI not found, or no stock is available at this location.");field.select();return false;}
   $("saleProduct").value=p.id;syncSale();$("saleQty").value=1;
  }
 }
 const before=saleCart.length;
 addSaleItem();
 const added=saleCart.length>before;
 if(added){field.value="";field.focus();return true;}
 field.select();return false;
}
let saleScanAutoTimer=null;
$("saleScanCode").addEventListener("input",()=>{
 const field=$("saleScanCode"),code=field.value.trim();if(!code)return;
 const normalized=code.toLowerCase();
 const device=db.devices.find(d=>d.imei===code&&d.location===activeLocation);
 if(device){$("saleProduct").value=device.productId;syncSale();$("saleImei").value=device.id;setSalePriceFromBatch(device.batchId,device.sellingPrice??product(device.productId)?.salePrice);}
 else{
  const batch=db.batches.find(b=>b.barcode&&b.barcode.toLowerCase()===normalized&&b.location===activeLocation&&Number(b.qty)>0);
  if(batch){$("saleProduct").value=batch.productId;syncSale();if($("saleBatchSelect"))$("saleBatchSelect").value=batch.id;if($("saleQty"))$("saleQty").value=1;setSalePriceFromBatch(batch.id,product(batch.productId)?.salePrice);}
  else{const p=db.products.find(x=>x.type==="accessory"&&x.barcode&&x.barcode.toLowerCase()===normalized);if(p){$("saleProduct").value=p.id;syncSale();$("saleQty").value=1;}}
 }
 // Most USB/Bluetooth scanners type the whole code rapidly. Auto-add after input settles,
 // so scanners without an Enter suffix work too. Enter suffix is handled immediately below.
 clearTimeout(saleScanAutoTimer);
 saleScanAutoTimer=setTimeout(()=>{if(field.value.trim())processSaleBarcodeScan();},450);
});
$("saleScanCode").addEventListener("keydown",e=>{
 if(e.key==="Enter"){e.preventDefault();clearTimeout(saleScanAutoTimer);processSaleBarcodeScan();}
});
$("saleLocation").onchange=syncSale;
$("returnType").onchange=syncReturnForms;$("customerReturnProduct").onchange=syncReturnForms;$("customerReturnLookup").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();lookupCustomerReturnIMEI();}});$("shopReturnProduct").onchange=syncReturnForms;$("shopReturnFrom").onchange=syncReturnForms;$("damageProduct").onchange=syncDamage;$("damageLocation").onchange=syncDamage;
$("saleQty").addEventListener("input",updateSalePreview);$("saleUnitPrice").addEventListener("input",updateSalePreview);
$("outMethod").onchange=syncOut;$("outProduct").onchange=syncOut;$("outLocation").onchange=syncOut;
$("outScanCode").addEventListener("input",()=>{
let code=$("outScanCode").value.trim(),p=db.products.find(x=>x.barcode&&x.barcode.toLowerCase()===code.toLowerCase());
const batch=db.batches.find(b=>b.barcode&&b.barcode.toLowerCase()===code.toLowerCase()&&b.location===$("outLocation").value&&Number(b.qty)>0);
$("outScanCode").dataset.kind=(p&&p.type==="accessory")||batch?"accessory":"";
$("outScanCode").dataset.batchId=batch?.id||"";
$("outScanAccessoryQty").style.display=((p&&p.type==="accessory")||batch)?"block":"none";
});
$("locationForm").onsubmit=async e=>{
e.preventDefault();let name=$("newLocationName").value.trim(),type=$("newLocationType").value;
if(!name)return appNotify("Enter a location name.");
if(locations.some(x=>x.toLowerCase()===name.toLowerCase()))return appNotify("This location already exists.");
let gstin=$("newLocationGstin").value.trim().toUpperCase();if(type==="shop"&&gstin&&!/^[0-9A-Z]{15}$/.test(gstin))return appNotify("GSTIN must contain exactly 15 letters/numbers");try{await ensureSqliteLocation(name,type,gstin);}catch(error){return appNotify("SQLite location save failed: "+error.message);}locations.push(name);db.locations=locations;db.locationTypes[name]=type;db.locationGstins=db.locationGstins||{};if(type==="shop"&&gstin)db.locationGstins[name]=gstin;save();e.target.reset();render();appNotify(name+" has been added successfully.");
};
$("adjustProduct").innerHTML=catalogProducts().map(p=>'<option value="'+esc(p.id)+'">'+esc(pname(p))+'</option>').join("");
$("adjustProduct").onchange=syncAdjustment;$("adjustLocation").onchange=syncAdjustmentBatches;$("adjustAccessoryAction").onchange=syncAdjustmentBatches;$("adjustBatchMethod").onchange=syncAdjustmentBatches;$("adjustBatchScan").onchange=()=>{const code=$("adjustBatchScan").value.trim(),b=db.batches.find(x=>x.productId===$("adjustProduct").value&&x.location===$("adjustLocation").value&&x.barcode===code&&Number(x.qty)>0);if(!b){appNotify("Batch barcode not found at this location");return;} $("adjustBatchSelect").value=b.id;$("adjustBatchMethod").value="manual";syncAdjustmentBatches();$("adjustBatchSelect").value=b.id;};
$("purchaseProduct").onchange=syncPurchase;
$("adjustmentForm").onsubmit=e=>{
e.preventDefault();let p=product($("adjustProduct").value),loc=$("adjustLocation").value,reason=$("adjustReason").value.trim(),staff=$("adjustStaff").value.trim();if(!p||!reason||!staff)return appNotify("Complete all required fields");
if(p.type==="mobile"){
let arr=$("adjustImeis").value.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);if(!arr.length)return appNotify("Enter IMEI(s)");if(arr.some(x=>!/^\d{15}$/.test(x)))return appNotify("Each IMEI must be 15 digits");
if($("adjustMobileAction").value==="add"){if(new Set(arr).size!==arr.length||arr.some(x=>db.devices.some(d=>d.imei===x)))return appNotify("Duplicate IMEI found");let before=productLocationQty(p,loc);arr.forEach(imei=>{const d={id:crypto.randomUUID(),productId:p.id,imei,location:loc};db.devices.push(d);ensureDeviceBatch(d);});let after=productLocationQty(p,loc);db.adjustments.push({id:crypto.randomUUID(),productId:p.id,location:loc,before,after,reason,staff,at:now(),items:arr,unitCostVerified:false});}
else{let found=arr.map(imei=>db.devices.find(d=>d.imei===imei&&d.productId===p.id&&d.location===loc));if(found.some(x=>!x))return appNotify("One or more IMEIs are not at this location");let before=productLocationQty(p,loc),costLayers=found.map(d=>{const b=ensureDeviceBatch(d);b.qty=Math.max(0,Number(b.qty||0)-1);return {batchId:b.id,qty:1,unitCost:b.unitCost,costVerified:b.costVerified};});db.devices=db.devices.filter(d=>!arr.includes(d.imei));let after=productLocationQty(p,loc);db.adjustments.push({id:crypto.randomUUID(),productId:p.id,location:loc,before,after,reason,staff,at:now(),items:arr,costLayers});}
}else{let qty=Number($("adjustQty").value),action=$("adjustAccessoryAction").value,stock=db.accessories.find(a=>a.productId===p.id&&a.location===loc),before=stock?stock.qty:0;if(!Number.isInteger(qty)||qty<1)return appNotify("Enter valid quantity");if(action==="remove"&&before<qty)return appNotify("Not enough stock to decrease");if(!stock&&action==="add"){stock={productId:p.id,location:loc,qty:0};db.accessories.push(stock);}if(action==="add"){stock.qty+=qty;const batch=addAccessoryBatch(p.id,loc,qty,null,"adjustment-add");db.adjustments.push({id:crypto.randomUUID(),productId:p.id,location:loc,before,after:stock.qty,reason,staff,at:now(),addedBatchId:batch.id,costVerified:false});}else{const method=$("adjustBatchMethod").value,chosenId=method==="fifo"?null:$("adjustBatchSelect").value,chosen=db.batches.find(b=>b.id===chosenId&&b.productId===p.id&&b.location===loc&&Number(b.qty)>0);if(method!=="fifo"&&!chosen)return appNotify("Select or scan an available batch");if(method!=="fifo"&&Number(chosen.qty)<qty)return appNotify("Selected batch has only "+Number(chosen.qty)+" units. Choose a batch with enough stock or use FIFO.");const costLayers=consumeAccessoryBatches(p.id,loc,qty,chosenId);if(method!=="fifo"&&(costLayers.length!==1||costLayers[0].batchId!==chosenId||costLayers[0].qty!==qty))return appNotify("Selected batch quantity is insufficient; no other batch was used.");stock.qty-=qty;db.adjustments.push({id:crypto.randomUUID(),productId:p.id,location:loc,before,after:stock.qty,reason,staff,at:now(),removalMethod:method,selectedBatchId:chosenId||null,costLayers});}}
save();e.target.reset();syncAdjustment();render();appNotify("Stock adjustment saved with history.");
};
function syncPurchase(){let p=product($("purchaseProduct").value),mobile=p&&p.type==="mobile";$("purchaseMobileFields").style.display=mobile?"block":"none";$("purchaseAccessoryFields").style.display=mobile?"none":"block";}
$("supplierLedgerSelect").onchange=()=>{renderSupplierLedger();if(!$("supplierBatchesView")?.hidden)void renderSqliteSupplierBatches();};
$("supplierPaymentForm").onsubmit=e=>{e.preventDefault();const s=db.suppliers.find(x=>x.id===$("supplierPaymentSupplier").value),amount=Number($("supplierPaymentAmount").value),dateValue=$("supplierPaymentDate").value,staff=$("supplierPaymentStaff").value.trim();if(!s||!Number.isFinite(amount)||amount<=0||!dateValue||!staff)return appNotify("Supplier, valid amount, date and staff name are required");db.supplierPayments.push({id:crypto.randomUUID(),supplierId:s.id,supplier:s.name,amount,mode:$("supplierPaymentMode").value,reference:$("supplierPaymentReference").value.trim(),note:$("supplierPaymentNote").value.trim(),staff,at:new Date(dateValue+"T12:00:00").toISOString()});save();e.target.reset();$("supplierPaymentDate").value=new Date().toISOString().slice(0,10);renderSuppliers();appNotify("Supplier payment recorded");};
$("supplierForm").onsubmit=async e=>{
 e.preventDefault();
 const name=$("supplierName").value.trim(),phone=$("supplierPhone").value.trim(),gstin=$("supplierGstin").value.trim().toUpperCase(),address=$("supplierAddress").value.trim(),note=$("supplierNote").value.trim();
 if(!name)return appNotify("Supplier name required");
 if(document.body.classList.contains("ss-desktop-mode")&&window.shekhDesktopSession?.role==="owner"){
  try{
   await window.shekhDesktop.createSupplier({token:window.shekhDesktopSession.token,supplier:{name,phone,gstin,address,note}});
   e.target.reset();sqliteSuppliersLoaded=false;await refreshSqliteSuppliers();renderSuppliers();appNotify("Supplier saved in SQLite.");
  }catch(error){appNotify(error.message||"Supplier could not be saved.");}
  return;
 }
 if(gstin&&!/^[0-9A-Z]{15}$/.test(gstin))return appNotify("GSTIN must be 15 alphanumeric characters");
 if(db.suppliers.some(s=>s.name.toLowerCase()===name.toLowerCase()))return appNotify("Supplier already exists");
 db.suppliers.push({id:crypto.randomUUID(),name,phone,gstin,address,note,createdAt:now()});save();e.target.reset();renderSuppliers();appNotify("Supplier saved");
};
$("purchaseReturnSupplier").onchange=syncPurchaseReturn;$("purchaseReturnLocation").onchange=syncPurchaseReturn;$("purchaseReturnProduct").onchange=syncPurchaseReturn;$("purchaseReturnBatch").onchange=syncPurchaseReturn;
$("purchaseReturnForm").onsubmit=e=>{e.preventDefault();const supplier=db.suppliers.find(s=>s.id===$("purchaseReturnSupplier").value),p=product($("purchaseReturnProduct").value),loc=$("purchaseReturnLocation").value,batch=db.batches.find(b=>b.id===$("purchaseReturnBatch").value),staff=$("purchaseReturnStaff").value.trim(),reason=$("purchaseReturnReason").value.trim();if(!supplier||!p||!batch||!staff||!reason)return appNotify("Complete all required fields");if(batch.location!==loc||batch.productId!==p.id||Number(batch.qty)<=0)return appNotify("Selected batch is no longer available");const purchase=db.purchases.find(x=>x.id===batch.purchaseId&&x.supplierId===supplier.id);if(!purchase)return appNotify("Selected batch does not belong to this supplier");let record={id:crypto.randomUUID(),purchaseId:purchase.id,batchId:batch.id,supplier:supplier.name,supplierId:supplier.id,productId:p.id,location:loc,unitCost:batch.unitCost??null,costVerified:!!batch.costVerified,reason,reference:$("purchaseReturnReference").value.trim(),staff,at:now()};if(p.type==="mobile"){const imei=$("purchaseReturnImei").value,d=db.devices.find(x=>x.imei===imei&&x.productId===p.id&&x.location===loc&&x.batchId===batch.id);if(!d)return appNotify("IMEI not available in selected purchase batch");db.devices=db.devices.filter(x=>x.id!==d.id);batch.qty=Math.max(0,Number(batch.qty)-1);record.imei=imei;record.qty=1;}else{const qty=Number($("purchaseReturnQty").value),stock=db.accessories.find(x=>x.productId===p.id&&x.location===loc);if(!Number.isInteger(qty)||qty<1||qty>Number(batch.qty)||!stock||stock.qty<qty)return appNotify("Return quantity exceeds available batch or stock");batch.qty-=qty;stock.qty-=qty;record.qty=qty;}db.purchaseReturns.push(record);save();e.target.reset();render();syncPurchaseReturn();appNotify("Purchase return saved. Stock and selected purchase batch have been reduced.");};
$("purchaseForm").onsubmit=e=>{
e.preventDefault();let p=product($("purchaseProduct").value),loc=$("purchaseLocation").value,supplier=$("purchaseSupplier").value.trim(),staff=$("purchaseStaff").value.trim(),unitPrice=Number($("purchaseUnitPrice").value),reference=$("purchaseInvoice").value.trim();if(!p||!supplier||!staff)return appNotify("Complete all required fields");if(!Number.isFinite(unitPrice)||unitPrice<0)return appNotify("Enter a valid purchase price");let supplierMaster=db.suppliers.find(s=>s.name.toLowerCase()===supplier.toLowerCase());if(!supplierMaster){supplierMaster={id:crypto.randomUUID(),name:supplier,phone:"",gstin:"",address:"",note:"",createdAt:now()};db.suppliers.push(supplierMaster);}let record={id:crypto.randomUUID(),productId:p.id,location:loc,supplier,supplierId:supplierMaster.id,staff,unitPrice,reference,at:now()};
if(p.type==="mobile"){
let arr=$("purchaseImeis").value.split(/[\\n,]+/).map(x=>x.trim()).filter(Boolean);
if(!arr.length)return appNotify("Enter received IMEI(s)");
if(arr.some(x=>!/^[0-9]{15}$/.test(x)))return appNotify("Every IMEI must be 15 digits");
if(new Set(arr).size!==arr.length||arr.some(x=>db.devices.some(d=>d.imei===x)))return appNotify("Duplicate IMEI found");
const batchId=crypto.randomUUID();
arr.forEach(imei=>db.devices.push({id:crypto.randomUUID(),productId:p.id,imei,location:loc,batchId,unitCost:unitPrice,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,costVerified:true}));
db.batches.push({id:batchId,productId:p.id,location:loc,qty:arr.length,unitCost:unitPrice,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,source:"purchase",costVerified:true,barcode:"",createdAt:new Date().toISOString(),purchaseId:record.id});
record.batchId=batchId;record.imeis=arr;record.qty=arr.length;
}else{
let qty=Number($("purchaseQty").value);if(!Number.isInteger(qty)||qty<1)return appNotify("Enter valid quantity");
const batchId=crypto.randomUUID(),batchBarcode="SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase();
let stock=db.accessories.find(a=>a.productId===p.id&&a.location===loc);
if(stock){stock.qty+=qty;stock.batchIds=stock.batchIds||[];stock.batchIds.push(batchId);}else db.accessories.push({productId:p.id,location:loc,qty,batchIds:[batchId]});
db.batches.push({id:batchId,productId:p.id,location:loc,qty,unitCost:unitPrice,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,source:"purchase",costVerified:true,barcode:batchBarcode,createdAt:new Date().toISOString(),purchaseId:record.id});
record.batchId=batchId;record.barcode=batchBarcode;record.qty=qty;
}
p.purchasePrice=unitPrice;db.purchases.push(record);save();e.target.reset();render();appNotify("Purchase recorded. New stock has been added as a separate cost batch.");
};
["pName","pBrand","pModel","pCustomIcon"].forEach(id=>$(id).addEventListener("input",syncAddProductPreview));syncAddProductPreview();
$("productForm").onsubmit=async e=>{
e.preventDefault();
let type=$("pType").value,name=$("pName").value.trim(),category=$("pCategory").value.trim(),barcode=$("pBarcode").value.trim(),createdAtLocation=$("pLocation").value||activeLocation;if(!category)return appNotify("Select or enter a category.");if(!barcode)barcode="SHK"+Date.now().toString().slice(-10);
if(db.products.some(p=>barcode&&String(p.barcode||"").toLowerCase()===barcode.toLowerCase()))return appNotify("Barcode already exists");
let salePrice=Number($("pSalePrice").value);
if(!Number.isFinite(salePrice)||salePrice<0)return appNotify("Enter a valid sale price");
let gstRaw=$("pGstRate").value.trim(),gstRate=gstRaw===""?null:Number(gstRaw);if(gstRate!==null&&(!Number.isFinite(gstRate)||gstRate<0||gstRate>100))return appNotify("GST rate must be between 0 and 100");let saleTaxType=$("pSaleTaxType").value,hsn=$("pHsn").value.trim();
let purchaseRaw=$("pPurchasePrice").value.trim(),purchasePrice=purchaseRaw===""?null:Number(purchaseRaw);
if(purchasePrice!==null&&(!Number.isFinite(purchasePrice)||purchasePrice<0))return appNotify("Enter a valid purchase price");
let minStock=Number($("pMinStock").value||0);if(!Number.isInteger(minStock)||minStock<0)return appNotify("Minimum stock must be zero or a positive whole number");
let selectedIcon=$("pIcon").value,customIcon=$("pCustomIcon").value.trim();if(selectedIcon==="custom"&&!customIcon)return appNotify("Enter a custom emoji icon.");let p={id:Date.now().toString(),type,name,brand:$("pBrand").value.trim(),model:$("pModel").value.trim(),category,barcode,icon:selectedIcon==="custom"?customIcon:selectedIcon,salePrice,purchasePrice,gstRate,saleTaxType,hsn,minStock,createdLocation:createdAtLocation,catalogLocations:[createdAtLocation]};
let imeis=$("pImeis").value.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
if(type==="mobile"){
if(imeis.some(x=>!/^\d{15}$/.test(x)))return appNotify("Every IMEI must be 15 digits");
if(new Set(imeis).size!==imeis.length||imeis.some(x=>db.devices.some(d=>d.imei===x)))return appNotify("Duplicate IMEI found");
}else{let qty=Number($("pQty").value);if(!Number.isInteger(qty)||qty<0)return appNotify("Enter valid quantity")}
try{const opening=type==="mobile"?{quantity:imeis.length,imeis}:{quantity:Number($("pQty").value)||0,imeis:[]};await createSqliteProductRecord(p,createdAtLocation,opening);}catch(error){return appNotify("SQLite product save failed: "+error.message);}db.products.push(p);if(!db.categories.includes(category))db.categories.push(category);db.categoryLocations[category]=db.categoryLocations[category]||[];if(!db.categoryLocations[category].includes(createdAtLocation))db.categoryLocations[category].push(createdAtLocation);
if(type==="mobile")imeis.forEach(imei=>{const batchId=crypto.randomUUID(),unitCost=purchasePrice!==null&&purchasePrice>0?purchasePrice:null,costVerified=unitCost!==null;db.batches.push({id:batchId,productId:p.id,location:createdAtLocation,qty:1,unitCost,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,source:"opening-stock",costVerified,barcode:imei,createdAt:now()});db.devices.push({id:crypto.randomUUID(),productId:p.id,imei,location:createdAtLocation,batchId,unitCost,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,costVerified});});
else{let qty=Number($("pQty").value);if(qty){db.accessories.push({productId:p.id,location:createdAtLocation,qty});addAccessoryBatch(p.id,createdAtLocation,qty,purchasePrice,"opening-stock");}}
save();e.target.reset();toggleType();toggleCustomIcon();render();appNotify("Product saved");
};
$("returnForm").onsubmit=e=>{
e.preventDefault();
let type=$("returnType").value;
if(type==="customer"){
let p=product($("customerReturnProduct").value),loc=$("customerReturnLocation").value,condition=$("customerReturnCondition").value;
if(!p)return appNotify("Select a product");
let record={id:crypto.randomUUID(),type:"customer",productId:p.id,location:loc,customer:$("returnCustomer").value.trim(),note:$("customerReturnNote").value.trim(),condition,at:now()};
if(p.type==="mobile"){
let imei=$("customerReturnImei").value.trim();
if(!/^\d{15}$/.test(imei))return appNotify("Enter a valid 15-digit IMEI");
const soldReturn=findSoldMobileByIMEI(imei);if(!soldReturn)return appNotify("This IMEI was not found in Sales History. Use Find IMEI first.");
if(db.returns.some(r=>r.type==="customer"&&r.imei===imei))return appNotify("This IMEI has already been returned");
if(db.devices.some(d=>d.imei===imei))return appNotify("This IMEI is already in usable stock");
record.imei=imei;record.qty=1;
if(condition==="good"){const sold=findSoldMobileByIMEI(imei),soldLayers=sold?.item?.costLayers||[];const layer=soldLayers[0]||{unitCost:sold?.item?.costOfGoodsSold??null,costVerified:!!sold?.item?.costVerified};const batchId=crypto.randomUUID(),cost=layer.unitCost==null?null:Number(layer.unitCost),verified=!!layer.costVerified&&Number.isFinite(cost)&&cost>0;db.batches.push({id:batchId,productId:p.id,location:loc,qty:1,unitCost:verified?cost:null,sellingPrice:Number(sold?.item?.unitPrice||p.salePrice)>0?Number(sold?.item?.unitPrice||p.salePrice):null,source:"customer-return",costVerified:verified,barcode:imei,createdAt:new Date().toISOString(),returnedFromBatchId:layer.batchId||null});db.devices.push({id:crypto.randomUUID(),productId:p.id,imei,location:loc,batchId,unitCost:verified?cost:null,sellingPrice:Number(sold?.item?.unitPrice||p.salePrice)>0?Number(sold?.item?.unitPrice||p.salePrice):null,costVerified:verified});record.costLayers=[{batchId,qty:1,unitCost:verified?cost:null,costVerified:verified}];}
else{const soldLayers=soldReturn.item?.costLayers||[];const fallback=soldReturn.item?.costOfGoodsSold;const damageLayers=soldLayers.length?soldLayers:[{batchId:null,qty:1,unitCost:fallback??null,costVerified:!!soldReturn.item?.costVerified}];addDamageRecord({productId:p.id,location:loc,qty:1,imeis:[imei],company:"",reason:"Customer returned damaged item",source:"customer-return",costLayers:damageLayers});}
}else{
const selected=$("customerReturnSaleItem").value,match=accessorySaleReturnOptions(p.id).find(x=>x.key===selected);if(!match)return appNotify("Select an original sale invoice item. Only sold and not-yet-returned quantity can be returned.");
let qty=Number($("customerReturnQty").value);if(!Number.isInteger(qty)||qty<1||qty>match.remaining)return appNotify("Return quantity must be between 1 and "+match.remaining);
const originalLayers=match.item.costLayers||[],alreadyReturned=db.returns.filter(r=>r.type==="customer"&&r.saleId===match.sale.id&&r.saleItemIndex===match.index).reduce((n,r)=>n+Number(r.qty||0),0);let skip=alreadyReturned,remaining=qty,returnLayers=[];
for(const layer of originalLayers){const layerQty=Number(layer.qty||0);if(skip>=layerQty){skip-=layerQty;continue;}const take=Math.min(remaining,layerQty-skip);if(take>0)returnLayers.push({...layer,qty:take});remaining-=take;skip=0;if(remaining<=0)break;}
if(remaining>0)returnLayers.push({batchId:null,qty:remaining,unitCost:null,costVerified:false});
record.qty=qty;record.saleId=match.sale.id;record.saleItemIndex=match.index;record.invoiceNo=match.sale.invoiceNo;record.originalCostLayers=returnLayers;
if(condition==="good"){let a=db.accessories.find(x=>x.productId===p.id&&x.location===loc);if(a)a.qty+=qty;else db.accessories.push({productId:p.id,location:loc,qty});const batchAllocations=restoreReturnedCostLayers(p.id,loc,qty,returnLayers,"customer-return");record.batchAllocations=batchAllocations;record.costVerified=batchAllocations.every(x=>x.costVerified);}
else{addDamageRecord({productId:p.id,location:loc,qty,company:"",reason:"Customer returned damaged item",source:"customer-return",costLayers:returnLayers});record.costLayers=returnLayers;record.costVerified=returnLayers.length>0&&returnLayers.every(x=>x.costVerified&&Number(x.unitCost)>0);}
}
p.catalogLocations=p.catalogLocations||[];if(!p.catalogLocations.includes(loc))p.catalogLocations.push(loc);db.categoryLocations=db.categoryLocations||{};db.categoryLocations[p.category]=db.categoryLocations[p.category]||[];if(!db.categoryLocations[p.category].includes(loc))db.categoryLocations[p.category].push(loc);db.returns.push(record);
}else{
let p=product($("shopReturnProduct").value),from=$("shopReturnFrom").value,to="Main Godown",staff=$("shopReturnStaff").value.trim();
if(!p)return appNotify("Select a product");
if(from===to)return appNotify("Select a shop");
let record={id:crypto.randomUUID(),type:"shop",productId:p.id,location:to,from,at:now(),note:$("shopReturnNote").value.trim(),staff};
if(p.type==="mobile"){
let d=db.devices.find(x=>x.id===$("shopReturnImei").value&&x.productId===p.id&&x.location===from);if(!d)return appNotify("IMEI not available at selected shop");
d.location=to;const batch=ensureDeviceBatch(d);batch.location=to;record.imei=d.imei;record.qty=1;record.batchId=batch.id;
}else{
let qty=Number($("shopReturnQty").value),src=db.accessories.find(x=>x.productId===p.id&&x.location===from);
if(!Number.isInteger(qty)||qty<1||!src||src.qty<qty)return appNotify("Not enough stock at selected shop");
const batchAllocations=moveAccessoryBatches(p.id,from,to,qty);src.qty-=qty;let dst=db.accessories.find(x=>x.productId===p.id&&x.location===to);if(dst){dst.qty+=qty;dst.batchIds=dst.batchIds||[];batchAllocations.forEach(x=>dst.batchIds.push(x.batchId));}else db.accessories.push({productId:p.id,location:to,qty,batchIds:batchAllocations.map(x=>x.batchId)});record.qty=qty;record.batchAllocations=batchAllocations;
}
db.returns.push(record);
}
save();e.target.reset();syncReturnForms();render();appNotify("Return saved successfully.");
};
$("damageForm").onsubmit=e=>{
e.preventDefault();
let p=product($("damageProduct").value),loc=$("damageLocation").value,company=$("damageCompany").value.trim(),reason=$("damageReason").value.trim();
if(!p)return appNotify("Select a product");
if(!reason)return appNotify("Enter damage reason");
if(p.type==="mobile"){
let ids=Array.from($("damageImei").selectedOptions).map(o=>o.value);
if(!ids.length)return appNotify("Select at least one damaged IMEI");
let devices=ids.map(id=>db.devices.find(d=>d.id===id&&d.productId===p.id&&d.location===loc));
if(devices.some(d=>!d))return appNotify("One or more IMEIs are no longer available");
let imeis=devices.map(d=>d.imei),costLayers=devices.map(d=>{const b=ensureDeviceBatch(d);b.qty=Math.max(0,Number(b.qty||0)-1);return {batchId:b.id,qty:1,unitCost:b.unitCost,costVerified:b.costVerified};});
db.devices=db.devices.filter(d=>!ids.includes(d.id));
addDamageRecord({productId:p.id,location:loc,qty:ids.length,imeis,company,reason,costLayers});
}else{
let qty=Number($("damageQty").value),stock=db.accessories.find(a=>a.productId===p.id&&a.location===loc);
if(!Number.isInteger(qty)||qty<1||!stock||stock.qty<qty)return appNotify("Not enough stock at selected location");
const costLayers=consumeAccessoryBatches(p.id,loc,qty);stock.qty-=qty;
addDamageRecord({productId:p.id,location:loc,qty,company,reason,costLayers});
}
save();e.target.reset();syncDamage();render();appNotify("Damage recorded. Items removed from usable stock.");
};
$("stockForm").onsubmit=e=>{
e.preventDefault();let p=product($("stockProduct").value),loc=$("stockLocation").value;if(!p)return appNotify("Add a product first");
const unitCost=Number($("stockUnitCost").value);if(!Number.isFinite(unitCost)||unitCost<=0)return appNotify("Enter the actual purchase cost per unit");
if(p.type==="mobile"){
let arr=$("stockImeis").value.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
if(!arr.length)return appNotify("Enter IMEI");
if(arr.some(x=>!/^\d{15}$/.test(x)))return appNotify("IMEI must be 15 digits");
if(new Set(arr).size!==arr.length||arr.some(x=>db.devices.some(d=>d.imei===x)))return appNotify("Duplicate IMEI found");
arr.forEach(imei=>{const d={id:crypto.randomUUID(),productId:p.id,imei,location:loc,unitCost,costVerified:true};db.devices.push(d);ensureDeviceBatch(d);});
}else{
let qty=Number($("stockQty").value);if(!Number.isInteger(qty)||qty<1)return appNotify("Enter valid quantity");
let a=db.accessories.find(x=>x.productId===p.id&&x.location===loc);if(a)a.qty+=qty;else db.accessories.push({productId:p.id,location:loc,qty});
addAccessoryBatch(p.id,loc,qty,unitCost,"stock-in");
}
save();e.target.reset();syncStock();render();appNotify("Stock added with verified purchase cost");
};
$("stockOutForm").onsubmit=e=>{
e.preventDefault();
let method=$("outMethod").value,loc=$("outLocation").value,staff=$("outStaff").value.trim(),note=$("outNote").value.trim();
if(!staff)return appNotify("Enter staff name");
let p,device=null,imei="",qty=1;
if(method==="scan"){
let code=$("outScanCode").value.trim();if(!code)return appNotify("Scan barcode or enter IMEI");
if(/^\d{15}$/.test(code)){
device=db.devices.find(d=>d.imei===code&&d.location===loc);if(!device)return appNotify("This IMEI is not available at the selected location");
p=product(device.productId);imei=device.imei;
}else{
const scannedBatch=db.batches.find(b=>b.barcode&&b.barcode.toLowerCase()===code.toLowerCase()&&b.location===loc&&Number(b.qty)>0);
p=scannedBatch?product(scannedBatch.productId):db.products.find(x=>x.type==="accessory"&&x.barcode&&x.barcode.toLowerCase()===code.toLowerCase());
if(!p)return appNotify("Barcode not found. Check product/batch barcode or use Manual Entry");
$("outScanCode").dataset.batchId=scannedBatch?.id||"";
qty=Number($("outScanQty").value);
}
}else{
p=product($("outProduct").value);if(!p)return appNotify("Select a product");
if(p.type==="mobile"){
device=db.devices.find(d=>d.id===$("outImei").value&&d.location===loc&&d.productId===p.id);
if(!device)return appNotify("No available IMEI at this location");
imei=device.imei;
}else qty=Number($("outQty").value);
}
if(!p)return appNotify("Product not found");
let t={id:crypto.randomUUID(),productId:p.id,location:loc,staff,note,at:now(),method,qty};
if(p.type==="mobile"){
if(!device)return appNotify("IMEI not available");
const batch=ensureDeviceBatch(device);t.imei=imei;t.qty=1;t.costLayers=[{batchId:batch.id,qty:1,unitCost:batch.unitCost,costVerified:batch.costVerified}];batch.qty=Math.max(0,Number(batch.qty||0)-1);
db.devices=db.devices.filter(d=>d.id!==device.id);
}else{
let stock=db.accessories.find(a=>a.productId===p.id&&a.location===loc);
if(!Number.isInteger(qty)||qty<1)return appNotify("Enter a valid quantity");
if(!stock||stock.qty<qty)return appNotify("Not enough stock at selected location");
t.costLayers=consumeAccessoryBatches(p.id,loc,qty,$("outScanCode").dataset.batchId||null);stock.qty-=qty;
}
db.stockOuts.push(t);save();e.target.reset();$("outMethod").value="scan";$("outScanCode").dataset.kind="";$("outScanAccessoryQty").style.display="none";syncOut();render();appNotify("Stock out completed successfully");
};
$("transferForm").onsubmit=e=>{
e.preventDefault();let p=product($("transferProduct").value),from=$("fromLocation").value,to=$("toLocation").value,staff=$("transferStaff").value.trim();
if(!p||!staff)return appNotify("Complete all required fields");if(from===to)return appNotify("Select different locations");
let t={id:crypto.randomUUID(),productId:p.id,from,to,staff,note:$("transferNote").value,at:now()};
if(p.type==="mobile"){
let d=db.devices.find(x=>x.id===$("transferImei").value&&x.location===from);if(!d)return appNotify("No IMEI available at source location");d.location=to;if(d.batchId){const b=db.batches.find(x=>x.id===d.batchId);if(b)b.location=to;}t.imei=d.imei;t.qty=1;t.batchId=d.batchId||null;
}else{
let qty=Number($("transferQty").value),src=db.accessories.find(x=>x.productId===p.id&&x.location===from);
if(!Number.isInteger(qty)||qty<1||!src||src.qty<qty)return appNotify("Not enough stock at source");
let remaining=qty,allocations=[];
const layers=db.batches.filter(b=>b.productId===p.id&&b.location===from&&Number(b.qty)>0).sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||"")));
for(const b of layers){if(remaining<=0)break;const take=Math.min(remaining,Number(b.qty));b.qty-=take;const moved={...b,id:crypto.randomUUID(),location:to,qty:take,barcode:"SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase(),source:"transfer",transferredFromBatchId:b.id,createdAt:new Date().toISOString()};db.batches.push(moved);allocations.push({sourceBatchId:b.id,batchId:moved.id,qty:take,unitCost:b.unitCost,costVerified:b.costVerified});remaining-=take;}
if(remaining>0){const movedId=crypto.randomUUID();db.batches.push({id:movedId,productId:p.id,location:to,qty:remaining,unitCost:null,sellingPrice:Number(p.salePrice)>0?Number(p.salePrice):null,source:"transfer-untracked",costVerified:false,barcode:"SHB"+crypto.randomUUID().replace(/-/g,"").slice(0,12).toUpperCase(),createdAt:new Date().toISOString(),legacy:true});allocations.push({sourceBatchId:null,batchId:movedId,qty:remaining,unitCost:null,costVerified:false});}
src.qty-=qty;let dst=db.accessories.find(x=>x.productId===p.id&&x.location===to);if(dst){dst.qty+=qty;dst.batchIds=dst.batchIds||[];dst.batchIds.push(...allocations.map(x=>x.batchId));}else db.accessories.push({productId:p.id,location:to,qty,batchIds:allocations.map(x=>x.batchId)});t.qty=qty;t.batchAllocations=allocations;
}
if(!Array.isArray(p.catalogLocations))p.catalogLocations=[p.createdLocation||from];if(!p.catalogLocations.includes(to))p.catalogLocations.push(to);const category=productCategory(p);db.categoryLocations=db.categoryLocations||{};db.categoryLocations[category]=db.categoryLocations[category]||[];if(!db.categoryLocations[category].includes(to))db.categoryLocations[category].push(to);
db.transfers.push(t);save();e.target.reset();render();appNotify("Transfer completed successfully. Product and category are now available at "+to+".");
};
function render(){
renderLocationControls();
if($("addProductLocationName"))$("addProductLocationName").textContent=activeLocation;
renderBarcodeOptions();
$("adjustProduct").innerHTML=db.products.map(p=>'<option value="'+esc(p.id)+'">'+esc(pname(p))+'</option>').join("");
$("purchaseProduct").innerHTML=catalogProducts().map(p=>'<option value="'+esc(p.id)+'">'+esc(pname(p))+'</option>').join("");
syncAdjustment();syncPurchase();
$("locationFilter").value=activeLocation;
$("saleLocation").value=activeLocation;
if($("damageLocation")&&!isGodownView())$("damageLocation").value=activeLocation;
addOptions();
$("saleProduct").innerHTML=catalogProducts().map(p=>`<option value="${esc(p.id)}">${esc(pname(p))}</option>`).join("");
$("customerReturnProduct").innerHTML=catalogProducts().map(p=>`<option value="${esc(p.id)}">${esc(pname(p))}</option>`).join("");syncReturnForms();
$("shopReturnProduct").innerHTML=catalogProducts().map(p=>`<option value="${esc(p.id)}">${esc(pname(p))}</option>`).join("");
$("damageProduct").innerHTML=catalogProducts().map(p=>`<option value="${esc(p.id)}">${esc(pname(p))}</option>`).join("");
syncSale();renderSaleCart();renderSalesHistory();bindSqliteSalesHistory();bindSqliteInventoryOverview();bindSqlitePurchaseHistory();bindNormalizedTransfer();bindNormalizedSaleEntry();bindNormalizedPurchase();bindNormalizedStockIn();bindSqliteSupplierSummary();bindSqlitePurchaseReturn();bindNormalizedCustomerReturn();bindSqliteOperationalHistory();bindNormalizedStockOut();bindNormalizedStockAdjustment();bindNormalizedDamage();bindNormalizedReplacement();bindOwnerNotifications();
if($("outProduct")){$("outProduct").innerHTML=catalogProducts().map(p=>`<option value="${esc(p.id)}">${esc(pname(p))}</option>`).join("");syncOut();}
let loc=activeLocation,scope=[activeLocation];
let devices=db.devices.filter(d=>d.location===activeLocation),accessories=db.accessories.filter(a=>a.location===activeLocation);
if($("totalProducts"))$("totalProducts").textContent=db.products.filter(p=>productLocationQty(p,activeLocation)>0).length;if($("totalMobiles"))$("totalMobiles").textContent=devices.length;if($("totalAccessories"))$("totalAccessories").textContent=accessories.reduce((s,a)=>s+a.qty,0);if($("totalTransfers"))$("totalTransfers").textContent=db.transfers.filter(t=>t.from===activeLocation||t.to===activeLocation).length;
renderInventoryValuation();renderDashboardSummary();renderDashboardStock();renderCategoryManager();renderProductSummary();renderProductManager();renderBatchInventory();if($("productCategoryFilter")){const filter=$("productCategoryFilter"),previous=filter.value,categories=catalogCategories();filter.innerHTML='<option value="All Categories">All Categories</option>'+categories.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("");filter.value=categoryFilterInitialized&&categories.includes(previous)?previous:"All Categories";categoryFilterInitialized=true;}renderProducts();renderReturns();renderDamages();syncReturnForms();syncDamage();renderLocationManager();renderLowStock();renderAdjustments();renderPurchases();renderSuppliers();if($("supplierPaymentDate")&&!$("supplierPaymentDate").value)$("supplierPaymentDate").value=new Date().toISOString().slice(0,10);if($("purchaseReturnProduct")){$("purchaseReturnProduct").innerHTML=catalogProducts().map(p=>'<option value="'+esc(p.id)+'">'+esc(pname(p))+'</option>').join("");$("purchaseReturnLocation").innerHTML=locationOptions(activeLocation,false);syncPurchaseReturn();renderPurchaseReturns();}if($("reportStockRows"))renderReports();
if($("locationRows"))$("locationRows").innerHTML=scopedLocations().map(l=>`<tr><td>${esc(l)}</td><td>${db.devices.filter(d=>d.location===l).length}</td><td>${db.accessories.filter(a=>a.location===l).reduce((n,a)=>n+Number(a.qty||0),0)}</td></tr>`).join("")||"<tr><td colspan=\"3\">No stock locations</td></tr>";
if($("recent"))$("recent").innerHTML=db.transfers.filter(t=>isGodownView()||t.from===activeLocation||t.to===activeLocation).slice(-5).reverse().map(t=>`<p>${esc(t.imei||t.qty+" units")} · ${esc(t.from)} → ${esc(t.to)} · ${date(t.at)}</p>`).join("")||"No transfers yet";
renderHistory();renderOutHistory();renderSalesHistory();
}
function renderHistory(){
let q=($("historySearch").value||"").toLowerCase();
$("historyRows").innerHTML=db.transfers.slice().reverse().filter(t=>(isGodownView()||t.from===activeLocation||t.to===activeLocation)&&(pname(product(t.productId)||{})+" "+(t.imei||"")+" "+t.from+" "+t.to+" "+t.staff).toLowerCase().includes(q)).map(t=>`<tr><td>${date(t.at)}</td><td>${esc(pname(product(t.productId)||{}))}</td><td>${esc(t.imei||t.qty+" units")}</td><td>${esc(t.from)}</td><td>${esc(t.to)}</td><td>${esc(t.staff)}</td></tr>`).join("")||"<tr><td colspan='6'>No transfers yet</td></tr>";
}
render();

// Static navigation uses delegated listeners instead of inline HTML event attributes.
document.addEventListener("click", event => {
 const trigger = event.target.closest("[data-ui-page]");
 if (!trigger) return;
 const page = trigger.getAttribute("data-ui-page");
 if (page) show(page);
});

/* Optional, consistent Title Case for person, product and shop names. */
(function(){
 const PREF_KEY="shekh-stock-auto-title-case";
 const nameFieldIds=["saleCustomer","saleStaff","adjustStaff","purchaseStaff","supplierName","supplierPaymentStaff","newLocationName","transferStaff","outStaff","shopReturnStaff","pName","pBrand","pModel","pCategory","editProductName","editProductBrand","editProductModel","editProductCategory"];
 const getEnabled=()=>localStorage.getItem(PREF_KEY)!=="false";
 const toggle=document.getElementById("autoTitleCaseToggle");
 if(toggle){toggle.checked=getEnabled();toggle.addEventListener("change",()=>localStorage.setItem(PREF_KEY,toggle.checked?"true":"false"));}
 const toTitleCase=value=>value.toLocaleLowerCase("en-IN").replace(/(^|[\s'-])([a-zà-öø-ÿ])/g,(match,separator,letter)=>separator+letter.toLocaleUpperCase("en-IN"));
 nameFieldIds.forEach(id=>{
  const field=document.getElementById(id);if(!field)return;
  field.addEventListener("input",function(){
   if(!getEnabled())return;
   const start=this.selectionStart,end=this.selectionEnd,formatted=toTitleCase(this.value);
   if(formatted!==this.value){this.value=formatted;if(start!==null&&end!==null)this.setSelectionRange(start,end);}
  });
 });
})();


// Delegated handlers for static page controls. Only explicitly registered actions run.
const staticUiActions = {
 toggleSidebar: () => toggleSidebar(),
 setActiveLocation: (el) => setActiveLocation(el.value),
 globalSearchGo: () => globalSearchGo(),
 printPage: () => window.print(),
 openOwnerNotifications: () => openOwnerNotifications(),
 setDashboardRange: (el, range) => setDashboardRange(el, range),
 applyDashboardDate: () => applyDashboardDate(),
 renderDashboardStock: () => renderDashboardStock(),
 renderPurchases: () => renderPurchases(),
 renderSuppliers: () => renderSuppliers(),
 renderPurchaseReturns: () => renderPurchaseReturns(),
 markAllOwnerNotificationsRead: () => markAllOwnerNotificationsRead(),
 renderReports: () => renderReports(),
 downloadBackup: () => downloadBackup(),
 restoreBackup: () => restoreBackup(),
 toggleType: () => toggleType(),
 toggleCustomIcon: () => toggleCustomIcon(),
 cancelCategoryEdit: () => cancelCategoryEdit(),
 renderCategoryManager: () => renderCategoryManager(),
 searchProducts: () => searchProducts(),
 openProductCategory: (el) => openProductCategory(el.value),
 backToProductCategories: () => backToProductCategories(),
 renderProductManager: () => renderProductManager(),
 toggleEditCustomIcon: () => toggleEditCustomIcon(),
 cancelProductEdit: () => cancelProductEdit(),
 renderBatchInventory: () => renderBatchInventory(),
 renderHistory: () => renderHistory(),
 lookupCustomerReturnIMEI: () => lookupCustomerReturnIMEI(),
 syncReturnForms: () => syncReturnForms(),
 updateCustomerReturnMaxQty: () => updateCustomerReturnMaxQty(),
 renderReturns: () => renderReturns(),
 renderDamages: () => renderDamages(),
 syncSaleGstUI: () => syncSaleGstUI(),
 addSaleItem: () => addSaleItem(),
 renderSaleCart: () => renderSaleCart(),
 completeSale: () => completeSale(),
 renderSalesHistory: () => renderSalesHistory(),
 clearSalesDateFilter: () => clearSalesDateFilter(),
 applySalesHistoryRange: () => applySalesHistoryRange(),
 clearSalesHistoryRange: () => clearSalesHistoryRange(),
 renderSqliteSalesHistory: () => renderSqliteSalesHistory(),
 renderOutHistory: () => renderOutHistory(),
 editSupplier: el => editSupplier(el.dataset.recordId),
 supplierAccountTab: el => supplierAccountTab(el),
 saleLineTax: el => updateSaleLineTax(Number(el.dataset.uiIndex), el.dataset.uiKey, el.value),
 saleLinePrice: el => updateSaleLinePrice(Number(el.dataset.uiIndex), el.value),
 saleRemove: el => removeSaleItem(Number(el.dataset.uiIndex)),
 closeInvoicePreview: () => closeInvoicePreview(),
 moveDamageRecord: el => moveDamageRecord(el.dataset.recordId),
 receiveReplacement: el => receiveReplacement(el.dataset.recordId),
 markTotalLoss: el => markTotalLoss(el.dataset.recordId),
 viewSale: el => showInvoice(db.sales.find(x => x.id === el.dataset.saleId)),
 editProduct: el => editProduct(el.dataset.recordId),
 viewProductHistory: el => void viewProductHistory(el.dataset.recordId),
 deleteProduct: el => deleteProduct(el.dataset.recordId),
 startCategoryEdit: el => startCategoryEdit(decodeURIComponent(el.dataset.category)),
 deleteCategory: el => deleteCategoryByName(decodeURIComponent(el.dataset.category)),
 openCategory: el => openProductCategory(el.dataset.category)
};
document.addEventListener("click", event => {
 const el = event.target.closest('[data-ui-event="click"][data-ui-action]');
 if (!el) return;
 const action = el.dataset.uiAction;
 if (action === "setDashboardRange") staticUiActions[action]?.(el, el.dataset.uiArg);
 else staticUiActions[action]?.(el);
});
for (const eventName of ["input", "change", "keydown"]) {
 document.addEventListener(eventName, event => {
  const el = event.target.closest('[data-ui-event="' + eventName + '"][data-ui-action]');
  if (!el) return;
  if (eventName === "keydown" && event.key !== "Enter") return;
  const action = el.dataset.uiAction;
  staticUiActions[action]?.(el);
 });
}

function updateBarcodePreview(){
 const p=product($("barcodeProduct")?.value),o=$("barcodeItem")?.selectedOptions?.[0];
 const name=$("barcodePreviewName"),graphic=$("barcodePreviewGraphic"),codeNode=$("barcodePreviewCode");
 if(!name||!graphic||!codeNode)return;
 const code=o?.dataset?.code||"";
 name.textContent=p?pname(p):"Select a product";
 codeNode.textContent=code||"Barcode not generated yet";
 if(!code){graphic.innerHTML="<span>Barcode preview unavailable</span>";return;}
 try{graphic.innerHTML=code39Svg(code);}catch(error){graphic.innerHTML="<span>Preview unavailable for this code</span>";}
}
function setBarcodeMode(mode){
 const page=$("barcodes");if(!page)return;
 page.dataset.mode=mode;
 $("barcodePrintTab")?.classList.toggle("active",mode==="print");
 $("barcodeMissingTab")?.classList.toggle("active",mode==="missing");
 $("barcodePrintTab")?.setAttribute("aria-selected",String(mode==="print"));
 $("barcodeMissingTab")?.setAttribute("aria-selected",String(mode==="missing"));
}