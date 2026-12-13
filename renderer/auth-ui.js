
(function(){
  function start(){
    if(window.SHEKH_DEMO_MODE){document.body.classList.add("ss-authenticated");return;}
    if(window.shekhDesktop)document.body.classList.add("ss-desktop-mode");
    const root=document.createElement("div");
    root.className="ss-auth-overlay";
    root.innerHTML='<div class="ss-auth-card"><h2>Shekh Stock</h2><p id="ss-auth-subtitle">Secure owner sign in</p><form id="ss-auth-form"><label for="ss-username">Username</label><input id="ss-username" autocomplete="username" required maxlength="40"><div id="ss-display-wrap" hidden><label for="ss-display">Owner name</label><input id="ss-display" autocomplete="name" maxlength="80"></div><label for="ss-password">Password</label><input id="ss-password" type="password" autocomplete="current-password" required minlength="12" maxlength="256"><div id="ss-confirm-wrap" hidden><label for="ss-confirm">Confirm password</label><input id="ss-confirm" type="password" autocomplete="new-password" minlength="12" maxlength="256"></div><button id="ss-submit" type="submit">Sign in</button></form><p class="ss-auth-error" id="ss-auth-error" role="alert"></p><p class="ss-auth-foot">Sign in with your owner or staff account. Staff accounts must change their temporary password before opening the assigned shop.</p></div>';
    document.body.appendChild(root);
    const $=id=>document.getElementById(id);
    let setup=false, token=null, owner=null;
    const setError=message=>{$("ss-auth-error").textContent=message||"";};
    function showSetup(){
      setup=true;
      $("ss-auth-subtitle").textContent="Create the first owner account";
      $("ss-display-wrap").hidden=false;
      $("ss-confirm-wrap").hidden=false;
      $("ss-password").autocomplete="new-password";
      $("ss-submit").textContent="Create owner account";
    }
    async function authenticate(){
      const status=await window.shekhDesktop.getStatus();
      if(status.ownerSetupRequired){showSetup();return;}
      $("ss-auth-subtitle").textContent="Sign in with your owner account";
      $("ss-submit").textContent="Sign in";
    }
    
    function createStaffPasswordChange(result){
      root.innerHTML='<div class="ss-auth-card"><h2>Change Temporary Password</h2><p>Your owner has created or reset this staff account. Set a new password before opening the shop workspace.</p><form id="ss-staff-password-form"><label for="ss-current-password">Temporary Password</label><input id="ss-current-password" type="password" autocomplete="current-password" required minlength="12" maxlength="256"><label for="ss-new-password">New Password</label><input id="ss-new-password" type="password" autocomplete="new-password" required minlength="12" maxlength="256"><label for="ss-confirm-new-password">Confirm New Password</label><input id="ss-confirm-new-password" type="password" autocomplete="new-password" required minlength="12" maxlength="256"><button id="ss-change-password-submit" type="submit">Save New Password</button></form><p class="ss-auth-error" id="ss-password-change-error" role="alert"></p></div>';
      const form=document.getElementById("ss-staff-password-form");
      form.addEventListener("submit",async event=>{
        event.preventDefault();
        const button=document.getElementById("ss-change-password-submit"),error=document.getElementById("ss-password-change-error");
        const currentPassword=document.getElementById("ss-current-password").value;
        const newPassword=document.getElementById("ss-new-password").value;
        const confirmation=document.getElementById("ss-confirm-new-password").value;
        if(newPassword!==confirmation){error.textContent="New passwords do not match.";return;}
        if(newPassword===currentPassword){error.textContent="Choose a password different from the temporary password.";return;}
        button.disabled=true;error.textContent="";
        try{
          await window.shekhDesktop.changePassword({token:result.token,currentPassword,newPassword});
          root.innerHTML='<div class="ss-auth-card"><h2>Password Updated</h2><p>Your new password has been saved. Sign in again with it to open your assigned shop.</p><button id="ss-password-signin-again" type="button">Sign In Again</button></div>';
          document.getElementById("ss-password-signin-again").addEventListener("click",()=>window.location.reload());
        }catch(e){error.textContent=e.message||"Password could not be changed.";button.disabled=false;}
      });
    }

    function createStaffWorkspace(staffToken,staffUser){
      const style=document.createElement("style");
      style.textContent="#staffWorkspace{min-height:100vh;background:#f7f5fb;color:#241b35;font:14px Inter,Segoe UI,sans-serif;padding:24px;box-sizing:border-box}#staffWorkspace *{box-sizing:border-box}#staffWorkspace .sw-wrap{max-width:1180px;margin:0 auto}#staffWorkspace .sw-head{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}#staffWorkspace h1{font-size:25px;margin:0 0 5px}#staffWorkspace h2{font-size:18px;margin:0 0 14px}#staffWorkspace p{color:#756b84;margin:4px 0}#staffWorkspace .sw-card{background:#fff;border:1px solid #e8e1f0;border-radius:16px;padding:18px;margin-bottom:16px;box-shadow:0 4px 14px rgba(42,25,75,.05)}#staffWorkspace .sw-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}#staffWorkspace button{border:0;border-radius:10px;padding:10px 15px;background:#6d28b8;color:white;font-weight:700;cursor:pointer}#staffWorkspace button:disabled{opacity:.5;cursor:not-allowed}#staffWorkspace .sw-tabs button{background:#eee8f7;color:#4a3564}#staffWorkspace .sw-tabs button.active{background:#6d28b8;color:#fff}#staffWorkspace .sw-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}#staffWorkspace label{display:block;font-weight:650;margin:10px 0 5px}#staffWorkspace input,#staffWorkspace select{width:100%;padding:10px 11px;border:1px solid #d9d1e3;border-radius:9px;background:#fff;color:#241b35;font:inherit}#staffWorkspace .sw-table{width:100%;border-collapse:collapse;min-width:620px}#staffWorkspace .sw-table th,#staffWorkspace .sw-table td{text-align:left;padding:10px;border-bottom:1px solid #eee8f3}#staffWorkspace .sw-table th{color:#6f637d;font-size:12px}#staffWorkspace .sw-scroll{overflow:auto}#staffWorkspace .sw-status{margin-top:12px;min-height:20px;font-weight:600}#staffWorkspace .sw-muted{color:#80768c;font-size:12px}#staffWorkspace .sw-hidden{display:none!important}#staffWorkspace .sw-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:16px}#staffWorkspace .sw-kpi{background:#fff;border:1px solid #e8e1f0;border-radius:14px;padding:14px}#staffWorkspace .sw-kpi strong{display:block;font-size:23px;margin-top:5px}@media(max-width:650px){#staffWorkspace{padding:14px}#staffWorkspace .sw-grid,#staffWorkspace .sw-kpis{grid-template-columns:1fr}#staffWorkspace .sw-card{padding:14px}}";
      document.head.appendChild(style);
      document.body.innerHTML="";
      const root=document.createElement("div");root.id="staffWorkspace";
      root.innerHTML='<div class="sw-wrap"><header class="sw-head"><div><h1>Shekh Stock · Shop Workspace</h1><p id="swIdentity"></p></div><button id="swLogout" type="button">Sign Out</button></header><div class="sw-kpis"><div class="sw-kpi">Products in catalogue<strong id="swProductCount">—</strong></div><div class="sw-kpi">Units in your shop<strong id="swUnits">—</strong></div><div class="sw-kpi">Low-stock items<strong id="swLowStock">—</strong></div></div><nav class="sw-tabs"><button class="active" data-tab="stock">My Shop Stock</button><button data-tab="sale">New Sale</button><button data-tab="history">Sales History</button><button data-tab="request">Request Stock</button></nav><section class="sw-panel" id="sw-stock"><div class="sw-card"><h2>My Shop Inventory</h2><p>Only stock assigned to your shop is shown. Purchase costs and quantities at other locations are private.</p><div class="sw-scroll"><table class="sw-table"><thead><tr><th>Product</th><th>Category</th><th>Type</th><th>Available</th><th>Status</th></tr></thead><tbody id="swStockRows"><tr><td colspan="5">Loading…</td></tr></tbody></table></div></div></section><section class="sw-panel sw-hidden" id="sw-sale"><div class="sw-card"><h2>Create Sale</h2><p>Sales are saved to your assigned shop. Completed invoices cannot be edited here.</p><form id="swSaleForm"><div class="sw-grid"><div><label>Scan Barcode / IMEI</label><input id="swScan" autocomplete="off" placeholder="Scan and press Enter"></div><div><label>Product</label><select id="swProduct" required></select></div><div id="swQtyWrap"><label>Quantity</label><input id="swQty" type="number" min="1" step="1" value="1"></div><div id="swImeiWrap" class="sw-hidden"><label>Available IMEI</label><select id="swImei"></select></div><div><label>Invoice Type</label><select id="swInvoiceType"><option value="non_gst">Normal Bill (No GST)</option><option value="gst">GST Invoice</option></select></div><div><label>Customer State (GST invoice)</label><select id="swCustomerState"><option value="">Select customer state</option></select></div><div><label>Customer Name (optional)</label><input id="swCustomer" maxlength="120"></div><div><label>Customer Mobile (optional)</label><input id="swPhone" maxlength="20"></div><div><label>Payment Method</label><select id="swPayment"><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit / Due</option></select></div></div><p class="sw-muted">Scan a barcode to add an accessory, or scan/select the exact IMEI for a mobile. Add each item before completing the invoice.</p><button type="button" id="swAddItem">Add Item to Invoice</button><div class="sw-scroll"><table class="sw-table"><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th></th></tr></thead><tbody id="swCartRows"><tr><td colspan="4">No items added yet.</td></tr></tbody></table></div><button type="submit" id="swSaleSubmit">Complete Sale</button><div class="sw-status" id="swSaleStatus" role="status"></div></form></div></section><section class="sw-panel sw-hidden" id="sw-history"><div class="sw-card"><h2>My Shop Sales History</h2><div class="sw-scroll"><table class="sw-table"><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Amount</th><th>Payment</th><th>Details</th></tr></thead><tbody id="swSalesRows"><tr><td colspan="6">Loading…</td></tr></tbody></table></div><div class="sw-status" id="swHistoryStatus" role="status"></div></div></section><section class="sw-panel sw-hidden" id="sw-request"><div class="sw-card"><h2>Request Stock from Another Location</h2><p>Your request goes to the owner for approval. Stock does not move until the owner approves and the sending shop dispatches it.</p><form id="swRequestForm"><div class="sw-grid"><div><label>Request From</label><select id="swSource" required></select></div><div><label>Product</label><select id="swRequestProduct" required></select></div><div id="swRequestQtyWrap"><label>Quantity</label><input id="swRequestQty" type="number" min="1" step="1" value="1"></div></div><p class="sw-muted" id="swRequestHint">Mobile transfers require the owner to select and verify the exact IMEIs before dispatch. Request mobile transfers through the owner.</p><button type="submit" id="swRequestSubmit">Send Stock Request</button><div class="sw-status" id="swRequestStatus" role="status"></div></form></div></section></div>';
      document.body.appendChild(root);
      const byId=id=>document.getElementById(id);
      const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
      let products=[],locations=[],inventory=[],devices=[],cart=[];
      const locationId=staffUser.locationId;
      const money=minor=>"₹"+(Number(minor||0)/100).toFixed(2);
      byId("swIdentity").textContent="Signed in: "+staffUser.displayName+" · Your assigned shop";
      byId("swCustomerState").innerHTML='<option value="">Select customer state</option>'+Object.entries(GST_STATE_CODES).sort((a,b)=>a[1].localeCompare(b[1])).map(([code,name])=>'<option value="'+esc(code)+'">'+esc(name)+'</option>').join("");
      byId("swLogout").addEventListener("click",()=>{window.shekhDesktop.logout(staffToken);location.reload();});
      root.querySelectorAll("[data-tab]").forEach(button=>button.addEventListener("click",()=>{
        root.querySelectorAll("[data-tab]").forEach(item=>item.classList.toggle("active",item===button));
        root.querySelectorAll(".sw-panel").forEach(panel=>panel.classList.toggle("sw-hidden",panel.id!=="sw-"+button.dataset.tab));
        if(button.dataset.tab==="history")loadSales();
      }));
      function renderProducts(){
        const options=products.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+(p.brand?" · "+esc(p.brand):"")+'</option>').join("");
        byId("swProduct").innerHTML=options;byId("swRequestProduct").innerHTML=options;
        byId("swProductCount").textContent=String(products.length);
        if(products.length)syncSaleProduct();
      }
      function renderInventory(){
        const rows=inventory.filter(row=>row.location_id===locationId);
        byId("swUnits").textContent=String(rows.reduce((sum,row)=>sum+Number(row.quantity||0),0));
        byId("swLowStock").textContent=String(rows.filter(row=>Number(row.is_low_stock)===1&&Number(row.low_stock_limit)>0).length);
        byId("swStockRows").innerHTML=rows.map(row=>'<tr><td>'+esc(row.name)+'</td><td>'+esc(row.category||"Uncategorized")+'</td><td>'+esc(row.product_type)+'</td><td>'+Number(row.quantity||0)+'</td><td>'+(Number(row.is_low_stock)===1&&Number(row.low_stock_limit)>0?'<span style="color:#b45309">Low stock</span>':'In stock')+'</td></tr>').join("")||'<tr><td colspan="5">No products found.</td></tr>';
      }
      async function loadBase(){
        const [locationRows,productRows,inventoryRows]=await Promise.all([
          window.shekhDesktop.getLocations({token:staffToken}),
          window.shekhDesktop.getProducts({token:staffToken}),
          window.shekhDesktop.getInventoryOverview({token:staffToken})
        ]);
        locations=locationRows||[];products=productRows||[];inventory=inventoryRows||[];
        renderProducts();renderInventory();
        const sources=locations.filter(row=>row.id!==locationId);
        byId("swSource").innerHTML=sources.map(row=>'<option value="'+esc(row.id)+'">'+esc(row.name)+' ('+esc(row.type)+')</option>').join("");
        if(!sources.length)byId("swRequestStatus").textContent="No other active location is available for stock requests.";
      }
      async function syncSaleProduct(){
        const product=products.find(item=>item.id===byId("swProduct").value);
        const mobile=product?.product_type==="mobile";
        byId("swImeiWrap").classList.toggle("sw-hidden",!mobile);
        byId("swQtyWrap").classList.toggle("sw-hidden",mobile);
        devices=[];
        if(mobile){
          devices=await window.shekhDesktop.getAvailableDevices({token:staffToken,filters:{locationId,productId:product.id}});
          byId("swImei").innerHTML=devices.map(device=>'<option value="'+esc(device.id)+'">'+esc(device.imei)+'</option>').join("")||'<option value="">No available IMEI</option>';
        }
      }
      function renderCart(){
        byId("swCartRows").innerHTML=cart.map((item,index)=>{
          const product=products.find(row=>row.id===item.productId);
          const label=esc(product?.name||"Product")+(item.imei?" · IMEI "+esc(item.imei):"");
          return '<tr><td>'+label+'</td><td>'+item.quantity+'</td><td>'+money(item.unitPriceMinor??product?.selling_price_minor??0)+'</td><td><button type="button" data-remove-cart="'+index+'">Remove</button></td></tr>';
        }).join("")||'<tr><td colspan="4">No items added yet.</td></tr>';
        byId("swCartRows").querySelectorAll("[data-remove-cart]").forEach(button=>button.addEventListener("click",()=>{
          cart.splice(Number(button.dataset.removeCart),1);renderCart();
        }));
      }
      async function addCurrentItem(){
        const product=products.find(item=>item.id===byId("swProduct").value),mobile=product?.product_type==="mobile";
        const quantity=mobile?1:Number(byId("swQty").value);
        const deviceId=mobile?byId("swImei").value:"";
        if(!product||!Number.isInteger(quantity)||quantity<1||(mobile&&!deviceId))throw new Error("Check product, quantity and IMEI.");
        if(mobile&&cart.some(item=>item.deviceId===deviceId))throw new Error("This IMEI is already in the invoice.");
        cart.push({productId:product.id,quantity,...(mobile?{deviceId,imei:devices.find(device=>device.id===deviceId)?.imei}:{})});
        renderCart();byId("swSaleStatus").textContent=product.name+" added to invoice.";
        byId("swQty").value="1";
      }
      byId("swAddItem").addEventListener("click",()=>addCurrentItem().catch(error=>byId("swSaleStatus").textContent=error.message));
      byId("swProduct").addEventListener("change",()=>syncSaleProduct().catch(error=>byId("swSaleStatus").textContent=error.message));
      byId("swScan").addEventListener("keydown",async event=>{
        if(event.key!=="Enter")return;event.preventDefault();
        const code=byId("swScan").value.trim();if(!code)return;
        try{
          let product=null;
          if(/^\d{15}$/.test(code)){
            const found=await window.shekhDesktop.getAvailableDevices({token:staffToken,filters:{locationId}});
            const device=found.find(item=>item.imei===code);
            if(!device)throw new Error("IMEI not found in your shop.");
            product=products.find(item=>item.id===device.product_id);
            if(product){byId("swProduct").value=product.id;await syncSaleProduct();byId("swImei").value=device.id;await addCurrentItem();}
          }else{
            product=products.find(item=>String(item.barcode||"").toLowerCase()===code.toLowerCase());
            if(!product)throw new Error("Barcode not found.");
            byId("swProduct").value=product.id;await syncSaleProduct();await addCurrentItem();
          }
          byId("swScan").value="";
        }catch(error){byId("swSaleStatus").textContent=error.message;}
      });
      byId("swSaleForm").addEventListener("submit",async event=>{
        event.preventDefault();const button=byId("swSaleSubmit"),status=byId("swSaleStatus");
        if(!cart.length){status.textContent="Add at least one item to the invoice.";return;}
        const invoiceType=byId("swInvoiceType").value,customerStateCode=byId("swCustomerState").value;
        if(invoiceType==="gst"&&!customerStateCode){status.textContent="Select the customer state for a GST invoice so CGST/SGST or IGST is calculated correctly.";return;}
        button.disabled=true;status.textContent="Saving invoice…";
        try{
          const result=await window.shekhDesktop.createSale({token:staffToken,sale:{customerName:byId("swCustomer").value.trim(),customerPhone:byId("swPhone").value.trim(),invoiceType,customerStateCode,paymentMethod:byId("swPayment").value,items:cart.map(({imei,...item})=>item),discountMinor:0,idempotencyKey:crypto.randomUUID()}});
          const detail=await window.shekhDesktop.getSaleDetails({token:staffToken,saleId:result.saleId});
          showStaffInvoice(detail,status);
          cart=[];renderCart();byId("swSaleForm").reset();await loadBase();await loadSales();
        }catch(error){status.textContent=error.message||"Sale could not be saved.";}
        finally{button.disabled=false;}
      });
      byId("swRequestProduct").addEventListener("change",()=>{
        const product=products.find(item=>item.id===byId("swRequestProduct").value),mobile=product?.product_type==="mobile";
        byId("swRequestQtyWrap").classList.remove("sw-hidden");
        byId("swRequestHint").textContent=mobile?"Enter the number of phones needed. The owner will select and verify each IMEI before approval.":"The owner must approve this request before stock can move.";
      });
      byId("swRequestForm").addEventListener("submit",async event=>{
        event.preventDefault();const product=products.find(item=>item.id===byId("swRequestProduct").value),quantity=Number(byId("swRequestQty").value),button=byId("swRequestSubmit"),status=byId("swRequestStatus");
        if(!product||!Number.isInteger(quantity)||quantity<1){status.textContent="Choose a product and a valid quantity.";return;}
        button.disabled=true;status.textContent="Sending request…";
        try{
          const result=await window.shekhDesktop.createTransfer({token:staffToken,transfer:{fromLocationId:byId("swSource").value,toLocationId:locationId,items:[{productId:product.id,quantity}],idempotencyKey:crypto.randomUUID()}});
          status.textContent="Request "+result.transferNumber+" sent to owner for approval. "+(product.product_type==="mobile"?"Owner must assign the exact IMEIs before approval.":"");
          byId("swRequestForm").reset();
        }catch(error){status.textContent=error.message||"Stock request could not be sent.";}
        finally{button.disabled=false;}
      });
      function showStaffInvoice(detail,target){
        const sale=detail.sale,items=detail.items||[],taxMinor=Number(sale.tax_minor||0);
        let taxSummary="GST not applied";
        if(sale.invoice_type==="gst"){
          if(sale.seller_state_code&&sale.customer_state_code&&sale.seller_state_code!==sale.customer_state_code)taxSummary="IGST: "+formatMoney(taxMinor/100);
          else{const cgst=Math.round(taxMinor/2);taxSummary="CGST: "+formatMoney(cgst/100)+" · SGST: "+formatMoney((taxMinor-cgst)/100);}
        }
        target.textContent=sale.invoice_number+" · "+items.map(item=>item.product_name+" × "+item.quantity+(item.imei?" · IMEI "+item.imei:"")).join(" | ")+" · Taxable "+money(sale.taxable_total_minor)+" · Total "+money(sale.total_minor);
        const printButton=document.createElement("button");printButton.type="button";printButton.textContent="Print Invoice";
        printButton.addEventListener("click",()=>printSqliteInvoice(sale,items,taxSummary));
        target.appendChild(printButton);
      }
      async function loadSales(){
        const body=byId("swSalesRows");body.innerHTML='<tr><td colspan="6">Loading…</td></tr>';
        try{
          const rows=await window.shekhDesktop.getSalesHistory({token:staffToken});
          body.innerHTML=(rows||[]).map(row=>'<tr><td>'+esc(row.invoice_number)+'</td><td>'+esc(row.created_at)+'</td><td>'+esc(row.customer_name||"Walk-in")+'</td><td>'+money(row.total_minor)+'</td><td>'+esc(row.payment_method||"—")+'</td><td><button type="button" data-sale="'+esc(row.id)+'">View / Print</button></td></tr>').join("")||'<tr><td colspan="6">No completed sales yet.</td></tr>';
          body.querySelectorAll("[data-sale]").forEach(button=>button.addEventListener("click",async()=>{
            try{const detail=await window.shekhDesktop.getSaleDetails({token:staffToken,saleId:button.dataset.sale});showStaffInvoice(detail,byId("swHistoryStatus"));}
            catch(error){byId("swHistoryStatus").textContent=error.message;}
          }));
        }catch(error){body.innerHTML='<tr><td colspan="6">Sales history could not be loaded.</td></tr>';byId("swHistoryStatus").textContent=error.message;}
      }
      loadBase().catch(error=>{byId("swStockRows").innerHTML='<tr><td colspan="5">Could not load shop data: '+esc(error.message)+'</td></tr>';});
      loadSales();
    }

    function bindSqliteBackupControls(ownerToken){
      const panel=document.getElementById("sqliteBackupPanel");
      if(!panel||panel.dataset.bound==="true")return;
      panel.dataset.bound="true";
      panel.style.display="block";
      const message=document.getElementById("sqliteBackupMessage");
      const setMessage=value=>{if(message)message.textContent=value;};
      const bindBusy=async(button,work)=>{
        if(!button)return;
        button.disabled=true;
        try{await work();}
        catch(error){setMessage(error.message||"Database backup action failed.");}
        finally{button.disabled=false;}
      };
      document.getElementById("backupPageDescription").textContent="Create verified SQLite database backups, restore a verified database file, and configure automatic backups.";
      document.getElementById("sqliteCreateBackup").addEventListener("click",()=>{
        void bindBusy(document.getElementById("sqliteCreateBackup"),async()=>{
          const result=await window.shekhDesktop.createDatabaseBackup(ownerToken);
          if(result.canceled)return setMessage("Backup cancelled.");
          setMessage("Verified database backup saved: "+result.filePath);
        });
      });
      document.getElementById("sqliteRestoreBackup").addEventListener("click",()=>{
        if(!confirm("Choose a verified SQLite backup to restore. The current database will be backed up before replacement. The app will restart after restore. Continue?"))return;
        void bindBusy(document.getElementById("sqliteRestoreBackup"),async()=>{
          const result=await window.shekhDesktop.restoreDatabase(ownerToken);
          if(result.canceled)return setMessage("Restore cancelled.");
          setMessage("Database verified and restored. Shekh Stock will restart automatically.");
        });
      });
      document.getElementById("sqliteBackupStatus").addEventListener("click",()=>{
        void bindBusy(document.getElementById("sqliteBackupStatus"),async()=>{
          const status=await window.shekhDesktop.getAutomaticBackupStatus(ownerToken);
          const latest=status.latestBackup;
          setMessage("Folder: "+status.backupDirectory+" · Retention: "+status.retentionDays+" days · Last verified: "+(latest?latest.modifiedAt+" ("+Math.round(latest.sizeBytes/1024/1024*10)/10+" MB)":"Not found")+(status.lastError?" · Last error: "+status.lastError:""));
        });
      });
      document.getElementById("sqliteConfigureBackup").addEventListener("click",()=>{
        void bindBusy(document.getElementById("sqliteConfigureBackup"),async()=>{
          const raw=prompt("Keep daily backups for how many days? Choose 7, 14, 30, 60, 90, 180 or 365.","30");
          if(raw===null)return;
          const retentionDays=Number(raw.trim());
          if(![7,14,30,60,90,180,365].includes(retentionDays))throw new Error("Choose 7, 14, 30, 60, 90, 180 or 365 days.");
          const result=await window.shekhDesktop.configureAutomaticBackups({token:ownerToken,retentionDays});
          if(result.canceled)return setMessage("Automatic backup configuration cancelled.");
          const latest=result.status?.latestBackup;
          setMessage("Automatic backups configured. Folder: "+result.status.backupDirectory+" · Retention: "+result.status.retentionDays+" days"+(result.backupError?" · Backup warning: "+result.backupError:latest?" · A verified backup is available.":""));
        });
      });
    }

    function finishLogin(result){
      if(result.user.role==="staff"&&result.user.mustChangePassword){createStaffPasswordChange(result);return;}
      if(result.user.role==="staff"){
        createStaffWorkspace(result.token,result.user);
        return;
      }
      if(result.user.role!=="owner")throw new Error("This account role is not supported.");
      token=result.token;owner=result.user;
      document.body.classList.add("ss-authenticated");
      bindSqliteBackupControls(token);
      root.remove();
      const sidebar=document.getElementById("sidebar");
      if(sidebar){
        const tools=document.createElement("div");
        tools.className="ss-user-tools";
        const who=document.createElement("small");
        who.textContent="Signed in: "+owner.displayName+" (Owner)";
        const backup=document.createElement("button");backup.textContent="Backup Database";
        backup.addEventListener("click",async()=>{try{const r=await window.shekhDesktop.createDatabaseBackup(token);if(!r.canceled)alert("Database backup saved.");}catch(e){alert(e.message);}});
        const backupStatus=document.createElement("button");backupStatus.textContent="Automatic Backup Status";
        backupStatus.addEventListener("click",async()=>{
          try{
            const status=await window.shekhDesktop.getAutomaticBackupStatus(token);
            const latest=status.latestBackup;
            alert("Automatic backup folder:\\n"+status.backupDirectory+"\\n\\nRetention: "+status.retentionDays+" days\\nLast verified backup: "+(latest?latest.modifiedAt+" ("+Math.round(latest.sizeBytes/1024/1024*10)/10+" MB)":"Not found")+(status.lastError?"\\n\\nLast error: "+status.lastError:""));
          }catch(error){alert(error.message||"Backup status could not be loaded.");}
        });
        const configureBackups=document.createElement("button");configureBackups.textContent="Configure Automatic Backups";
        configureBackups.addEventListener("click",async()=>{
          const raw=prompt("Keep daily backups for how many days? Choose 7, 14, 30, 60, 90, 180 or 365.", "30");
          if(raw===null)return;
          const retentionDays=Number(raw.trim());
          if(![7,14,30,60,90,180,365].includes(retentionDays)){alert("Choose 7, 14, 30, 60, 90, 180 or 365 days.");return;}
          configureBackups.disabled=true;
          try{
            const result=await window.shekhDesktop.configureAutomaticBackups({token,retentionDays});
            if(result.canceled)return;
            const latest=result.status?.latestBackup;
            alert("Automatic backup settings saved.\\nFolder: "+result.status.backupDirectory+"\\nRetention: "+result.status.retentionDays+" days"+(result.backupError?"\\n\\nBackup warning: "+result.backupError:latest?"\\n\\nA verified backup is available.":""));
          }catch(error){alert(error.message||"Automatic backup settings could not be saved.");}
          finally{configureBackups.disabled=false;}
        });
        const importButton=document.createElement("button");importButton.textContent="Import JSON Backup";
        importButton.addEventListener("click",async()=>{
          try{
            const chosen=await window.shekhDesktop.validateJsonBackup();
            if(chosen.canceled)return;
            const v=chosen.validation;
            if(!v.valid){alert("Backup validation failed:\\n"+v.errors.join("\\n"));return;}
            const counts=Object.entries(v.counts).map(([k,n])=>k+": "+n).join("\\n");
            if(!confirm("Backup preview\\n\\n"+counts+"\\n\\nThe current database will be backed up automatically before import. Continue?"))return;
            const result=await window.shekhDesktop.commitJsonImport(token);
            alert("Backup imported. The app will reload now.\\nSafety backup: "+result.backupPath);
            location.reload();
          }catch(e){alert("Import failed: "+e.message);}
        });
        const externalImportButton=document.createElement("button");externalImportButton.textContent="Import from Other Software";
        externalImportButton.addEventListener("click",async()=>{
          externalImportButton.disabled=true;
          try{
            let chosen=await window.shekhDesktop.previewExternalImport(token);
            if(chosen.canceled)return;
            if(chosen.sheets?.length){
              let sheetName=chosen.sheets[0];
              if(chosen.sheets.length>1){
                const sheetList=chosen.sheets.map((name,index)=>(index+1)+". "+name).join("\n");
                const sheetChoice=prompt("This Excel workbook contains multiple worksheets. Choose the worksheet to import:\n"+sheetList+"\n\nEnter the number:","1");
                if(sheetChoice===null)return;
                sheetName=chosen.sheets[Number(sheetChoice)-1];
              }
              if(!sheetName){alert("Invalid worksheet selection.");return;}
              chosen=await window.shekhDesktop.selectExternalImportSheet({token,importToken:chosen.token,sheetName});
            }
            if(!chosen.headers?.length){alert("The selected file or worksheet has no readable column headers.");return;}
            const profileList=(chosen.profiles||[]).map((p,i)=>(i+1)+". "+p.label+" ("+p.id+")").join("\n");
            const selected=prompt("Choose what you want to import:\n"+profileList+"\n\nEnter the number:");
            if(selected===null)return;
            const profile=chosen.profiles?.[Number(selected)-1];
            if(!profile){alert("Invalid import type.");return;}
            let mapping={},defaults={};
            let preview=await window.shekhDesktop.mapExternalImport({token,importToken:chosen.token,profile:profile.id,mapping,defaults});
            const requiredTargets=(preview.blockers||[]).map(message=>message.match(/^Required field is not mapped: (.+)\.$/)?.[1]).filter(Boolean);
            if(profile.id==="opening_stock")requiredTargets.push("locationName","quantity");
            if(profile.id==="locations")requiredTargets.push("type");
            const editor=document.createElement("dialog");
            editor.style.cssText="width:min(760px,94vw);max-height:88vh;overflow:auto;border:1px solid #ded9e9;border-radius:16px;padding:22px;box-shadow:0 20px 70px #17102a40;color:#202033";
            const form=document.createElement("form");form.method="dialog";
            const heading=document.createElement("h2");heading.textContent="Map your "+profile.label+" columns";heading.style.margin="0 0 6px";
            const help=document.createElement("p");help.textContent="Match each Shekh Stock field with a column from your file. Suggested matches are preselected. Unmapped optional fields will stay blank.";help.style.cssText="color:#626274;margin:0 0 16px";
            form.append(heading,help);
            const selects={};
            const humanize=value=>value.replace(/([A-Z])/g," $1").replace(/^./,x=>x.toUpperCase());
            for(const fieldName of (preview.availableFields||[])){
              const label=document.createElement("label");label.style.cssText="display:grid;grid-template-columns:minmax(130px,1fr) minmax(180px,1.4fr);gap:12px;align-items:center;margin:9px 0;font-size:14px";
              const title=document.createElement("span");title.textContent=humanize(fieldName)+(requiredTargets.includes(fieldName)?" *":"");
              const select=document.createElement("select");select.style.cssText="width:100%;padding:9px;border:1px solid #d7d4df;border-radius:8px;background:white;color:#202033";
              const blank=document.createElement("option");blank.value="";blank.textContent="— Do not import —";select.append(blank);
              for(const header of chosen.headers){const option=document.createElement("option");option.value=header;option.textContent=header;select.append(option);}
              select.value=preview.mapping?.[fieldName]||"";
              selects[fieldName]=select;label.append(title,select);form.append(label);
            }
            if(profile.id==="opening_stock"){
              const note=document.createElement("p");note.textContent="Opening stock needs a product identifier: map at least one of Product Barcode, Product SKU or Product Name.";note.style.cssText="font-size:13px;color:#626274;margin:12px 0";form.append(note);
            }
            if(profile.id==="products"){
              const label=document.createElement("label");label.style.cssText="display:grid;grid-template-columns:minmax(130px,1fr) minmax(180px,1.4fr);gap:12px;align-items:center;margin:12px 0;font-size:14px";
              const title=document.createElement("span");title.textContent="Default product type";
              const select=document.createElement("select");select.style.cssText="width:100%;padding:9px;border:1px solid #d7d4df;border-radius:8px;background:white;color:#202033";
              for(const [value,textValue] of [["","No default"],["accessory","Accessory"],["mobile","Mobile"],["service","Service"],["other","Other"]]){const option=document.createElement("option");option.value=value;option.textContent=textValue;select.append(option);}
              select.value=defaults.productType||"";selects.__productTypeDefault=select;label.append(title,select);form.append(label);
            }
            const actions=document.createElement("div");actions.style.cssText="display:flex;justify-content:space-between;gap:10px;margin-top:20px;flex-wrap:wrap";
            const template=document.createElement("button");template.type="button";template.textContent="Download sample template";template.style.cssText="padding:10px 14px;border:1px solid #d7d4df;border-radius:8px;background:white";template.addEventListener("click",()=>{
              const csvCell=value=>{const raw=String(value??"");const safe=/^\s*[=+\-@]/.test(raw)?"'"+raw:raw;return '"'+safe.replace(/"/g,'""')+'"';};
              const fields=preview.availableFields||[],csv="\uFEFF"+[fields,fields.map(()=> "")].map(row=>row.map(csvCell).join(",")).join("\r\n");
              const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
              const link=document.createElement("a");link.href=url;link.download="shekh-stock-"+profile.id+"-template.csv";document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
            });
            const right=document.createElement("div");right.style.cssText="display:flex;gap:10px";
            const cancel=document.createElement("button");cancel.type="button";cancel.textContent="Cancel";cancel.style.cssText="padding:10px 16px;border:1px solid #d7d4df;border-radius:8px;background:white";cancel.addEventListener("click",()=>editor.close());
            const apply=document.createElement("button");apply.type="submit";apply.textContent="Apply mapping and preview";apply.style.cssText="padding:10px 16px;border:0;border-radius:8px;background:#563b78;color:white;font-weight:600";
            right.append(cancel,apply);actions.append(template,right);form.append(actions);editor.append(form);document.body.append(editor);
            const mappingChoice=await new Promise(resolve=>{
              editor.addEventListener("close",()=>resolve(null),{once:true});
              form.addEventListener("submit",event=>{event.preventDefault();const chosenMapping={};for(const [fieldName,select] of Object.entries(selects)){if(fieldName==="__productTypeDefault")continue;if(select.value)chosenMapping[fieldName]=select.value;}const chosenDefaults={};if(selects.__productTypeDefault?.value)chosenDefaults.productType=selects.__productTypeDefault.value;resolve({mapping:chosenMapping,defaults:chosenDefaults});editor.close();},{once:true});
              editor.showModal();
            });
            editor.remove();if(!mappingChoice)return;
            mapping=mappingChoice.mapping;defaults=mappingChoice.defaults;
            preview=await window.shekhDesktop.mapExternalImport({token,importToken:chosen.token,profile:profile.id,mapping,defaults});
            const lines=[
              "FILE: "+chosen.fileName,
              "IMPORT TYPE: "+profile.label,
              "Rows in file: "+preview.counts.sourceRows,
              "Mapped rows: "+preview.counts.mappedRows,
              "Valid rows: "+preview.counts.validRows,
              "Rows with errors: "+preview.counts.invalidRows,
              "Suggested columns: "+Object.entries(preview.mapping||{}).map(([field,source])=>field+" ← "+source).join(", "),
              "Missing optional fields: "+(preview.unmappedOptionalFields||[]).join(", "),
              "Existing records (will be skipped only if selected): "+(preview.existingConflicts?.length||0),
              "Database reference errors: "+(preview.referenceErrors||[]).slice(0,8).map(row=>"Line "+row.line+": "+row.message).join("\n"),
              "Blockers: "+(preview.blockers?.length?preview.blockers.join("; "):"None"),
              "Row errors: "+(preview.rowErrors||[]).slice(0,8).map(row=>"Line "+row.line+": "+row.errors.join("; ")).join("\n")
            ];
            if(!preview.ready){
              alert(lines.join("\n")+"\n\nCorrect the file/mapping and try again. No data was imported.");
              if(confirm("Download a CSV error report for this import preview?")){
                const csvCell=value=>{const raw=String(value??"");const safe=/^\s*[=+\-@]/.test(raw)?"'"+raw:raw;return '"'+safe.replace(/"/g,'""')+'"';};
                const errorRows=[["Line","Type","Message"]];
                for(const row of (preview.rowErrors||[]))for(const message of row.errors||[])errorRows.push([row.line,"Row error",message]);
                for(const row of (preview.referenceErrors||[]))errorRows.push([row.line,"Database reference",row.message]);
                for(const message of (preview.blockers||[]))errorRows.push(["","Import blocker",message]);
                for(const issue of (chosen.issues||[]))errorRows.push([issue.line,"File issue",issue.message]);
                const csv="\uFEFF"+errorRows.map(row=>row.map(csvCell).join(",")).join("\r\n");
                const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
                const link=document.createElement("a");link.href=url;link.download=(chosen.fileName||"import").replace(/\.[^.]+$/,"")+"_errors.csv";document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
              }
              return;
            }
            const duplicateChoice=prompt("Duplicate handling:\n1 = Stop if any record already exists (safest)\n2 = Skip existing records without overwriting\n\nEnter 1 or 2:","1");
            if(duplicateChoice===null)return;
            if(!["1","2"].includes(duplicateChoice)){alert("Invalid duplicate option.");return;}
            if(duplicateChoice==="1"&&(preview.existingConflicts||[]).length){alert("Existing records were found. Choose option 2 to skip them without overwriting, or correct the file. No data was imported.");return;}
            if(!confirm(lines.join("\n")+"\n\nA verified database backup will be created before import. Continue?"))return;
            const result=await window.shekhDesktop.commitExternalImport({token,importToken:chosen.token,profile:profile.id,mapping,defaults,duplicateMode:duplicateChoice==="2"?"skip":"error"});
            alert("Import completed.\nImported: "+result.imported+"\nSkipped: "+result.skipped+"\nBackup: "+result.backupPath+(result.replayed?"\nThis file was already imported; no duplicate records were added.":""));
          }catch(e){alert("External import failed: "+e.message);}
          finally{externalImportButton.disabled=false;}
        });
        tools.appendChild(externalImportButton);
        const migrationPreview=document.createElement("button");migrationPreview.textContent="Preview SQLite Migration";
        migrationPreview.addEventListener("click",async()=>{
          migrationPreview.disabled=true;
          try{
            const report=await window.shekhDesktop.previewLegacyMigration(token);
            const lines=[
              "READ-ONLY MIGRATION PREVIEW — NO DATA CHANGED",
              "Products: "+report.products.total+" (mobile "+report.products.byType.mobile+", accessories "+report.products.byType.accessory+", other "+report.products.byType.other+")",
              "Locations: "+report.locations.total+" (existing name conflicts "+report.locations.existingNameConflicts+")",
              "IMEIs: "+report.imeis.valid+" valid, "+report.imeis.invalid+" invalid, "+report.imeis.duplicateValid+" duplicates",
              "Stock source counts (kept separate to avoid double counting):",
              ...Object.entries(report.stockSources).map(([name,value])=>name+": "+value.records+" records / "+value.stockCandidateUnits+" candidate units"),
              "Other records: "+Object.entries(report.otherRecords).map(([name,count])=>name+" "+count).join(", "),
              "Blockers: "+(report.blockers.length?report.blockers.join("; "):"No basic blockers detected; full reconciliation is still required."),
              "Catalog staging: "+(report.catalogMigration.ready?"ready":"blocked")+" ("+report.catalogMigration.counts.products+" products, "+report.catalogMigration.counts.locations+" locations, "+report.catalogMigration.counts.suppliers+" suppliers)",
              "Catalog blockers: "+(report.catalogMigration.blockers.length?report.catalogMigration.blockers.join("; "):"None"),
              "Stock reconciliation: "+(report.stockMigration.ready?"matched":"blocked")+" ("+report.stockMigration.summary.onHandUnits+" on-hand units / "+report.stockMigration.summary.batchUnits+" batch units; "+report.stockMigration.summary.unverifiedCostUnits+" units with unverified cost)",
              "Stock blockers: "+(report.stockMigration.blockers.length?report.stockMigration.blockers.join("; "):"None"),
              "Stock warnings: "+(report.stockMigration.warnings.length?report.stockMigration.warnings.join("; "):"None"),
              "SQLite stock reconciliation: "+(report.stockMigration.reconciliation.ready?"PASS":report.stockMigration.reconciliation.imported?"BLOCKED":"Not staged")+(report.stockMigration.reconciliation.blockers.length?(" — "+report.stockMigration.reconciliation.blockers.join("; ")):""),
              "Transaction preflight: "+(report.transactionMigration.ready?"ready":"blocked")+" ("+report.transactionMigration.counts.sales+" sales / "+report.transactionMigration.counts.saleItems+" sale items; "+report.transactionMigration.counts.purchases+" purchase rows; "+report.transactionMigration.counts.returns+" returns; "+report.transactionMigration.counts.damages+" damages; "+report.transactionMigration.counts.transfers+" transfers)",
              "Transaction source values: purchases ₹"+(report.transactionMigration.sourceTotals.purchaseLineValueMinor/100).toFixed(2)+" / sales ₹"+(report.transactionMigration.sourceTotals.saleLineValueMinor/100).toFixed(2)+" / sales invoices ₹"+(report.transactionMigration.sourceTotals.salesInvoiceTotalMinor/100).toFixed(2),
              "Transaction blockers: "+(report.transactionMigration.blockers.length?report.transactionMigration.blockers.join("; "):"None"),
              "Transaction warnings: "+(report.transactionMigration.warnings.length?report.transactionMigration.warnings.join("; "):"None"),
              "SQLite transaction reconciliation: "+(report.transactionMigration.reconciliation.ready?"PASS":report.transactionMigration.reconciliation.imported?"BLOCKED":"Not staged")+(report.transactionMigration.reconciliation.blockers.length?(" — "+report.transactionMigration.reconciliation.blockers.join("; ")):""),
              report.transactionMigration.note,
              report.stockMigration.note,
              report.catalogMigration.note,
              report.note
            ];
            alert(lines.join("\n\n"));
          }catch(error){alert("Migration preview failed: "+error.message);}
          finally{migrationPreview.disabled=false;}
        });
        const stageCatalog=document.createElement("button");stageCatalog.textContent="Stage Catalog in SQLite";
        stageCatalog.addEventListener("click",async()=>{
          stageCatalog.disabled=true;
          try{
            const report=await window.shekhDesktop.previewLegacyMigration(token);
            if(!report.catalogMigration.ready||!report.stockMigration.ready||!report.transactionMigration.ready){
              throw new Error("Migration is blocked. Run Preview SQLite Migration and resolve every catalog, stock and transaction blocker first.");
            }
            const counts=report.catalogMigration.counts;
            if(!confirm("Stage legacy catalog in SQLite?\\n\\nLocations: "+counts.locations+"\\nProducts: "+counts.products+"\\nSuppliers: "+counts.suppliers+"\\n\\nA verified safety backup will be created first. Existing screens will continue using their current data until the remaining migration is completed."))return;
            const result=await window.shekhDesktop.commitLegacyCatalog(token);
            alert("Catalog staged in SQLite.\\nLocations: "+result.counts.locations+"\\nProducts: "+result.counts.products+"\\nSuppliers: "+result.counts.suppliers+"\\nSafety backup: "+result.backupPath+"\\n\\nThe active business data source has not been switched.");
          }catch(error){alert("Catalog migration not performed: "+error.message);}
          finally{stageCatalog.disabled=false;}
        });
        const stageStock=document.createElement("button");stageStock.textContent="Stage Stock in SQLite";
        stageStock.addEventListener("click",async()=>{
          stageStock.disabled=true;
          try{
            const report=await window.shekhDesktop.previewLegacyMigration(token);
            if(!report.stockMigration.ready||!report.stockMigration.importReady)throw new Error("Stock migration is blocked. Resolve these blockers first: "+(report.stockMigration.importBlockers||report.stockMigration.blockers).join("; "));
            if(!confirm("Stage physical stock in SQLite?\\n\\nOn-hand units: "+report.stockMigration.summary.onHandUnits+"\\nBatch-layer units: "+report.stockMigration.summary.batchUnits+"\\n\\nA verified safety backup is created first. The active screens will not be switched."))return;
            const result=await window.shekhDesktop.commitLegacyStock(token);
            alert("Stock staged in SQLite.\\nOn-hand units: "+result.counts.onHandUnits+"\\nIMEI records: "+result.counts.deviceRecords+"\\nGenerated opening batches: "+result.counts.generatedOpeningBatches+"\\nSafety backup: "+result.backupPath+"\\n\\nActive data source unchanged.");
          }catch(error){alert("Stock migration not performed: "+error.message);}
          finally{stageStock.disabled=false;}
        });
        const stageTransactions=document.createElement("button");stageTransactions.textContent="Stage Transactions in SQLite";
        stageTransactions.addEventListener("click",async()=>{
          stageTransactions.disabled=true;
          try{
            const report=await window.shekhDesktop.previewLegacyMigration(token);
            if(!report.transactionMigration.ready||!report.transactionMigration.importReady)throw new Error("Transaction migration is blocked. Resolve the preview blockers first: "+(report.transactionMigration.importBlockers||report.transactionMigration.blockers).join("; "));
            if(!report.stockMigration.reconciliation.ready)throw new Error("Stage and reconcile stock first.");
            const counts=report.transactionMigration.counts;
            if(!confirm("Stage historical transaction records in SQLite?\\n\\nPurchases: "+counts.purchases+"\\nSales: "+counts.sales+"\\nSupplier payments: "+counts.supplierPayments+"\\nReturns/damage/transfers/adjustments: normalized + source archived\\n\\nThis does not change current stock balances. A verified backup is created first."))return;
            const result=await window.shekhDesktop.commitLegacyTransactions(token);
            alert("Historical transactions staged.\\nPurchases: "+result.counts.purchases+"\\nSales: "+result.counts.sales+"\\nSupplier payments: "+result.counts.supplierPayments+"\\nOther archived records: "+result.counts.archivedRecords+"\\nReconciliation: "+(result.reconciliation.ready?"PASS":"BLOCKED")+"\\nBackup: "+result.backupPath+"\\n\\nActive business screens are not switched yet.");
          }catch(error){alert("Transaction migration not performed: "+error.message);}
          finally{stageTransactions.disabled=false;}
        });
        const restoreBackup=document.createElement("button");restoreBackup.textContent="Restore Database Backup";
        restoreBackup.addEventListener("click",async()=>{
          if(!confirm("Restore the database from a backup?\\n\\nThe current database will first be backed up and verified. The app will restart after a successful restore."))return;
          restoreBackup.disabled=true;
          try{
            const result=await window.shekhDesktop.restoreDatabase(token);
            if(result.canceled){restoreBackup.disabled=false;return;}
            alert("Database restore verified. The app will now restart.\\nSafety backup: "+result.preRestoreBackup);
          }catch(error){alert("Database restore failed safely: "+error.message);restoreBackup.disabled=false;}
        });
        const logout=document.createElement("button");logout.textContent="Sign Out";
        logout.addEventListener("click",()=>{window.shekhDesktop.logout(token);location.reload();});
        tools.append(who,backup,backupStatus,configureBackups,restoreBackup,importButton,migrationPreview,stageCatalog,stageStock,stageTransactions,logout);sidebar.appendChild(tools);
      }
      window.shekhDesktopSession=Object.freeze({role:"owner",displayName:owner.displayName,token});
      setupStaffManager();
      setupDatabaseSecurity();
      setupPairingManager();
      void refreshSqliteCatalogCache().then(()=>render()).catch(error=>console.warn("SQLite catalog hydration failed:",error));
    }
    $("ss-auth-form").addEventListener("submit",async event=>{
      event.preventDefault();setError("");$("ss-submit").disabled=true;
      try{
        const username=$("ss-username").value.trim(),password=$("ss-password").value;
        if(setup){
          if(password!==$("ss-confirm").value)throw new Error("Passwords do not match.");
          await window.shekhDesktop.setupOwner({username,displayName:$("ss-display").value.trim(),password});
        }
        const result=await window.shekhDesktop.login({username,password});
        finishLogin(result);
      }catch(error){setError(error.message||"Sign in failed.");}
      finally{$("ss-submit").disabled=false;}
    });
    authenticate().catch(error=>setError("Could not initialize secure sign-in: "+error.message));
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
