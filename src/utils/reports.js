// The Arabic error of a Week 6 report (FRONTEND_WEEK6_READ_FIRST PART 1 "the shared rules"): the report texts first,
// then the usual getErrorMessage (code + field, utils/errorTexts.js).
//
// Usage:
//   const { data, error } = useLoadData(loadReport, deps, { errorMessage: getReportErrorMessage });
//   if (isNotFoundError(err)) reloadFilterLists();   // a 404 = a filter id that no longer exists
//
// - 403 FORBIDDEN, field null      → the role has no report permission.
// - 403 FORBIDDEN branchId / warehouseId → the Week 5 branch-scope texts (CODE_FIELD_AR).
// - 404 NOT_FOUND                  → an id in the QUERY (branch / warehouse / category …) deleted or never existed:
//                                    the page also reloads its filter lists.
// - 400 BAD_REQUEST dateTo, 400 VALIDATION_FAILED days / groupBy → CODE_FIELD_AR.
//
// Also: isReportReady / hasReport (what components/reports/ReportFrame shows) and scopeFilterLines (print / Excel).
// Used by pages/StockReports and pages/TradeReports.
import { getErrorMessage } from "./errors";
import { isBranchScoped } from "./permissions";

export const REPORT_FORBIDDEN_TEXT = "مش مسموحلك تشوف التقرير ده";
export const REPORT_NOT_FOUND_TEXT = "الاختيار ده في الفلاتر مش موجود (ممكن يكون اتحذف): غيّره وجرّب تاني";

export function getReportErrorMessage(error) {
  const status = error?.response?.status;
  const { code, field } = error?.response?.data || {};
  if (status === 403 && code === "FORBIDDEN" && !field) return REPORT_FORBIDDEN_TEXT;
  if (status === 404) return REPORT_NOT_FOUND_TEXT;
  return getErrorMessage(error);
}

// Is the report on screen and up to date (the print / Excel buttons may run)? report = hooks/useReport.
export function isReportReady(report, noBranch) {
  return !noBranch && Boolean(report.data) && !report.loading && !report.error;
}

// Is there an answer on screen (maybe dimmed while a filter loads) to sum up above the table?
export function hasReport(report, noBranch) {
  return !noBranch && Boolean(report.data) && !report.error;
}

// The print / Excel lines of ReportScopeFilters: ["الفرع: كل الفروع", "المخزن: مخزن العبور"]. A scoped user's branch is
// his own (the page sends no branchId for him). showWarehouse = the report has a warehouse filter.
export function scopeFilterLines(user, { branches, warehouses, value, showWarehouse }) {
  const branchId = isBranchScoped(user) ? user?.branchId : value.branchId;
  const branchName = branchId ? (branches.find((branch) => branch.id === branchId)?.name ?? "فرعك") : "كل الفروع";
  const lines = [`الفرع: ${branchName}`];
  if (showWarehouse) {
    const warehouseName = value.warehouseId
      ? (warehouses.find((warehouse) => warehouse.id === value.warehouseId)?.name ?? "-")
      : "كل المخازن";
    lines.push(`المخزن: ${warehouseName}`);
  }
  return lines;
}
