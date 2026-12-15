// Plain helpers shared by the document pages (quotations, invoices, returns): the header discount of a saved
// document, the header discount check, the options of the header dropdowns (toPartyOptions: suppliers or
// customers), the default currency and the warehouses of a branch. No React, no API calls. The line helpers are in
// utils/documentLines.js.
import { validatePercent } from "./documentLines";
import { validateMoney } from "./money";

// A saved document's header discount → the form's { discountType, discount }.
// The server stores the COMPUTED amount in discountValue, so a percent above 0 means percent mode.
export function discountFromServer(saved) {
  if (Number(saved.discountPercent) > 0) return { discountType: "percent", discount: String(saved.discountPercent) };
  if (Number(saved.discountValue) > 0) return { discountType: "amount", discount: String(saved.discountValue) };
  return { discountType: "percent", discount: "0" };
}

// The header discount check of a form (TotalsBox's input). subTotal = the preview's subTotal: a discount amount can't
// be bigger. → { discount? } (empty when valid). Week 9: there is no header tax any more (a rate per line:
// utils/documentLines.js validateLines(lines, { requireTax: true })).
export function validateDiscount(form, subTotal) {
  const errors = {};
  if (form.discountType === "percent") {
    const error = validatePercent(form.discount);
    if (error) errors.discount = error;
  } else {
    const error = validateMoney(form.discount, { min: 0 });
    if (error) errors.discount = error;
    else if (Number(form.discount || 0) > subTotal) errors.discount = "قيمة الخصم أكبر من الإجمالي";
  }
  return errors;
}

// Suppliers or customers → SearchSelect options: the name, the code under it, found by its code too.
export function toPartyOptions(parties) {
  return parties.map((party) => ({
    value: party.id,
    label: party.name,
    sub: party.code,
    keywords: party.code,
  }));
}

// options + the saved choice when it is not in them (deleted) → { options, missing }.
// The Select shows it as "<name> (محذوف)"; missing → the page grays it (selectClassName="text-slate-400").
export function withMissing(options, value, savedName) {
  if (!value || options.some((option) => option.value === value)) return { options, missing: false };
  return { options: [...options, { value, label: `${savedName || "محذوف"} (محذوف)` }], missing: true };
}

export function getDefaultCurrency(currencies) {
  return currencies.find((currency) => currency.isDefault) ?? null;
}

// The warehouses of a branch.
export function getBranchWarehouses(inventories, branchId) {
  return inventories.filter((inventory) => inventory.branchId === branchId);
}

// The warehouse chosen by itself for a branch: its only warehouse, else "" (the user chooses).
export function autoWarehouseId(inventories, branchId) {
  const warehouses = branchId ? getBranchWarehouses(inventories, branchId) : [];
  return warehouses.length === 1 ? warehouses[0].id : "";
}
