// All backend calls of the trade reports (/reports/sales and /reports/purchases). Docs:
// ../backend/doc/week6/reports.txt sections 2) and 3), FRONTEND_WEEK6_READ_FIRST PART 3, week6flow section 8.
// Read only (reports.sales / reports.purchases; branch-scoped by the server). Every param is named one by one and an
// EMPTY value is LEFT OUT (an empty "?branchId=" is a 400). A scoped user's page sends no branchId (his filters keep
// it empty: the server uses his branch).
import api from "../../services/api";

// ---------- The filter lists (week6flow section 8): the page asks only for the ones the user may read ----------

// Any logged-in user.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// Any logged-in user.
export async function getCategories() {
  const response = await api.get("/categories");
  return response.data.data;
}

// products.view
export async function getProducts() {
  const response = await api.get("/products");
  return response.data.data;
}

// customers.view (sales)
export async function getCustomers() {
  const response = await api.get("/customer");
  return response.data.data;
}

// suppliers.view (purchases)
export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}

// users.manage (sales: the المستخدم filter)
export async function getUsers() {
  const response = await api.get("/users");
  return response.data.data;
}

// ---------- The report ----------

// kind = TRADE_REPORT_KINDS.sales | .purchases (tradeReportKinds.js). filters = the page's { groupBy, dateFrom,
// dateTo, branchId, partyId, productId, categoryId, userId } ("" = not set).
//   sales:     GET /reports/sales?groupBy&dateFrom&dateTo&branchId&customerId&productId&categoryId&userId
//   purchases: GET /reports/purchases?groupBy&dateFrom&dateTo&branchId&supplierId&productId&categoryId
//              (customerId / userId would be a 400 there)
// → { filters, rows: [{ key, code, name, invoicesCount, returnsCount, quantity? (product / category only),
//       salesAmount | purchasesAmount, returnsAmount, netSales | netPurchases, taxValue, totalWithTax,
//       totalCost 🔒, grossProfit 🔒, grossMargin 🔒 (sales only, absent without cost.view) }],
//     totals: { the same keys, never quantity } }. Every amount is a string with 2 decimals.
export async function getTradeReport(kind, filters) {
  const params = { groupBy: filters.groupBy };
  if (filters.dateFrom) params.dateFrom = filters.dateFrom;
  if (filters.dateTo) params.dateTo = filters.dateTo;
  if (filters.branchId) params.branchId = filters.branchId;
  if (filters.partyId) params[kind.party.param] = filters.partyId;
  if (filters.productId) params.productId = filters.productId;
  if (filters.categoryId) params.categoryId = filters.categoryId;
  if (kind.hasUserFilter && filters.userId) params.userId = filters.userId;
  const response = await api.get(kind.endpoint, { params });
  return response.data.data;
}
