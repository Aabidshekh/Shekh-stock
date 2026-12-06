const { moneyToMinor } = require("./preview-legacy-migration.cjs");

function calculateLegacySaleTotals(sale) {
  const items = Array.isArray(sale?.items) ? sale.items : [];
  const invoiceType = String(sale?.invoiceType || "non-gst").toLowerCase();
  const gstEnabled = invoiceType === "gst";
  const lines = items.map((item, index) => {
    const quantity = Number(item?.qty ?? item?.quantity);
    const unitPriceMinor = moneyToMinor(item?.unitPrice);
    if (!Number.isSafeInteger(quantity) || quantity <= 0 || unitPriceMinor === null) {
      throw new Error("Sale item " + (index + 1) + " has invalid quantity or unit price.");
    }
    const lineMinor = quantity * unitPriceMinor;
    if (!Number.isSafeInteger(lineMinor)) throw new Error("Sale item " + (index + 1) + " exceeds the safe invoice amount.");
    const storedAmount = item?.amount === undefined || item?.amount === null || item?.amount === "" ? lineMinor : moneyToMinor(item.amount);
    if (storedAmount === null) throw new Error("Sale item " + (index + 1) + " has an invalid line amount.");
    const rate = Number(item?.gstRate ?? item?.gstPercent ?? sale?.defaultGstRate ?? 0);
    const taxType = String(item?.taxType || "exclusive").toLowerCase();
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error("Sale item " + (index + 1) + " has an invalid GST percentage.");
    if (!["inclusive", "exclusive"].includes(taxType)) throw new Error("Sale item " + (index + 1) + " has an invalid GST tax type.");
    return { lineMinor:storedAmount, rate, taxType };
  });
  const subtotalMinor = lines.reduce((sum, line) => sum + line.lineMinor, 0);
  if (!Number.isSafeInteger(subtotalMinor)) throw new Error("Sale subtotal exceeds the safe invoice amount.");
  const discountMinor = moneyToMinor(sale?.discount ?? 0);
  if (discountMinor === null || discountMinor > subtotalMinor) throw new Error("Sale discount is invalid or exceeds its subtotal.");
  let gstMinor = 0, taxableMinor = 0, totalMinor = 0, allocatedDiscount = 0;
  const lineDetails = lines.map((line,index) => {
    const discountShare = index === lines.length - 1
      ? discountMinor - allocatedDiscount
      : Math.round(subtotalMinor ? discountMinor * line.lineMinor / subtotalMinor : 0);
    allocatedDiscount += discountShare;
    const grossMinor = Math.max(0, line.lineMinor - discountShare);
    let taxable = grossMinor, tax = 0, total = grossMinor;
    if (gstEnabled) {
      if (line.taxType === "inclusive") {
        taxable = line.rate ? Math.round(grossMinor / (1 + line.rate / 100)) : grossMinor;
        tax = grossMinor - taxable;
      } else {
        tax = Math.round(taxable * line.rate / 100);
        total = taxable + tax;
      }
    }
    gstMinor += tax;
    taxableMinor += taxable;
    totalMinor += total;
    return { taxMinor:tax, totalMinor:total, taxableMinor:taxable };
  });
  const result = {
    subtotalMinor,
    discountMinor,
    gstMinor:Math.round(gstMinor),
    taxableTotalMinor:Math.round(taxableMinor),
    totalMinor:Math.round(totalMinor),
    lineDetails
  };
  for (const [key, value] of Object.entries(result)) {
    if (key === "lineDetails") continue;
    if (!Number.isSafeInteger(value)) throw new Error("Sale " + key + " exceeds the safe invoice amount.");
  }
  return result;
}

module.exports = { calculateLegacySaleTotals };
