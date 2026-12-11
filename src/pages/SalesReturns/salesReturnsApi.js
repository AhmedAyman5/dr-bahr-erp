// All backend calls of the Sales Returns pages (مرتجعات البيع): list, form and details.
// Docs: ../backend/doc/week3/sales-returns.txt + week3flow.txt (W3-11 … W3-14, §6.3, §7.2, §9) + sales-invoices.txt
// API 8 (returnable). Goods a CUSTOMER brings back: posting puts the lines back INTO the invoice's warehouse (at the
// cost they left with), cancelling takes them out again (at the current average). Code (SR-2026-000001), status,
// every total and every cost come from the server.
//
// ALWAYS linked to a POSTED sales invoice (salesInvoiceId): each line = an invoice line + a quantity. Customer, branch,
// warehouse, product, unit, price, discount share and tax all come from the invoice. Week 8: condition DAMAGED → the
// goods go into the branch's damaged-goods warehouse instead (chosen by the server).
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { toMoneyNumber } from "../../utils/money";

const DECIMALS_4 = { maxDecimals: 4 };

// ─── Returns ──────────────────────────────────────────────────────────────────────────────────────────────────

// One page of returns, newest returnDate first → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// The ONLY filters the API has: customerId, salesInvoiceId, status, condition (Week 8: SOUND / DAMAGED), dateFrom,
// dateTo (no search).
// returnDate is a DATE-ONLY column: dateFrom / dateTo are the plain "YYYY-MM-DD" (both inclusive).
// Items: the header + customer / branch / warehouse / salesInvoice { id, code } + _count.lines (NO lines).
export async function getSalesReturns({ page, pageSize, customerId, salesInvoiceId, status, condition, dateFrom, dateTo }) {
  const response = await api.get("/sales-returns", {
    params: { page, pageSize, customerId, salesInvoiceId, status, condition, dateFrom, dateTo },
  });
  return response.data.data;
}

// One return with its lines (product with itemType, itemUnit, unitFactor, baseQuantity, unitPrice, lineTotal,
// stockUnitCost, lineCost, salesInvoiceLine { id, quantity, unitPrice, lineTotal, stockUnitCost }),
// salesInvoice { id, code, invoiceDate, status }, customer / branch / warehouse and the users.
export async function getSalesReturn(id) {
  const response = await api.get(`/sales-returns/${id}`);
  return response.data.data;
}

// The form → the body of POST (isEdit false) and PATCH (isEdit true). ONE builder.
// invoiceLineIds: the invoice's line ids IN ORDER (the rows of the lines table); the lines are sent in that order,
// only the ones with a quantity — so the server's "lines.N" is the N-th row with a quantity.
// - returnDate, salesInvoiceId (again on edit), reason / notes (optional: left out on create when empty, null on edit
//   when emptied), refundAmount (0 when empty), lines [{ salesInvoiceLineId, quantity, notes? }].
// - condition (Week 8): ALWAYS sent ("SOUND" = the default, as before; "DAMAGED" = the damaged-goods warehouse): a
//   PATCH back to SOUND must say so. NEVER warehouseId: the server picks the warehouse (400 otherwise).
// - lines: ALWAYS the full list (PATCH "lines" REPLACES all the lines).
// - Never customer / branch / warehouse / product / unit / unitPrice / discounts / tax / totals / costs / code /
//   status / user ids (the invoice's are used; the server rejects the rest).
function toReturnBody(form, isEdit, invoiceLineIds) {
  const lines = invoiceLineIds
    .filter((lineId) => String(form.quantities[lineId]?.quantity ?? "").trim() !== "")
    .map((lineId) => {
      const row = form.quantities[lineId];
      const line = { salesInvoiceLineId: lineId, quantity: toMoneyNumber(row.quantity, DECIMALS_4) };
      const notes = row.notes.trim();
      if (notes) line.notes = notes;
      return line;
    });
  return {
    returnDate: form.returnDate,
    salesInvoiceId: form.salesInvoiceId,
    reason: optionalField(form.reason, isEdit),
    notes: optionalField(form.notes, isEdit),
    refundAmount: toMoneyNumber(form.refundAmount),
    condition: form.condition,
    lines,
  };
}

export async function createSalesReturn(form, invoiceLineIds = []) {
  const response = await api.post("/sales-returns", toReturnBody(form, false, invoiceLineIds));
  return response.data.data;
}

export async function updateSalesReturn(id, form, invoiceLineIds = []) {
  const response = await api.patch(`/sales-returns/${id}`, toReturnBody(form, true, invoiceLineIds));
  return response.data.data;
}

// DRAFT only.
export async function deleteSalesReturn(id) {
  await api.delete(`/sales-returns/${id}`);
}

// ترحيل (DRAFT → POSTED): every STOCK line comes back into the warehouse at the invoice line's stockUnitCost.
// No body. Returns the posted return (lineCost, totalCost set).
export async function postSalesReturn(id) {
  const response = await api.post(`/sales-returns/${id}/post`);
  return response.data.data;
}

// إلغاء (POSTED → CANCELLED): the pieces go out again at the warehouse's current average. No body.
export async function cancelSalesReturn(id) {
  const response = await api.post(`/sales-returns/${id}/cancel`);
  return response.data.data;
}

// ─── The invoice of the return ───────────────────────────────────────────────────────────────────────────────

// The invoice picker: the newest 100 POSTED sales invoices (optionally of one customer). Items have currency +
// customer.
export async function getPostedInvoices(customerId) {
  const response = await api.get("/sales-invoices", {
    params: { status: "POSTED", customerId: customerId || undefined, page: 1, pageSize: 100 },
  });
  return response.data.data.items;
}

// One sales invoice: its lines (quantity, lineTotal → the return price), currency, discount / tax, customer,
// branch / warehouse and salesReturns [{ id, code, returnDate, status, netTotal }].
export async function getSalesInvoice(id) {
  const response = await api.get(`/sales-invoices/${id}`);
  return response.data.data;
}

// What can still be returned, per invoice line (in the line's unit): quantity (sold), returnedQuantity (POSTED
// returns only), remainingQuantity. No prices (those come from getSalesInvoice).
export async function getReturnable(invoiceId) {
  const response = await api.get(`/sales-invoices/${invoiceId}/returnable`);
  return response.data.data;
}

// ─── Lists (plain arrays) ─────────────────────────────────────────────────────────────────────────────────────

// One customer (details page, only with customers.view): its phone / address / tax number on the printed return.
export async function getCustomer(id) {
  const response = await api.get(`/customer/${id}`);
  return response.data.data;
}

export async function getCustomers() {
  const response = await api.get("/customer");
  return response.data.data;
}

// All currencies (one has isDefault: true): the invoice currency caption + the cost's default currency.
export async function getCurrencies() {
  const response = await api.get("/currency");
  return response.data.data;
}

// All products (STOCK and SERVICE), with primaryItemUnit (the "قطعة" of "= 24 قطعة").
export async function getProducts() {
  const response = await api.get("/products");
  return response.data.data;
}

// Week 7 (FRONTEND_WEEK7_READ_FIRST 0.12): the vehicles (vehicles.view), only for their warehouseId: a sale / return
// on a van's warehouse puts its cash on the van's custody (a hint on the form). A plain array.
export async function getVehicles() {
  const response = await api.get("/vehicles");
  return response.data.data;
}
