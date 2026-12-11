// All backend calls of the scrap note pages (أذون الهالك, SW): list, form and details.
// Docs: ../backend/doc/week8/scrap-notes.txt + week8flow.txt (W8-16 … W8-18, §6.2, §8).
// Goods that leave a warehouse for good (broken, expired, lost …), in ONE warehouse (the damaged one included).
// Posting takes every line OUT at the warehouse's average cost (unitCost / totalCost saved per line) and writes the
// entry 5103 الهالك والتالف debit / 1104 المخزون credit; cancelling brings them back at the same cost.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { filledLineIndexes } from "../../utils/documentLines";
import { toMoneyNumber } from "../../utils/money";

const DECIMALS_4 = { maxDecimals: 4 };

// One page of scrap notes, newest scrapDate first → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// scrapDate is a DATE-ONLY column: dateFrom / dateTo are the plain "YYYY-MM-DD" (both inclusive). productId / reason /
// supplierId look at the lines (a note is listed when ONE line matches them all). No search on this list.
// Items: the header + branch, warehouse { id, name, isDamaged }, journalEntry, _count.lines (NO lines).
export async function getScrapNotes({
  page,
  pageSize,
  status,
  branchId,
  warehouseId,
  productId,
  reason,
  supplierId,
  dateFrom,
  dateTo,
}) {
  const response = await api.get("/scrap-notes", {
    params: { page, pageSize, status, branchId, warehouseId, productId, reason, supplierId, dateFrom, dateTo },
  });
  return response.data.data;
}

// One note with its lines (product, itemUnit, supplier, baseQuantity; unitCost / totalCost once posted, ABSENT without
// cost.view) and the users. Another branch's (scoped user) = 404.
export async function getScrapNote(id) {
  const response = await api.get(`/scrap-notes/${id}`);
  return response.data.data;
}

// One line of the form → the line body: product, unit, quantity, reason; supplier / notes only when filled
// (PATCH replaces the lines, so a line left without them simply has none). Never a cost or baseQuantity.
function toLineBody(line) {
  const body = {
    productId: line.productId,
    itemUnitId: line.itemUnitId,
    quantity: toMoneyNumber(line.quantity, DECIMALS_4),
    reason: line.reason,
  };
  if (line.supplierId) body.supplierId = line.supplierId;
  const notes = line.notes.trim();
  if (notes) body.notes = notes;
  return body;
}

// The form → the body of POST (isEdit false) and PATCH (isEdit true). ONE builder for both.
// - notes: optional → left out on create when empty, null on edit when emptied.
// - lines: ALWAYS the full list (PATCH "lines" REPLACES them all). Empty rows are dropped.
// - Never branchId (the server takes the warehouse's: 400), code, status or costs.
function toNoteBody(form, isEdit) {
  return {
    scrapDate: form.scrapDate,
    warehouseId: form.warehouseId,
    notes: optionalField(form.notes, isEdit),
    lines: filledLineIndexes(form.lines).map((index) => toLineBody(form.lines[index])),
  };
}

export async function createScrapNote(form) {
  const response = await api.post("/scrap-notes", toNoteBody(form, false));
  return response.data.data;
}

export async function updateScrapNote(id, form) {
  const response = await api.patch(`/scrap-notes/${id}`, toNoteBody(form, true));
  return response.data.data;
}

// DRAFT only.
export async function deleteScrapNote(id) {
  await api.delete(`/scrap-notes/${id}`);
}

// ترحيل (DRAFT → POSTED). Not enough in the warehouse → 400 INSUFFICIENT_STOCK lines.N.quantity (stays DRAFT).
export async function postScrapNote(id) {
  const response = await api.post(`/scrap-notes/${id}/post`);
  return response.data.data;
}

// إلغاء (POSTED → CANCELLED): the pieces come back at the same cost.
export async function cancelScrapNote(id) {
  const response = await api.post(`/scrap-notes/${id}/cancel`);
  return response.data.data;
}

// The stock of one warehouse (pieces + the average cost): the "المتاح في المخزن" hint and a DRAFT's alert.
// 404 when the warehouse was deleted.
export async function getWarehouseStock(warehouseId) {
  const response = await api.get(`/product-inventory/inventory/${warehouseId}`);
  return response.data.data;
}

// ─── Lists for the form and the filters (plain arrays, week8flow §8) ─────────────────────────────────────────

// Every warehouse (the damaged ones too: isDamaged), each with branchId.
export async function getInventories() {
  const response = await api.get("/inventory");
  return response.data.data;
}

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// All products with primaryItemUnit (products.view); the form offers only the STOCK ones.
export async function getProducts() {
  const response = await api.get("/products");
  return response.data.data;
}

// The unit dropdown of a line: primary unit first (isPrimary, factor "1"), then the product's units.
export async function getProductUnits(productId) {
  const response = await api.get(`/products/${productId}/units`);
  return response.data.data;
}

// «المورد المسؤول» (suppliers.view): only for the reports, his balance never changes.
export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}
