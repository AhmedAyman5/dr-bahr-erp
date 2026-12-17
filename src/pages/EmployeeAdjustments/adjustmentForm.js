// Plain helpers of the bonus / penalty form (no React, no API): starting values, the checks, the server errors.
import { getErrorMessage } from "../../utils/errors";
import { currentMonth } from "../../utils/dates";

export const MAX_REASON = 250;
export const MONTH_LOCKED = "رواتب الشهر ده اتصرفت للفرع: الغي المسير الأول";
const ONE_OF = "اكتب مبلغ أو عدد أيام، واحد منهم بس";
const AMOUNT_ERROR = "المبلغ أكبر من صفر، برقمين عشريين بالكتير";
const DAYS_ERROR = "عدد الأيام أكبر من صفر ولحد 999.99، برقمين عشريين بالكتير";

// A new adjustment: this month, a bonus, an amount. Edit: the saved values ("200" → "200", "1.50" → "1.5").
export function getInitialForm(adjustment) {
  if (!adjustment) return { employeeId: "", month: currentMonth(), type: "BONUS", mode: "amount", value: "", reason: "" };
  const byDays = adjustment.days !== null && adjustment.days !== undefined;
  return {
    employeeId: adjustment.employeeId,
    month: adjustment.month,
    type: adjustment.type,
    mode: byDays ? "days" : "amount",
    value: String(Number(byDays ? adjustment.days : adjustment.amount)),
    reason: adjustment.reason ?? "",
  };
}

export function isFormDirty(form, initial) {
  return Object.keys(initial).some((key) => form[key] !== initial[key]);
}

export function validateForm(form) {
  const errors = {};
  if (!form.employeeId) errors.employeeId = "اختار الموظف";
  if (!form.month) errors.month = "اختار الشهر";
  const text = form.value.trim();
  const number = Number(text);
  if (!/^\d+(\.\d{1,2})?$/.test(text) || number <= 0 || (form.mode === "days" && number > 999.99)) {
    errors.value = form.mode === "days" ? DAYS_ERROR : AMOUNT_ERROR;
  }
  if (!form.reason.trim()) errors.reason = "اكتب السبب";
  return errors;
}

// The month lock (hr.txt C, decision 10): 400 BAD_REQUEST field "month" "The payroll of 2026-11 for this branch is
// POSTED: cancel it first" (a stable message, CLAUDE.md §3 rule 9).
export function isMonthLocked(err) {
  const { code, field, message } = err.response?.data || {};
  return code === "BAD_REQUEST" && field === "month" && String(message).includes("POSTED");
}

// The locked month named by that stable message ("The payroll of 2026-11 …"): an edit may move an adjustment INTO or
// OUT OF a locked month, so the form's month is only the fallback.
export function lockedMonthOf(err, fallback) {
  const match = /\d{4}-\d{2}/.exec(String(err.response?.data?.message ?? ""));
  return match ? match[0] : fallback;
}

// «افتح المسير» of a month lock: the POSTED payroll of the employee's branch and that month (the payrolls list reads
// the query). "" without a branch.
export function lockedPayrollPath(branchId, month) {
  if (!branchId || !month) return "";
  return `/payrolls?${new URLSearchParams({ branchId, month, status: "POSTED" })}`;
}

const FIELD_ERRORS = {
  "BAD_REQUEST:amount": ["value", ONE_OF],
  "BAD_REQUEST:days": ["value", ONE_OF],
  "VALIDATION_FAILED:amount": ["value", AMOUNT_ERROR],
  "VALIDATION_FAILED:days": ["value", DAYS_ERROR],
  "VALIDATION_FAILED:reason": ["reason", `اكتب السبب (${MAX_REASON} حرف بالكتير)`],
  "VALIDATION_FAILED:month": ["month", "اختار الشهر"],
  "DOES_NOT_EXIST:employeeId": ["employeeId", "الموظف غير موجود أو محذوف"],
  "FORBIDDEN:employeeId": ["employeeId", "الموظف ده مش في فرعك"],
};

// A save / delete error → { field, message, locked } (field null = the Alert; locked = the month lock).
export function getSaveError(err) {
  if (isMonthLocked(err)) return { field: "month", message: MONTH_LOCKED, locked: true };
  const { code, field } = err.response?.data || {};
  const found = FIELD_ERRORS[`${code}:${field}`];
  if (found) return { field: found[0], message: found[1] };
  if (err.response?.status === 404) return { field: null, message: "المكافأة / الجزاء ده غير موجود أو اتمسح" };
  return { field: null, message: getErrorMessage(err) };
}
