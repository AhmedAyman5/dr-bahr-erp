// What the return form (components/ReturnEditor) loads while it is filled in, and what follows from it:
// - LINKED: the chosen invoice + what is left to return (GET /purchase-invoices/:id + /returnable), loaded again
//   whenever the invoice changes. blocked = that invoice can't be used (deleted, or no longer POSTED).
// - picker: a NEW linked return chooses its invoice from the newest 100 POSTED invoices (of one supplier when the
//   picker's supplier is chosen). A locked invoice (edit, ?invoice=<id>) needs no picker.
// - the stock of the return's warehouse (linked: the invoice's; GET /product-inventory/inventory/:id) → the
//   "المتاح في المخزن" hint under each product; shortProducts = the products this return needs more pieces of than
//   the warehouse has (amber, a warning only).
//
// Usage:
//   const { invoiceLoad, invoice, returnable, invoiceMissing, blocked, picker, stockReady, stockMap, shortProducts } =
//     useReturnFormData(form, { invoiceLocked, productById, unitsByProduct });
//   invoiceLoad.refresh();   // the invoice changed meanwhile (a save error): load it again
import useLoadData from "../../hooks/useLoadData";
import { isNotFoundError } from "../../utils/errors";
import { getPostedInvoices, getPurchaseInvoice, getReturnable, getWarehouseStock } from "./purchaseReturnsApi";
import { freeStockItems, getShortProducts, piecesByProduct, toStockMap } from "../../utils/documentStock";
import { linkedStockItems } from "./returnStock";

// The linked invoice + what is left to return, or { missing: true } (deleted / unknown id), or null (none chosen).
async function loadInvoiceData(invoiceId) {
  if (!invoiceId) return null;
  try {
    const [invoice, returnable] = await Promise.all([getPurchaseInvoice(invoiceId), getReturnable(invoiceId)]);
    return { invoice, returnable };
  } catch (err) {
    if (isNotFoundError(err)) return { missing: true };
    throw err;
  }
}

// The stock of a warehouse, or null (none chosen / deleted warehouse: no hint).
async function loadStock(warehouseId) {
  if (!warehouseId) return null;
  try {
    return await getWarehouseStock(warehouseId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

function useReturnFormData(form, { invoiceLocked, productById, unitsByProduct }) {
  const isLinked = form.kind === "linked";

  // The linked invoice (+ returnable), loaded whenever the chosen invoice changes.
  const invoiceLoad = useLoadData(() => loadInvoiceData(isLinked ? form.purchaseInvoiceId : ""), [
    isLinked ? form.purchaseInvoiceId : "",
  ]);
  const invoiceData = invoiceLoad.loading ? null : invoiceLoad.data;
  const invoice = invoiceData?.invoice ?? null;
  const returnable = invoiceData?.returnable ?? null;
  const invoiceMissing = Boolean(invoiceData?.missing);
  const invoiceNotPosted = Boolean(invoice) && invoice.status !== "POSTED";
  const blocked = isLinked && (invoiceMissing || invoiceNotPosted);

  // The invoice picker (new linked return): the newest 100 POSTED invoices, of one supplier when chosen.
  const pickerOn = isLinked && !invoiceLocked;
  const pickerLoad = useLoadData(() => (pickerOn ? getPostedInvoices(form.filterSupplierId) : []), [
    pickerOn ? "on" : "off",
    form.filterSupplierId,
  ]);
  const picker = {
    invoices: pickerOn && !pickerLoad.loading ? (pickerLoad.data ?? []) : [],
    loading: pickerOn && pickerLoad.loading,
    error: pickerOn && pickerLoad.error,
  };

  // The stock of the return's warehouse (linked: the invoice's).
  const warehouseId = isLinked ? (invoice?.warehouseId ?? "") : form.warehouseId;
  const stockLoad = useLoadData(() => loadStock(warehouseId), [warehouseId]);
  const stockReady = !stockLoad.loading && !stockLoad.error && Array.isArray(stockLoad.data);
  const stockMap = toStockMap(stockReady ? stockLoad.data : []);
  const needed = piecesByProduct(
    isLinked ? linkedStockItems(form, invoice) : freeStockItems(form, productById, unitsByProduct),
  );
  const shortProducts = stockReady ? getShortProducts(needed, stockMap) : new Set();

  return { invoiceLoad, invoice, returnable, invoiceMissing, blocked, picker, stockReady, stockMap, shortProducts };
}

export default useReturnFormData;
