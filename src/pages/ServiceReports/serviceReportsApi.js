// All backend calls of تقارير الهالك والصيانة (/reports/service). Docs: ../backend/doc/week8/service-reports.txt,
// FRONTEND_WEEK8_READ_FIRST PART 4, week8flow W8-19 / W8-20. Read only (reports.service), no pagination, branch-scoped
// by the server (a user without branches.all sends no branchId: the server uses his branch). Empty filters are left
// out. Quantities / money / rates = strings, counts / days = numbers, null = «—». Without cost.view every
// "totalCost" key is ABSENT.
import api from "../../services/api";

// The filter lists: the FULL lists, for names (a deleted product / supplier / technician is still accepted).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

export async function getCategories() {
  const response = await api.get("/categories");
  return response.data.data;
}

// products.view
export async function getProducts() {
  const response = await api.get("/products");
  return response.data.data;
}

// suppliers.view
export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}

// employees.view or users.manage
export async function getEmployees() {
  const response = await api.get("/employees");
  return response.data.data;
}

function withoutEmpty(values) {
  const params = {};
  for (const [key, value] of Object.entries(values)) {
    if (value) params[key] = value;
  }
  return params;
}

// GET /reports/scrap-rate?dateFrom&dateTo (REQUIRED)&branchId&categoryId&productId&supplierId
// → { rows: [{ productId, code, name, unitName, soldQty, damagedReturnQty, scrapQty, scrapRate | null,
//     maintenanceCount, warrantyCount, totalCost? }], totals: {…the same keys}, byReason: [{ reason, quantity,
//     totalCost? }], bySupplier: [{ supplierId, name, quantity, totalCost? }] }
export async function getScrapRate({ dateFrom, dateTo, branchId, categoryId, productId, supplierId }) {
  const params = withoutEmpty({ dateFrom, dateTo, branchId, categoryId, productId, supplierId });
  const response = await api.get("/reports/scrap-rate", { params });
  return response.data.data;
}

// GET /reports/maintenance?dateFrom&dateTo (optional)&branchId&technicianId
// → { received, delivered, cancelled, underWarranty, byStatus: {5 keys}, byResult: {5 keys}, open: [{ id, code,
//     customer, product, status, receivedDate, expectedDate | null, daysOpen, late }], avgDaysToDeliver | null,
//     warranty: { orders, totalCost? }, chargedNet }
export async function getMaintenanceReport({ dateFrom, dateTo, branchId, technicianId }) {
  const params = withoutEmpty({ dateFrom, dateTo, branchId, technicianId });
  const response = await api.get("/reports/maintenance", { params });
  return response.data.data;
}
