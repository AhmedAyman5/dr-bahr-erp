// Plain helpers of the stock reports' filters (no React, no API): the starting filters, the days check of the expiry
// tab and the print / Excel lines of each tab.
import { scopeFilterLines } from "../../utils/reports";

// days = the value SENT (a valid whole number 1 - 365); daysText = what is typed (applied 400 ms later when valid).
export const DEFAULT_DAYS = "30";
export const NO_FILTERS = { branchId: "", warehouseId: "", categoryId: "", days: DEFAULT_DAYS, daysText: DEFAULT_DAYS };

export const DAYS_ERROR = "عدد الأيام لازم يكون رقم صحيح من 1 لـ 365";

// Is the report on screen and up to date (the print / Excel buttons may run)?
export function isReportReady(report, noBranch) {
  return !noBranch && Boolean(report.data) && !report.loading && !report.error;
}

// Is there an answer on screen (maybe dimmed while a filter loads) to sum up above the table?
export function hasReport(report, noBranch) {
  return !noBranch && Boolean(report.data) && !report.error;
}

// "30" → true; "0", "400", "abc", "1.5", "" → false.
export function isValidDays(text) {
  const trimmed = String(text ?? "").trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const days = Number(trimmed);
  return days >= 1 && days <= 365;
}

// The scope (+ category) lines of the value tab: "الفرع: …", "المخزن: …", "التصنيف: …".
export function valueLines(user, lists, filters) {
  const category = lists.categories.find((item) => item.id === filters.categoryId);
  return [
    ...scopeFilterLines(user, { ...lists, value: filters, showWarehouse: true }),
    `التصنيف: ${filters.categoryId ? (category?.name ?? "-") : "كل التصنيفات"}`,
  ];
}

export function reorderLines(user, lists, filters) {
  return scopeFilterLines(user, { ...lists, value: filters, showWarehouse: true });
}

export function expiryLines(user, lists, filters, days) {
  return [...scopeFilterLines(user, { ...lists, value: filters, showWarehouse: false }), `خلال ${days} يوم`];
}
