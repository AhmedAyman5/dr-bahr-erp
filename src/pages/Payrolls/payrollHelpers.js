// Plain functions of the payroll pages (no React, no API): the texts, the «مسير جديد» / تعديل form, the line helpers
// and the server errors. Docs: ../backend/doc/week11/payroll.txt B + FRONTEND_WEEK11_READ_FIRST PART 3 E / PART 4 E.
// EVERY number of a payroll is the server's (a line, a total): the screen and the payslip show them as sent.
//
// The form object (create: every field; edit: payDate / cashAccountId / notes only):
//   { branchId, month ("2026-11"), payDate ("YYYY-MM-DD" | ""), cashAccountId, notes }
import { isVehicleCustody } from "../../utils/accounts";
import { addMonths, currentMonth, toDay, todayDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { formatNumber } from "../../utils/format";

export const NOTES_MAX = 500;
// Who may read GET /accounts/cash («الصرف من»).
export const CASH_LIST_KEYS = ["accounts.view", "receipt-vouchers.create", "payment-vouchers.create"];

export const PAYROLL_TEXTS = {
  draftNote: "لو سجلت حضور أو جزاء أو غيرت مرتب بعد ما عملت المسير، اضغط احسب تاني",
  stale: "البيانات اتغيرت بعد آخر حساب: احسب تاني الأول",
  statusChanged: "حالة المسير اتغيرت، حدّث الصفحة",
  exists: "فيه مسير للفرع ده في الشهر ده بالفعل",
  futureMonth: "ماينفعش تعمل مسير لشهر لسه ماجاش",
  noEmployees: "مفيش موظفين ليهم مرتب في الفرع ده: سجل بيانات المرتب الأول",
  payDateEarly: "تاريخ الصرف ماينفعش يكون قبل أول الشهر",
  notCash: "اختار خزنة أو بنك",
  otherBranch: "مش مسموح لك تعمل مسير لفرع تاني",
  needPayDate: "حدد تاريخ الصرف",
  needCash: "حدد الصرف من أنهي خزنة أو بنك",
  notFound: "المسير غير موجود أو محذوف",
  negativeAny: "فيه موظف صافي مرتبه بالسالب: راجع الجزاءات",
};

// «صافي مرتب كريم عادل بالسالب: راجع الجزاءات»
export function negativeText(name) {
  return `صافي مرتب ${name} بالسالب: راجع الجزاءات`;
}

// «الصرف من» = the cash boxes and banks WITHOUT the vehicles' custodies (acc-1106 children).
export function payrollAccounts(cashAccounts) {
  return cashAccounts.filter((account) => !isVehicleCustody(account));
}

// ---- The form ----

// A new payroll: the branch given (a scoped user's, the only one …), LAST month (the salaries of a month are paid
// in the first days of the next one), paid today, no cash box yet. Edit: the saved values.
export function getInitialForm(payroll, branchId = "") {
  if (payroll) {
    return {
      branchId: payroll.branchId,
      month: payroll.month,
      payDate: payroll.payDate ? toDay(payroll.payDate) : "",
      cashAccountId: payroll.cashAccountId ?? "",
      notes: payroll.notes ?? "",
    };
  }
  return { branchId, month: addMonths(currentMonth(), -1), payDate: todayDay(), cashAccountId: "", notes: "" };
}

const FORM_FIELDS = ["branchId", "month", "payDate", "cashAccountId", "notes"];

export function isFormDirty(form, initial) {
  return FORM_FIELDS.some((field) => form[field] !== initial[field]);
}

// invalidPayDate = DateInput's flag. → { [field]: message }
export function validateForm(form, invalidPayDate) {
  const errors = {};
  if (!form.branchId) errors.branchId = "اختار الفرع";
  if (!form.month) errors.month = "اختار الشهر";
  else if (form.month > currentMonth()) errors.month = PAYROLL_TEXTS.futureMonth;
  if (invalidPayDate) errors.payDate = "تاريخ غير صحيح";
  else if (form.payDate && form.month && form.payDate < `${form.month}-01`) errors.payDate = PAYROLL_TEXTS.payDateEarly;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
  return errors;
}

// The PATCH body: ONLY the changed fields of payDate / cashAccountId / notes (an emptied one = null, it clears it).
// An unchanged deleted cash box is never sent back.
export function getChangedFields(form, initial) {
  const changes = {};
  if (form.payDate !== initial.payDate) changes.payDate = form.payDate || null;
  if (form.cashAccountId !== initial.cashAccountId) changes.cashAccountId = form.cashAccountId || null;
  if (form.notes.trim() !== initial.notes.trim()) changes.notes = form.notes.trim() || null;
  return changes;
}

// ---- The lines (read only: the server's numbers) ----

// The days the absence deduction is made of: absent + unpaid leave + the days of the month before the hire date
// (PART 3 C). The server's absenceDeduction is that × the day rate (at most the month's days).
export function deductedDays(line) {
  return Number(line.absentDays) + Number(line.unpaidLeaveDays) + Number(line.notEmployedDays);
}

export function isNegative(line) {
  return Number(line.netSalary) < 0;
}

// "2 يوم" / "90 دقيقة" (a count next to an amount).
export function daysText(days) {
  return `${formatNumber(days)} يوم`;
}

export function minutesText(minutes) {
  return `${formatNumber(minutes)} دقيقة`;
}

// The employees whose net is below 0 (the payroll can't be paid like that).
export function negativeLines(payroll) {
  return (payroll?.lines ?? []).filter(isNegative);
}

// ---- Server errors ----

// The post was refused because something changed since the last calculation (400 BAD_REQUEST field status): the
// page shows the text WITH an «احسب تاني» button, the user sees the new numbers, then posts again.
export function isStaleError(err) {
  const { code, field } = err?.response?.data || {};
  return code === "BAD_REQUEST" && field === "status";
}

// A net below 0 (400 BAD_REQUEST field lines, "the first one by name"): the name comes from the loaded lines.
export function isNegativeError(err) {
  const { code, field } = err?.response?.data || {};
  return code === "BAD_REQUEST" && field === "lines";
}

// The form's errors (create + edit) → { field, message } (field null = the Alert).
const FORM_ERRORS = {
  "ALREADY_EXISTS:month": ["month", PAYROLL_TEXTS.exists],
  "BAD_REQUEST:month": ["month", PAYROLL_TEXTS.futureMonth],
  "VALIDATION_FAILED:month": ["month", "اختار الشهر"],
  "BAD_REQUEST:branchId": ["branchId", PAYROLL_TEXTS.noEmployees],
  "DOES_NOT_EXIST:branchId": ["branchId", "الفرع غير موجود أو محذوف"],
  "FORBIDDEN:branchId": ["branchId", PAYROLL_TEXTS.otherBranch],
  "BAD_REQUEST:payDate": ["payDate", PAYROLL_TEXTS.payDateEarly],
  "VALIDATION_FAILED:payDate": ["payDate", "تاريخ غير صحيح"],
  "BAD_REQUEST:cashAccountId": ["cashAccountId", PAYROLL_TEXTS.notCash],
  "DOES_NOT_EXIST:cashAccountId": ["cashAccountId", "الخزنة أو البنك مش موجود أو اتمسح"],
  "VALIDATION_FAILED:notes": ["notes", `الملاحظات ${NOTES_MAX} حرف بالكتير`],
};

export function getFormError(err) {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS") return { field: null, message: PAYROLL_TEXTS.statusChanged };
  if (err?.response?.status === 404 && code === "NOT_FOUND") return { field: null, message: PAYROLL_TEXTS.notFound };
  const found = FORM_ERRORS[`${code}:${field}`];
  if (found) return { field: found[0], message: found[1] };
  return { field: null, message: getErrorMessage(err) };
}

// The Arabic text of an action error on the details page. action = "recalculate" | "post" | "cancel" | "delete".
// negativeName = the first employee (by name) whose loaded net is below 0, or "".
export function getActionError(err, action, negativeName = "") {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS") return PAYROLL_TEXTS.statusChanged;
  if (err?.response?.status === 404) return PAYROLL_TEXTS.notFound;
  if (action === "recalculate" && code === "BAD_REQUEST" && field === "branchId") {
    return "مفيش موظفين ليهم مرتب في الفرع ده دلوقتي: امسح المسير ده";
  }
  if (action === "post") {
    if (isStaleError(err)) return PAYROLL_TEXTS.stale;
    if (isNegativeError(err)) return negativeName ? negativeText(negativeName) : PAYROLL_TEXTS.negativeAny;
    if (code === "BAD_REQUEST" && field === "payDate") return `${PAYROLL_TEXTS.needPayDate}: اضغط «تعديل»`;
    if (field === "cashAccountId" && (code === "BAD_REQUEST" || code === "DOES_NOT_EXIST")) {
      return "«الصرف من» مش متحدد أو مبقاش خزنة أو بنك: اضغط «تعديل» واختار خزنة أو بنك";
    }
  }
  return getErrorMessage(err);
}
