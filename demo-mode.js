"use strict";

(function installShekhStockDemoMode(root) {
  const win = root && root.window;
  const doc = root && root.document;
  if (!win || !doc || win.shekhDesktop) return;

  let enabled = false;
  try {
    enabled = new URLSearchParams(win.location.search || "").get("demo") === "1";
  } catch {
    enabled = false;
  }
  if (!enabled) return;

  const PREFIX = "shekh-stock-demo-v1:";
  const nativeStorage = win.localStorage;

  const makeSeed = () => {
    const dateAt = daysAgo => {
      const value = new Date();
      value.setDate(value.getDate() - daysAgo);
      value.setHours(12, 0, 0, 0);
      return value.toISOString();
    };

    return {
      locations: ["Main Godown", "Shop 1", "Shop 2"],
      locationTypes: { "Main Godown": "godown", "Shop 1": "shop", "Shop 2": "shop" },
      locationGstins: { "Shop 1": "08DEMO1234F1Z1" },
      categories: ["Smartphones", "Cables", "Chargers"],
      categoryLocations: {
        Smartphones: ["Shop 1"],
        Cables: ["Shop 1"],
        Chargers: ["Main Godown"]
      },
      products: [
        {
          id: "demo-mobile-001", type: "mobile", name: "Galaxy A54 5G", brand: "Samsung", model: "SM-A546E",
          category: "Smartphones", barcode: "DEMO-A546E", icon: "smartphone", salePrice: 24999,
          purchasePrice: 21000, gstRate: 18, saleTaxType: "exclusive", hsn: "85171300", minStock: 2,
          createdLocation: "Shop 1", catalogLocations: ["Shop 1"]
        },
        {
          id: "demo-cable-001", type: "accessory", name: "USB-C Cable", brand: "Demo Accessories", model: "1 Meter",
          category: "Cables", barcode: "DEMO-CABLE-01", icon: "🔌", salePrice: 499,
          purchasePrice: 220, gstRate: 18, saleTaxType: "exclusive", hsn: "85444299", minStock: 5,
          createdLocation: "Shop 1", catalogLocations: ["Shop 1"]
        },
        {
          id: "demo-charger-001", type: "accessory", name: "25W Fast Charger", brand: "Demo Accessories", model: "USB-C",
          category: "Chargers", barcode: "DEMO-CHARGER-25W", icon: "⚡", salePrice: 1299,
          purchasePrice: 750, gstRate: 18, saleTaxType: "exclusive", hsn: "85044090", minStock: 3,
          createdLocation: "Main Godown", catalogLocations: ["Main Godown"]
        }
      ],
      devices: [
        {
          id: "demo-device-001", productId: "demo-mobile-001", imei: "352000000000001", location: "Shop 1",
          batchId: "demo-batch-mobile-001", unitCost: 21000, sellingPrice: 24999, costVerified: true
        }
      ],
      accessories: [
        { productId: "demo-cable-001", location: "Shop 1", qty: 18, batchIds: ["demo-batch-cable-001"] },
        { productId: "demo-charger-001", location: "Main Godown", qty: 8, batchIds: ["demo-batch-charger-001"] }
      ],
      batches: [
        {
          id: "demo-batch-mobile-001", productId: "demo-mobile-001", location: "Shop 1", qty: 1,
          unitCost: 21000, sellingPrice: 24999, source: "Demo purchase", costVerified: true,
          barcode: "352000000000001", createdAt: dateAt(3)
        },
        {
          id: "demo-batch-cable-001", productId: "demo-cable-001", location: "Shop 1", qty: 18,
          unitCost: 220, sellingPrice: 499, source: "Demo purchase", costVerified: true,
          barcode: "SHBDEMO000001", createdAt: dateAt(3)
        },
        {
          id: "demo-batch-charger-001", productId: "demo-charger-001", location: "Main Godown", qty: 8,
          unitCost: 750, sellingPrice: 1299, source: "Demo purchase", costVerified: true,
          barcode: "SHBDEMO000002", createdAt: dateAt(3)
        }
      ],
      sales: [
        {
          id: "demo-sale-yesterday", invoiceNo: "DEMO-INV-0001", at: dateAt(1), location: "Shop 1",
          staff: "Demo Staff", customer: "Walk-in Customer", phone: "", customerState: "", sellerState: "Rajasthan",
          payment: "Cash", invoiceType: "non", gstin: "", defaultGstRate: null,
          items: [{
            productId: "demo-cable-001", name: "USB-C Cable", qty: 2, unitPrice: 499, amount: 998,
            gstRate: 18, taxType: "exclusive", hsn: "85444299", costLayers: [{
              batchId: "demo-batch-cable-001", qty: 2, unitCost: 220, costVerified: true
            }], costOfGoodsSold: 440, costVerified: true
          }],
          subtotal: 998, discount: 0, gstAmount: 0, taxableTotal: 998, total: 998
        },
        {
          id: "demo-sale-today", invoiceNo: "DEMO-INV-0002", at: dateAt(0), location: "Shop 1",
          staff: "Demo Staff", customer: "Demo Customer", phone: "9000000000", customerState: "Rajasthan", sellerState: "Rajasthan",
          payment: "UPI", invoiceType: "gst", gstin: "08DEMO1234F1Z1", defaultGstRate: 18,
          items: [{
            productId: "demo-mobile-001", name: "Galaxy A54 5G", qty: 1, imei: "352000000000002",
            unitPrice: 24999, amount: 24999, gstRate: 18, taxType: "exclusive", hsn: "85171300",
            costLayers: [{ batchId: "demo-batch-mobile-001", qty: 1, unitCost: 21000, costVerified: true }],
            costOfGoodsSold: 21000, costVerified: true
          }],
          subtotal: 24999, discount: 0, gstAmount: 4499.82, taxableTotal: 24999, total: 29498.82
        }
      ],
      transfers: [], stockOuts: [], returns: [], damages: [], adjustments: [], purchases: [],
      suppliers: [], supplierPayments: [], purchaseReturns: []
    };
  };

  const prefixedKeys = () => {
    const keys = [];
    for (let index = 0; index < nativeStorage.length; index += 1) {
      const key = nativeStorage.key(index);
      if (key && key.startsWith(PREFIX)) keys.push(key);
    }
    return keys;
  };

  const storage = {
    getItem(key) {
      const name = String(key);
      const saved = nativeStorage.getItem(PREFIX + name);
      if (saved !== null) return saved;
      if (name === "shekh-stock-v3") return JSON.stringify(makeSeed());
      if (name === "shekh-stock-active-location") return "Shop 1";
      if (name === "shekh-stock-auto-title-case") return "false";
      return null;
    },
    setItem(key, value) {
      nativeStorage.setItem(PREFIX + String(key), String(value));
    },
    removeItem(key) {
      nativeStorage.removeItem(PREFIX + String(key));
    },
    clear() {
      prefixedKeys().forEach(key => nativeStorage.removeItem(key));
    },
    key(index) {
      const key = prefixedKeys()[Number(index)];
      return key ? key.slice(PREFIX.length) : null;
    }
  };
  Object.defineProperty(storage, "length", {
    enumerable: true,
    get: () => prefixedKeys().length
  });

  Object.defineProperty(win, "localStorage", {
    configurable: true,
    enumerable: true,
    value: storage
  });

  const reset = () => {
    storage.clear();
    win.location.reload();
  };
  Object.defineProperty(win, "__SHEKH_STOCK_DEMO__", {
    configurable: false,
    enumerable: false,
    value: Object.freeze({ enabled: true, storagePrefix: PREFIX, reset })
  });
  doc.documentElement.dataset.shekhStockDemo = "true";

  const mountBanner = () => {
    if (!doc.body || doc.querySelector("[data-shekh-stock-demo-banner]")) return;
    const banner = doc.createElement("div");
    banner.setAttribute("data-shekh-stock-demo-banner", "true");
    banner.setAttribute("role", "status");
    banner.style.cssText = "position:sticky;top:0;z-index:100001;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;padding:8px 12px;background:#f3e8ff;color:#54208c;border-bottom:1px solid #dec5fa;font:600 12px Arial,sans-serif;text-align:center";
    const message = doc.createElement("span");
    message.textContent = "DEMO MODE · Sample data only · Changes stay in this browser";
    const button = doc.createElement("button");
    button.type = "button";
    button.textContent = "Reset demo";
    button.setAttribute("data-demo-reset", "true");
    button.style.cssText = "padding:5px 10px;border:1px solid #c9a6ed;border-radius:7px;background:#fff;color:#54208c;font-weight:700;cursor:pointer";
    button.addEventListener("click", reset);
    banner.append(message, button);
    doc.body.insertBefore(banner, doc.body.firstChild);
  };

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", mountBanner, { once: true });
  else mountBanner();
})(typeof globalThis === "object" ? globalThis : this);
