// Plain helpers of قائمة الدخل and الميزانية (no React, no API): the starting filters, the ledger link of an account,
// the print / Excel lines and the Excel rows. Every number is the server's string: nothing is summed or recomputed
// here (the totals, مجمل الربح, صافي الربح and the profit rows all come from the answer).
import { dayToText, monthStartDay, todayDay } from "../../utils/dates";

export const INCOME_TITLE = "قائمة الدخل";
export const BALANCE_TITLE = "الميزانية";
export const INCLUDE_ZERO_LABEL = "إظهار الحسابات بدون حركة";
// The two profit rows of حقوق الملكية (no account behind them: no link).
export const RETAINED_LABEL = "أرباح مرحلة (السنين اللي فاتت)";
export const CURRENT_PROFIT_LABEL = "ربح السنة الحالية";

// قائمة الدخل starts on the CURRENT month (its 1st → today), every branch, without the empty accounts.
export function defaultIncomeFilters() {
  const today = todayDay();
  return { dateFrom: monthStartDay(today), dateTo: today, branchId: "", includeZero: false };
}

// The ledger of an account with the report's own filters (only the ones that are set):
// /accounts/acc-4101/ledger?dateFrom=2026-11-01&dateTo=2026-11-30(&branchId=…)
export function ledgerPath(accountId, { dateFrom, dateTo, branchId } = {}) {
  const params = new URLSearchParams();
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  if (branchId) params.set("branchId", branchId);
  const query = params.toString();
  return `/accounts/${accountId}/ledger${query ? `?${query}` : ""}`;
}

// The server's netProfit keeps its minus: below 0 it is a loss.
export function isLoss(netProfit) {
  return Number(netProfit) < 0;
}

export function netProfitLabel(netProfit) {
  return isLoss(netProfit) ? "صافي الخسارة" : "صافي الربح";
}

export function periodLine({ dateFrom, dateTo }) {
  if (dateFrom && dateTo) return `الفترة: من ${dayToText(dateFrom)} إلى ${dayToText(dateTo)}`;
  if (dateFrom) return `الفترة: من ${dayToText(dateFrom)}`;
  if (dateTo) return `الفترة: حتى ${dayToText(dateTo)}`;
  return "الفترة: كل الفترات";
}

// ["الفترة: …", "الفرع: …"(, "بما فيها الحسابات بدون حركة")]
export function incomeLines(branches, filters) {
  const branchName = filters.branchId
    ? (branches.find((branch) => branch.id === filters.branchId)?.name ?? "-")
    : "كل الفروع";
  const lines = [periodLine(filters), `الفرع: ${branchName}`];
  if (filters.includeZero) lines.push("بما فيها الحسابات بدون حركة");
  return lines;
}

// ["في تاريخ: 07/12/2026"(, "بما فيها الحسابات بدون حركة")]
export function balanceLines(filters) {
  const lines = [`في تاريخ: ${dayToText(filters.asOf)}`];
  if (filters.includeZero) lines.push("بما فيها الحسابات بدون حركة");
  return lines;
}

// ---------- Excel: القسم · الكود · الحساب · المبلغ (the total rows bold) ----------

export const EXCEL_COLUMNS = [
  { header: "القسم", type: "text", width: 18, value: (row) => row.section },
  { header: "الكود", type: "text", width: 10, value: (row) => row.code },
  { header: "الحساب", type: "text", width: 36, value: (row) => row.name },
  { header: "المبلغ", type: "money", width: 18, value: (row) => row.amount },
];

// One section: a row per account, then its total (subtotal style).
function sectionRows(title, section, totalLabel) {
  return [
    ...section.accounts.map((account) => ({ section: title, code: account.code, name: account.name, amount: account.amount })),
    { section: title, name: totalLabel, amount: section.total, style: "subtotal" },
  ];
}

export function incomeExcelRows(data) {
  return [
    ...sectionRows("الإيرادات", data.revenue, "إجمالي الإيرادات"),
    ...sectionRows("تكلفة المبيعات", data.costOfSales, "إجمالي تكلفة المبيعات"),
    { name: "مجمل الربح", amount: data.grossIncome, style: "total" },
    ...sectionRows("المصروفات", data.operatingExpenses, "إجمالي المصروفات"),
    { name: netProfitLabel(data.netProfit), amount: data.netProfit, style: "total" },
  ];
}

export function balanceExcelRows(data) {
  const { equity } = data;
  return [
    ...sectionRows("الأصول", data.assets, "إجمالي الأصول"),
    ...sectionRows("الخصوم", data.liabilities, "إجمالي الخصوم"),
    ...equity.accounts.map((account) => ({
      section: "حقوق الملكية",
      code: account.code,
      name: account.name,
      amount: account.amount,
    })),
    { section: "حقوق الملكية", name: RETAINED_LABEL, amount: equity.retainedEarnings },
    { section: "حقوق الملكية", name: CURRENT_PROFIT_LABEL, amount: equity.currentYearProfit },
    { section: "حقوق الملكية", name: "إجمالي حقوق الملكية", amount: equity.total, style: "subtotal" },
    { name: "إجمالي الخصوم وحقوق الملكية", amount: data.totalLiabilitiesAndEquity, style: "total" },
    { name: `الميزانية متوازنة: ${data.balanced ? "نعم" : "لا"}` },
  ];
}
