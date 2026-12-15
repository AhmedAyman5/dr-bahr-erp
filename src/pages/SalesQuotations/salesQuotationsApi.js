// All backend calls of the Sales Quotations pages (عروض أسعار البيع): list, form and details.
// Docs: ../backend/doc/week3/sales-quotations.txt + week3flow.txt (steps W3-3 … W3-5, §6.1, §7.1, §8, §9, §10).
// A quotation never touches stock or money. Its code (SQ-2026-000001), status and every total come from the server.
// The mirror of pages/PurchaseQuotations/purchaseQuotationsApi.js with customerId instead of supplierId.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { filledLineIndexes } from "../../utils/documentLines";
import { toMoneyNumber } from "../../utils/money";

const DECIMALS_4 = { maxDecimals: 4 };

// ─── Quotations ──────────────────────────────────────────────────────────────────────────────────────────────

// One page of quotations, newest quotationDate first → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// quotationDate is a DATE-ONLY column: dateFrom / dateTo are sent as the plain "YYYY-MM-DD" (both inclusive).
// Items: the header + customer / branch / warehouse + _count.lines + isExpired (NO lines).
export async function getSalesQuotations({ page, pageSize, search, customerId, branchId, status, dateFrom, dateTo }) {
  const response = await api.get("/sales-quotations", {
    params: { page, pageSize, search, customerId, branchId, status, dateFrom, dateTo },
  });
  return response.data.data;
}

// One quotation with its lines (product, itemUnit, unitFactor), createdByUser / modifiedByUser, isExpired.
export async function getSalesQuotation(id) {
  const response = await api.get(`/sales-quotations/${id}`);
  return response.data.data;
}

// One line of the form → the line body. Only the chosen line discount is sent, and only when filled
// (both → 400). price → unitPrice. taxPercent ALWAYS (Week 9: the line's rate, a number). Never lineTotal /
// unitFactor / priceAuto (screen only).
function toLineBody(line) {
  const body = {
    productId: line.productId,
    itemUnitId: line.itemUnitId,
    quantity: toMoneyNumber(line.quantity, DECIMALS_4),
    unitPrice: toMoneyNumber(line.price, DECIMALS_4),
    taxPercent: toMoneyNumber(line.taxPercent),
  };
  if (line.discount.trim() !== "") {
    if (line.discountType === "percent") body.discountPercent = toMoneyNumber(line.discount);
    else body.discountValue = toMoneyNumber(line.discount, DECIMALS_4);
  }
  const notes = line.notes.trim();
  if (notes) body.notes = notes;
  return body;
}

// The form → the body of POST (isEdit false) and PATCH (isEdit true). ONE builder for both.
// - validUntil / warehouseId / notes: optional → left out on create when empty, null on edit when emptied.
// - The header discount: BOTH fields always (percent mode → { X, 0 }, amount mode → { 0, Y }, none → { 0, 0 }).
// - lines: ALWAYS the full list (on edit too: "lines" REPLACES all the lines). Empty rows are dropped.
// - Never code, status, totals, unitFactor, lineTotal, createdBy, the price level (فئة السعر) or priceAuto.
// - Never the header taxPercent (Week 9): the rate is on every line (a null header from an answer → 400).
function toQuotationBody(form, isEdit) {
  const discount = toMoneyNumber(form.discount);
  return {
    quotationDate: form.quotationDate,
    validUntil: optionalField(form.validUntil, isEdit),
    customerId: form.customerId,
    branchId: form.branchId,
    warehouseId: optionalField(form.warehouseId, isEdit),
    discountPercent: form.discountType === "percent" ? discount : 0,
    discountValue: form.discountType === "amount" ? discount : 0,
    notes: optionalField(form.notes, isEdit),
    lines: filledLineIndexes(form.lines).map((index) => toLineBody(form.lines[index])),
  };
}

export async function createSalesQuotation(form) {
  const response = await api.post("/sales-quotations", toQuotationBody(form, false));
  return response.data.data;
}

export async function updateSalesQuotation(id, form) {
  const response = await api.patch(`/sales-quotations/${id}`, toQuotationBody(form, true));
  return response.data.data;
}

export async function deleteSalesQuotation(id) {
  await api.delete(`/sales-quotations/${id}`);
}

// status: "SENT" (from DRAFT), "ACCEPTED" or "REJECTED" (from SENT). Returns the updated quotation.
export async function changeSalesQuotationStatus(id, status) {
  const response = await api.patch(`/sales-quotations/${id}/status`, { status });
  return response.data.data;
}

// ACCEPTED → a DRAFT sales invoice. form = { paymentType, invoiceDate, warehouseId }.
// warehouseId is sent only when the quotation has none (needsWarehouse).
// Returns { quotation (CONVERTED), invoice (DRAFT, with its SI code) }.
export async function convertSalesQuotation(id, form, needsWarehouse) {
  const body = { paymentType: form.paymentType, invoiceDate: form.invoiceDate };
  if (needsWarehouse) body.warehouseId = form.warehouseId;
  const response = await api.post(`/sales-quotations/${id}/convert-to-invoice`, body);
  return response.data.data;
}

// The invoice a quotation became (details page: its code + status). 404 when that invoice is gone.
export async function getSalesInvoice(id) {
  const response = await api.get(`/sales-invoices/${id}`);
  return response.data.data;
}

// ─── Lists for the form, the filters and the convert modal (plain arrays) ─────────────────────────────────────

// One customer (details page, only with customers.view): its phone / address / tax number on the printed quotation.
export async function getCustomer(id) {
  const response = await api.get(`/customer/${id}`);
  return response.data.data;
}

// All currencies (one has isDefault: true): a quotation is in the default one (the printed symbol + the amount in
// words).
export async function getCurrencies() {
  const response = await api.get("/currency");
  return response.data.data;
}

export async function getCustomers() {
  const response = await api.get("/customer");
  return response.data.data;
}

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// All warehouses; the pages keep the chosen branch's ones (each has branchId).
export async function getInventories() {
  const response = await api.get("/inventory");
  return response.data.data;
}

// All products (STOCK and SERVICE: both are allowed on quotations), with primaryItemUnit and the 3 prices
// (retailPrice / wholesalePrice / bulkWholesalePrice: the فئة السعر suggestion, utils/salesPrices.js).
export async function getProducts() {
  const response = await api.get("/products");
  return response.data.data;
}

// The unit dropdown of a line: primary unit first (isPrimary, id null, factor "1", the product's retailPrice),
// then the product's units (factor, retailPrice or null).
export async function getProductUnits(productId) {
  const response = await api.get(`/products/${productId}/units`);
  return response.data.data;
}

// The scan box above the lines (مسح باركود, Week 5, products.txt section 6): GET /products/barcode/:barcode →
// { product, unit (null = the primary unit), factor }. 404 = an unknown barcode.
export async function getProductByBarcode(barcode) {
  const response = await api.get(`/products/barcode/${encodeURIComponent(barcode)}`);
  return response.data.data;
}
