// Plain functions of the employee advance pages (no React, no API): starting values, the checks, the live plan line
// and the server errors. NOT named advanceForm.js (case-insensitive Windows + the lazy EmployeeAdvanceForm import).
// Docs: ../backend/doc/week11/hr.txt D + FRONTEND_WEEK11_READ_FIRST PART 2.
//
// The form object (money = the typed TEXT):
//   { advanceDate, employeeId, amount, installmentAmount, startMonth, cashAccountId, notes }
import { isVehicleCustody } from "../../utils/accounts";
import { currentMonth, toDay, todayDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { formatCount, formatMonth, formatNumber } from "../../utils/format";
import { validateMoney } from "../../utils/money";

export const NOTES_MAX = 500;
// Who may read GET /accounts/cash («اتصرفت من»).
export const CASH_LIST_KEYS = ["accounts.view", "receipt-vouchers.create", "payment-vouchers.create"];

export const ADVANCE_TEXTS = {
  installmentTooBig: "القسط ماينفعش يكون أكبر من السلفة",
  startTooEarly: "أول شهر خصم ماينفعش يكون قبل شهر السلفة",
  notCash: "اختار خزنة أو بنك",
  statusChanged: "حالة السلفة اتغيرت، حدّث الصفحة",
  installmentsTaken: "السلفة دي اتخصم منها أقساط: الغي مسيرات الرواتب دي الأول",
  otherBranch: "الموظف ده مش في فرعك",
};
const MONEY_ERROR = "المبلغ أكبر من صفر، برقمين عشريين بالكتير";

// «اتصرفت من» = the cash boxes and banks WITHOUT the vehicles' custodies.
export function advanceAccounts(cashAccounts) {
  return cashAccounts.filter((account) => !isVehicleCustody(account));
}

// Edit: the saved advance. New: today, this month, nothing else.
export function getInitialForm(advance) {
  if (advance) {
    return {
      advanceDate: toDay(advance.advanceDate),
      employeeId: advance.employeeId,
      amount: String(Number(advance.amount)),
      installmentAmount: String(Number(advance.installmentAmount)),
      startMonth: advance.startMonth,
      cashAccountId: advance.cashAccountId,
      notes: advance.notes ?? "",
    };
  }
  return {
    advanceDate: todayDay(),
    employeeId: "",
    amount: "",
    installmentAmount: "",
    startMonth: currentMonth(),
    cashAccountId: "",
    notes: "",
  };
}

export const FORM_FIELDS = ["advanceDate", "employeeId", "amount", "installmentAmount", "startMonth", "cashAccountId", "notes"];

export function isFormDirty(form, initialForm) {
  return FORM_FIELDS.some((field) => form[field] !== initialForm[field]);
}

function moneyError(text) {
  if (String(text ?? "").trim() === "") return "المبلغ مطلوب";
  return validateMoney(text) || Number(text) <= 0 ? MONEY_ERROR : "";
}

const toCents = (text) => Math.round(Number(text) * 100);

// invalidDate = DateInput's flag. → { ok, errors }
export function validateForm(form, invalidDate) {
  const errors = {};
  if (invalidDate) errors.advanceDate = "تاريخ غير صحيح";
  else if (!form.advanceDate) errors.advanceDate = "التاريخ مطلوب";
  if (!form.employeeId) errors.employeeId = "اختار الموظف";
  const amount = moneyError(form.amount);
  if (amount) errors.amount = amount;
  const installment = moneyError(form.installmentAmount);
  if (installment) errors.installmentAmount = installment;
  else if (!amount && toCents(form.installmentAmount) > toCents(form.amount)) {
    errors.installmentAmount = ADVANCE_TEXTS.installmentTooBig;
  }
  if (!form.startMonth) errors.startMonth = "اختار الشهر";
  else if (form.advanceDate && form.startMonth < form.advanceDate.slice(0, 7)) errors.startMonth = ADVANCE_TEXTS.startTooEarly;
  if (!form.cashAccountId) errors.cashAccountId = ADVANCE_TEXTS.notCash;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
  return { ok: Object.keys(errors).length === 0, errors };
}

// The plan in one line, in integer cents: "1,500 على 3 شهور، من نوفمبر 2026" (+ "، وآخر قسط 200" when the last
// one is smaller). "" while the numbers are not valid. The payroll takes min(installment, what is left) each month.
export function planText(amountText, installmentText, startMonth) {
  if (moneyError(amountText) || moneyError(installmentText) || !startMonth) return "";
  const amount = toCents(amountText);
  const installment = toCents(installmentText);
  if (installment > amount) return "";
  const months = Math.ceil(amount / installment);
  const last = amount - installment * (months - 1);
  const lastText = last !== installment ? `، وآخر قسط ${formatNumber(last / 100)}` : "";
  return `${formatNumber(amount / 100)} على ${formatCount(months, "شهر", "شهور")}، من ${formatMonth(startMonth)}${lastText}`;
}

// A choice that no longer exists (DOES_NOT_EXIST): what to clear (the lists are then loaded again).
export const CLEAR_ON_MISSING = { employeeId: { employeeId: "" }, cashAccountId: { cashAccountId: "" } };

const ERRORS = {
  "BAD_REQUEST:installmentAmount": ADVANCE_TEXTS.installmentTooBig,
  "BAD_REQUEST:startMonth": ADVANCE_TEXTS.startTooEarly,
  "BAD_REQUEST:cashAccountId": ADVANCE_TEXTS.notCash,
  "BAD_REQUEST:status": ADVANCE_TEXTS.installmentsTaken,
  "DOES_NOT_EXIST:employeeId": "الموظف غير موجود أو محذوف",
  "DOES_NOT_EXIST:cashAccountId": "الخزنة أو البنك مش موجود أو اتمسح",
  "FORBIDDEN:employeeId": ADVANCE_TEXTS.otherBranch,
  "VALIDATION_FAILED:amount": MONEY_ERROR,
  "VALIDATION_FAILED:installmentAmount": MONEY_ERROR,
  "VALIDATION_FAILED:startMonth": "اختار الشهر",
  "VALIDATION_FAILED:notes": `الملاحظات ${NOTES_MAX} حرف بالكتير`,
};

// The Arabic text of a save / action error. action = "save" | "delete" | "post" | "cancel".
export function getAdvanceErrorMessage(err, action = "save") {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS") return ADVANCE_TEXTS.statusChanged;
  if (code === "BAD_REQUEST" && field === "cashAccountId" && action === "post") {
    return "الحساب اللي اتصرفت منه مبقاش خزنة أو بنك: عدّل السلفة واختار حساب تاني";
  }
  if (err?.response?.status === 404) return "السلفة غير موجودة أو محذوفة";
  return ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}
