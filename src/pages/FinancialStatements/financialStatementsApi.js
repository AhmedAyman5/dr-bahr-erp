// All backend calls of قائمة الدخل (/reports/income-statement) and الميزانية (/reports/balance-sheet). Docs:
// ../backend/doc/week6/accounting-reports.txt sections 1) and 2), FRONTEND_WEEK6_READ_FIRST PART 5, week6flow 7.1 + 11.8.
// Read only (reports.accounts; NOT branch-scoped: the whole company). Every param is named one by one and an EMPTY
// value is LEFT OUT (an empty "?branchId=" is a 400); includeZero is sent ONLY when true.
import api from "../../services/api";

// Any logged-in user: the الفرع filter of the income statement (a filter, not a scope).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// GET /reports/income-statement?dateFrom&dateTo&branchId&includeZero
// → { dateFrom, dateTo, branchId,
//     revenue / costOfSales / operatingExpenses: { accounts: [{ accountId, code, name, amount }], total },
//     grossIncome, netProfit }  (every amount a 2-decimal string with its sign: 4102 is "-171.00")
export async function getIncomeStatement({ dateFrom, dateTo, branchId, includeZero }) {
  const params = {};
  if (dateFrom) params.dateFrom = dateFrom;
  if (dateTo) params.dateTo = dateTo;
  if (branchId) params.branchId = branchId;
  if (includeZero) params.includeZero = "true";
  const response = await api.get("/reports/income-statement", { params });
  return response.data.data;
}

// GET /reports/balance-sheet?asOf&includeZero (the page always sends asOf)
// → { asOf, assets: { accounts, total }, liabilities: { accounts, total },
//     equity: { accounts, retainedEarnings, currentYearProfit, total }, totalLiabilitiesAndEquity, balanced }
export async function getBalanceSheet({ asOf, includeZero }) {
  const params = {};
  if (asOf) params.asOf = asOf;
  if (includeZero) params.includeZero = "true";
  const response = await api.get("/reports/balance-sheet", { params });
  return response.data.data;
}
