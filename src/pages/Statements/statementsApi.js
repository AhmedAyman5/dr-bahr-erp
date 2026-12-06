// All backend calls of the statement screens (كشف حساب عميل / مورد / حساب). Docs: ../backend/doc/week4/statements.txt
// Read only. The dates are plain days "YYYY-MM-DD" (the entry date is a date-only column); no pagination.
import api from "../../services/api";

// GET /customer/:id/statement | /supplier/:id/statement | /accounts/:id/ledger
// → { <recordKey>, openingBalance, lines, totalDebit, totalCredit, closingBalance } (every amount a 2-decimal string).
// Only the filters that are set are sent (an unknown or empty query param → 400); branchId only for the ledger.
export async function getStatement(config, id, { dateFrom, dateTo, branchId }) {
  const params = {};
  if (dateFrom) params.dateFrom = dateFrom;
  if (dateTo) params.dateTo = dateTo;
  if (config.hasBranchFilter && branchId) params.branchId = branchId;
  const response = await api.get(`${config.apiPath}/${id}/${config.apiAction}`, { params });
  return response.data.data;
}

// The الفرع filter of an account's ledger.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}
