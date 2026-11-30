// All backend calls of the Stock Transfers pages (التحويلات المخزنية): list, form and details.
// Docs: ../backend/doc/week3/stock-transfers.txt + week3flow.txt (steps W3-15 … W3-17, §6.4, §8, §9, §10).
// ONE step: posting takes the lines OUT of "من مخزن" and puts them INTO "إلى مخزن" at the same moment, at the source's
// average cost; cancelling moves them back. No prices: the code (ST-2026-000001), status, unitCost and totalCost
// come from the server.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { filledLineIndexes } from "../../utils/documentLines";
import { toMoneyNumber } from "../../utils/money";

const DECIMALS_4 = { maxDecimals: 4 };

// ─── Transfers ────────────────────────────────────────────────────────────────────────────────────────────────

// One page of transfers, newest transferDate first → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// transferDate is a DATE-ONLY column: dateFrom / dateTo are sent as the plain "YYYY-MM-DD" (both inclusive).
// search = part of the code or the notes.
// Items: the header + fromWarehouse / toWarehouse ({ id, name, branch }) + _count.lines (NO lines).
export async function getStockTransfers({
  page,
  pageSize,
  search,
  fromWarehouseId,
  toWarehouseId,
  status,
  dateFrom,
  dateTo,
}) {
  const response = await api.get("/stock-transfers", {
    params: { page, pageSize, search, fromWarehouseId, toWarehouseId, status, dateFrom, dateTo },
  });
  return response.data.data;
}

// One transfer with its lines (product with itemType, itemUnit, unitFactor, baseQuantity, unitCost), the two
// warehouses (+ branch), the users and totalCost (0 while DRAFT).
export async function getStockTransfer(id) {
  const response = await api.get(`/stock-transfers/${id}`);
  return response.data.data;
}

// One line of the form → the line body: product, unit, quantity, notes only when filled.
// Never a price, unitCost, unitFactor or baseQuantity.
function toLineBody(line) {
  const body = {
    productId: line.productId,
    itemUnitId: line.itemUnitId,
    quantity: toMoneyNumber(line.quantity, DECIMALS_4),
  };
  const notes = line.notes.trim();
  if (notes) body.notes = notes;
  return body;
}

// The form → the body of POST (isEdit false) and PATCH (isEdit true). ONE builder for both.
// - notes: optional → left out on create when empty, null on edit when emptied.
// - lines: ALWAYS the full list (on edit too: "lines" REPLACES all the lines). Empty rows are dropped.
// - Never code, status, totalCost, unitCost, unitFactor, baseQuantity or user ids.
function toTransferBody(form, isEdit) {
  return {
    transferDate: form.transferDate,
    fromWarehouseId: form.fromWarehouseId,
    toWarehouseId: form.toWarehouseId,
    notes: optionalField(form.notes, isEdit),
    lines: filledLineIndexes(form.lines).map((index) => toLineBody(form.lines[index])),
  };
}

export async function createStockTransfer(form) {
  const response = await api.post("/stock-transfers", toTransferBody(form, false));
  return response.data.data;
}

export async function updateStockTransfer(id, form) {
  const response = await api.patch(`/stock-transfers/${id}`, toTransferBody(form, true));
  return response.data.data;
}

// DRAFT only.
export async function deleteStockTransfer(id) {
  await api.delete(`/stock-transfers/${id}`);
}

// ترحيل (DRAFT → POSTED): out of "من مخزن" and into "إلى مخزن" at the source's average cost. No body. Returns the
// posted transfer (unitCost per line, totalCost). Not enough stock in the source → 400 INSUFFICIENT_STOCK lines.N.
export async function postStockTransfer(id) {
  const response = await api.post(`/stock-transfers/${id}/post`);
  return response.data.data;
}

// إلغاء (POSTED → CANCELLED): the pieces leave "إلى مخزن" and come back into "من مخزن" at the same cost. No body.
// The destination no longer has them → 400 INSUFFICIENT_STOCK lines.N (nothing changes).
export async function cancelStockTransfer(id) {
  const response = await api.post(`/stock-transfers/${id}/cancel`);
  return response.data.data;
}

// The stock of one warehouse (product, quantity in pieces, costPrice = the average cost): the "المتاح في المخزن"
// hint of the form and the "not enough stock" alert of a DRAFT's details. 404 when the warehouse was deleted.
export async function getWarehouseStock(warehouseId) {
  const response = await api.get(`/product-inventory/inventory/${warehouseId}`);
  return response.data.data;
}

// ─── Lists for the form and the filters (plain arrays) ────────────────────────────────────────────────────────

// All warehouses of every branch (a transfer may go to another branch). Each has branchId only: the pages join it
// with getBranches() for "مخزن — فرع".
export async function getInventories() {
  const response = await api.get("/inventory");
  return response.data.data;
}

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// All currencies (one has isDefault: true): the details show the costs with the default symbol.
export async function getCurrencies() {
  const response = await api.get("/currency");
  return response.data.data;
}

// All products with primaryItemUnit; the form offers only the STOCK ones (SERVICE can't be transferred).
export async function getProducts() {
  const response = await api.get("/products");
  return response.data.data;
}

// The unit dropdown of a line: primary unit first (isPrimary, id null, factor "1"), then the product's units.
export async function getProductUnits(productId) {
  const response = await api.get(`/products/${productId}/units`);
  return response.data.data;
}
