// All backend calls of the Sales Invoices pages (فواتير البيع): list, form and details.
// Docs: ../backend/doc/week3/sales-invoices.txt + week3flow.txt (steps W3-6 … W3-9, §6.2, §7, §8, §9, §10).
// The mirror of pages/PurchaseInvoices/purchaseInvoicesApi.js with customerId instead of supplierId: posting takes
// the lines OUT of the warehouse, cancelling puts them back. Its code (SI-2026-000001), status, every total,
// paid / remaining and the costs (stockUnitCost, lineCost, totalCost, grossProfit) come from the server.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { filledLineIndexes } from "../../utils/documentLines";
import { toMoneyNumber } from "../../utils/money";

const DECIMALS_4 = { maxDecimals: 4 };

// ─── Invoices ─────────────────────────────────────────────────────────────────────────────────────────────────

// One page of invoices, newest invoiceDate first → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// invoiceDate is a DATE-ONLY column: dateFrom / dateTo are sent as the plain "YYYY-MM-DD" (both inclusive).
// search = part of the code, the customer name or the notes.
// Items: the header + customer / branch / warehouse / currency + _count.lines (NO lines, NO grossProfit).
export async function getSalesInvoices({
  page,
  pageSize,
  search,
  customerId,
  branchId,
  warehouseId,
  status,
  paymentType,
  dateFrom,
  dateTo,
}) {
  const response = await api.get("/sales-invoices", {
    params: { page, pageSize, search, customerId, branchId, warehouseId, status, paymentType, dateFrom, dateTo },
  });
  return response.data.data;
}

// One invoice with its lines (product with itemType, itemUnit, unitFactor, baseQuantity, stockUnitCost, lineCost),
// currency, the users, totalCost, grossProfit (null while DRAFT), convertedFromQuotation and salesReturns.
export async function getSalesInvoice(id) {
  const response = await api.get(`/sales-invoices/${id}`);
  return response.data.data;
}

// One line of the form → the line body. Only the chosen line discount is sent, and only when filled
// (both → 400). price → unitPrice. taxPercent ALWAYS (Week 9: the line's rate, a number). notes only when filled.
// Never lineTotal / unitFactor / baseQuantity / stockUnitCost / lineCost / priceAuto (screen only).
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
// defaultCurrencyId: the company's default currency (العملة الأساسية).
// - currencyId: always the chosen one. exchangeRate ONLY for another currency (the default is always 1:
//   another rate → 400; null → 400).
// - notes: optional → left out on create when empty, null on edit when emptied.
// - dueDate: آجل → optional like notes; نقدي → no due date (left out on create, null on edit clears it).
// - paidAmount ONLY for آجل (0 when empty). نقدي: the server sets paid = net itself.
// - The header discount: BOTH fields always (percent mode { X, 0 }, amount mode { 0, Y }, no discount { 0, 0 }).
// - lines: ALWAYS the full list (on edit too: "lines" REPLACES all the lines). Empty rows are dropped.
// - Never code, status, totals, remainingAmount, unitFactor, baseQuantity, lineTotal, the costs (stockUnitCost,
//   lineCost, totalCost, grossProfit), user ids, the price level (فئة السعر) or priceAuto.
// - Never the header taxPercent (Week 9): the rate is on every line (a null header from an answer → 400).
function toInvoiceBody(form, isEdit, defaultCurrencyId) {
  const discount = toMoneyNumber(form.discount);
  const isCredit = form.paymentType === "CREDIT";
  const body = {
    invoiceDate: form.invoiceDate,
    paymentType: form.paymentType,
    customerId: form.customerId,
    // نقدي counts as an empty due date: left out on create, null on edit (clears an old one).
    dueDate: optionalField(isCredit ? form.dueDate : "", isEdit),
    branchId: form.branchId,
    warehouseId: form.warehouseId,
    currencyId: form.currencyId,
    discountPercent: form.discountType === "percent" ? discount : 0,
    discountValue: form.discountType === "amount" ? discount : 0,
    notes: optionalField(form.notes, isEdit),
    lines: filledLineIndexes(form.lines).map((index) => toLineBody(form.lines[index])),
  };
  if (form.currencyId !== defaultCurrencyId) body.exchangeRate = toMoneyNumber(form.exchangeRate, DECIMALS_4);
  if (isCredit) body.paidAmount = toMoneyNumber(form.paidAmount);
  return body;
}

export async function createSalesInvoice(form, defaultCurrencyId) {
  const response = await api.post("/sales-invoices", toInvoiceBody(form, false, defaultCurrencyId));
  return response.data.data;
}

export async function updateSalesInvoice(id, form, defaultCurrencyId) {
  const response = await api.patch(`/sales-invoices/${id}`, toInvoiceBody(form, true, defaultCurrencyId));
  return response.data.data;
}

// DRAFT only. A draft made from a quotation: that quotation goes back to ACCEPTED (it can be converted again).
export async function deleteSalesInvoice(id) {
  await api.delete(`/sales-invoices/${id}`);
}

// ترحيل (DRAFT → POSTED): every STOCK line leaves the warehouse at the current average cost (saved on the line).
// No body. Returns the posted invoice (totalCost, grossProfit). Not enough stock → 400 INSUFFICIENT_STOCK lines.N.
export async function postSalesInvoice(id) {
  const response = await api.post(`/sales-invoices/${id}/post`);
  return response.data.data;
}

// إلغاء (POSTED → CANCELLED): the pieces come back at the cost they left with. No body. Returns the cancelled
// invoice. Refused (400 BAD_REQUEST status) while a POSTED sales return points to it.
export async function cancelSalesInvoice(id) {
  const response = await api.post(`/sales-invoices/${id}/cancel`);
  return response.data.data;
}

// The stock of one warehouse (product, quantity in pieces, costPrice = the average cost): the "المتاح في المخزن"
// hint of the form and the "not enough stock" alert of a DRAFT's details. 404 when the warehouse was deleted.
export async function getWarehouseStock(warehouseId) {
  const response = await api.get(`/product-inventory/inventory/${warehouseId}`);
  return response.data.data;
}

// ─── Lists for the form and the filters (plain arrays) ────────────────────────────────────────────────────────

// One customer, with its current "balance" and "creditLimit" (Week 4): the details' credit limit warning.
export async function getCustomer(id) {
  const response = await api.get(`/customer/${id}`);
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

// All warehouses; the form keeps the chosen branch's ones (each has branchId).
export async function getInventories() {
  const response = await api.get("/inventory");
  return response.data.data;
}

// All currencies (one has isDefault: true = العملة الأساسية).
export async function getCurrencies() {
  const response = await api.get("/currency");
  return response.data.data;
}

// All products (STOCK and SERVICE: both are allowed on sales invoices), with primaryItemUnit and the 3 prices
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

// Week 7 (FRONTEND_WEEK7_READ_FIRST 0.12): the vehicles (vehicles.view), only for their warehouseId: a sale / return
// on a van's warehouse puts its cash on the van's custody (a hint on the form). A plain array.
export async function getVehicles() {
  const response = await api.get("/vehicles");
  return response.data.data;
}
