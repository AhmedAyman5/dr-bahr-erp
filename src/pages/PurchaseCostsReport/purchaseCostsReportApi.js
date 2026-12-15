// All backend calls of تقرير مصاريف الشراء (/reports/purchase-costs). Docs: ../backend/doc/week10/purchase-costs.txt
// (GET /purchase-costs/summary), FRONTEND_WEEK10_READ_FIRST PART 4, week10flow W10-10.
// Read only (purchase-costs.view), no pagination, branch-scoped by the server (a user without branches.all sends no
// branchId: the server uses his branch). Empty filters are LEFT OUT.
import api from "../../services/api";

// The filter lists: the FULL lists, for names (a deleted supplier is still accepted by the report).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// suppliers.view only (else the «مورد البضاعة» filter is hidden).
export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}

// GET /purchase-costs/summary?dateFrom&dateTo (costDate, plain days)&branchId&supplierId
// supplierId = the supplier of the GOODS (the purchase invoice's supplier), NOT the payee of the list's filter.
// Only POSTED purchase costs count. → { count, totalAmount, stockCost?, cogsCost? (cost.view only: ABSENT otherwise),
//   byType: [{ type, amount }] (the enum order, only the types with an amount),
//   byInvoice: [{ purchaseInvoiceId, code, supplierName, amount }] (by code) } — every amount a 2-decimal string.
export async function getPurchaseCostsSummary({ dateFrom, dateTo, branchId, supplierId }) {
  const params = {};
  if (dateFrom) params.dateFrom = dateFrom;
  if (dateTo) params.dateTo = dateTo;
  if (branchId) params.branchId = branchId;
  if (supplierId) params.supplierId = supplierId;
  const response = await api.get("/purchase-costs/summary", { params });
  return response.data.data;
}
