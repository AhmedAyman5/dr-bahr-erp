// All backend calls of the daily report (/reports/daily). Docs: ../backend/doc/week6/reports.txt section 1),
// FRONTEND_WEEK6_READ_FIRST PART 2, week6flow 7.1 + 11.4.
// Read only (reports.daily; branch-scoped by the server). Every param is named one by one and an EMPTY value is LEFT
// OUT (an empty "?branchId=" is a 400). A scoped user's page sends no branchId (the server uses his branch).
import api from "../../services/api";

// Any logged-in user: the الفرع filter (and the branch names of the print / Excel lines).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// GET /reports/daily?date&branchId. date = "YYYY-MM-DD" (always sent by the page, so print / Excel name the day);
// branchId "" = every branch (or his own for a scoped user).
// → { date, branch: { id, code, name } | null,
//     sales: { cash, credit (+ paidAmount), returns: { count, amount, taxValue, totalWithTax }, net (no count) },
//     cash: [{ accountId, code, name, openingBalance, cashIn, cashOut, closingBalance,
//              lines: [{ entryCode, sourceType, sourceCode | null, description, cashIn, cashOut }] }],
//     profit: { netSales, totalCost 🔒, grossProfit 🔒, grossMargin 🔒 (absent without cost.view) },
//     newCredit: [{ id, code, customerName, netTotal, paidAmount, remainingAmount }],
//     documents: [{ type: SI | SR | PI | PR | RV | PV, id, code, createdBy, amount }] }
// Every amount is a string with 2 decimals, in the base currency.
export async function getDailyReport({ date, branchId }) {
  const params = {};
  if (date) params.date = date;
  if (branchId) params.branchId = branchId;
  const response = await api.get("/reports/daily", { params });
  return response.data.data;
}
