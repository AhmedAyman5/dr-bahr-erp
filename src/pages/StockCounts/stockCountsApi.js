// All backend calls of the Stock Counts pages (الجرد): the list, the open / edit modals and the count sheet.
// Docs: ../backend/doc/week3/stock-counts.txt + week3flow.txt (steps W3-18 … W3-21, §6.5, §8, §10, §11.5).
// DRAFT → POSTED only (NO cancel: a mistake is fixed with a new count). The SERVER makes the lines when the count is
// opened (one per stock row of the warehouse, systemQuantity in pieces); the user only types countedQuantity.
// The code (SC-2026-000001), status, systemQuantity, difference and unitCost come from the server.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { toMoneyNumber } from "../../utils/money";

const DECIMALS_4 = { maxDecimals: 4 };

// ─── Counts ───────────────────────────────────────────────────────────────────────────────────────────────────

// One page of counts, newest countDate first → data = { items, meta }. NO search in the API.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// countDate is a DATE-ONLY column: dateFrom / dateTo are the plain "YYYY-MM-DD" (both inclusive).
// Items: the header + warehouse { id, name, branch } + _count.lines (NO lines).
export async function getStockCounts({ page, pageSize, warehouseId, status, dateFrom, dateTo }) {
  const response = await api.get("/stock-counts", {
    params: { page, pageSize, warehouseId, status, dateFrom, dateTo },
  });
  return response.data.data;
}

// The DRAFT counts of one warehouse (the "a draft is already open" note of the open modal): at most 5.
export async function getDraftCounts(warehouseId) {
  const response = await api.get("/stock-counts", {
    params: { warehouseId, status: "DRAFT", pageSize: 5 },
  });
  return response.data.data.items;
}

// One count with its lines (product { id, code, name }, systemQuantity, countedQuantity, difference, unitCost) in
// product-code order, the warehouse (+ branch) and the users.
export async function getStockCount(id) {
  const response = await api.get(`/stock-counts/${id}`);
  return response.data.data;
}

// فتح جرد: only the header (sending lines → 400; the server makes them). notes only when filled.
export async function openStockCount(form) {
  const body = { countDate: form.countDate, warehouseId: form.warehouseId };
  const notes = form.notes.trim();
  if (notes) body.notes = notes;
  const response = await api.post("/stock-counts", body);
  return response.data.data;
}

// The header of a DRAFT: countDate + notes (emptied → null clears it). NEVER warehouseId (→ 400).
export async function updateStockCount(id, form) {
  const response = await api.patch(`/stock-counts/${id}`, {
    countDate: form.countDate,
    notes: optionalField(form.notes, true),
  });
  return response.data.data;
}

// حفظ العد: only the changed lines. counts = [{ lineId, text }] — the typed text in pieces; empty → null (not
// counted, clears an earlier count). All or nothing: a wrong lineId saves nothing (400 lines.N.lineId).
export async function saveCountLines(id, counts) {
  const lines = counts.map(({ lineId, text }) => ({
    lineId,
    countedQuantity: text.trim() === "" ? null : toMoneyNumber(text, DECIMALS_4),
  }));
  const response = await api.patch(`/stock-counts/${id}/lines`, { lines });
  return response.data.data;
}

// DRAFT only.
export async function deleteStockCount(id) {
  await api.delete(`/stock-counts/${id}`);
}

// ترحيل (DRAFT → POSTED), FINAL. No body. Every counted line becomes the stock: one ADJUSTMENT (sourceType "SC") for
// counted − the balance NOW; uncounted lines are left alone. Nothing counted → 400 BAD_REQUEST field "lines".
export async function postStockCount(id) {
  const response = await api.post(`/stock-counts/${id}/post`);
  return response.data.data;
}

// ─── Lists (plain arrays) ─────────────────────────────────────────────────────────────────────────────────────

// All warehouses of every branch. Each has branchId only: joined with getBranches() for "مخزن — فرع".
export async function getInventories() {
  const response = await api.get("/inventory");
  return response.data.data;
}

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// All products with primaryItemUnit: the sheet shows the quantities with the primary unit's name ("146 قطعة").
export async function getProducts() {
  const response = await api.get("/products");
  return response.data.data;
}

// All currencies (one has isDefault: true): the POSTED sheet shows تكلفة القطعة with the default symbol.
export async function getCurrencies() {
  const response = await api.get("/currency");
  return response.data.data;
}
