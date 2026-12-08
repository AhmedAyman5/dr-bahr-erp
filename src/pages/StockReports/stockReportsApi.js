// All backend calls of تقارير المخزن (/reports/stock). Docs: ../backend/doc/week6/reports.txt sections 4 - 6,
// FRONTEND_WEEK6_READ_FIRST PART 4. Read only (reports.stock; branch-scoped by the server).
// No period: the three reports read the stock AS IT IS NOW. Empty filters are left out of the query (an empty
// "?branchId=" is a 400). A scoped user's page sends no branchId (the server uses his branch).
import api from "../../services/api";

// The filter lists (any logged-in user): the FULL lists, for names.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

export async function getWarehouses() {
  const response = await api.get("/inventory");
  return response.data.data;
}

export async function getCategories() {
  const response = await api.get("/categories");
  return response.data.data;
}

// GET /reports/stock-value?branchId&warehouseId&categoryId
// → { rows: [{ warehouseId, warehouseName, branchId, productId, productCode, productName, categoryName, quantity,
//              avgCost 🔒, stockValue 🔒 }], warehouses: [{ warehouseId, warehouseName, stockValue 🔒 }],
//     totals: { stockValue 🔒 } } (🔒 absent without cost.view: totals = {}). Rows by warehouse name, product code.
export async function getStockValue({ branchId, warehouseId, categoryId }) {
  const params = {};
  if (branchId) params.branchId = branchId;
  if (warehouseId) params.warehouseId = warehouseId;
  if (categoryId) params.categoryId = categoryId;
  const response = await api.get("/reports/stock-value", { params });
  return response.data.data;
}

// GET /reports/reorder?branchId&warehouseId
// → { rows: [{ warehouseId, warehouseName, productId, productCode, productName, quantity, reorderLimit, shortage }],
//     count } (largest shortage first; no cost key).
export async function getReorder({ branchId, warehouseId }) {
  const params = {};
  if (branchId) params.branchId = branchId;
  if (warehouseId) params.warehouseId = warehouseId;
  const response = await api.get("/reports/reorder", { params });
  return response.data.data;
}

// GET /reports/expiry?days&branchId (days: a whole number 1 - 365)
// → { estimated: true, days, asOf: "2026-12-07", rows: [{ productId, productCode, productName, expiryDate, daysLeft,
//     estimatedQuantity }], unknownExpiry: [{ productId, productName, quantity }] }.
export async function getExpiry({ days, branchId }) {
  const params = { days: Number(days) };
  if (branchId) params.branchId = branchId;
  const response = await api.get("/reports/expiry", { params });
  return response.data.data;
}
