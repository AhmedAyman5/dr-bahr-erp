// Plain functions of the purchase cost form (PurchaseCostForm / components/PurchaseCostEditor): starting values, the
// unsaved-changes check, the client checks, the cash list and the server errors. No React, no API (the body is built
// in purchaseCostsApi.js). NOT named purchaseCostForm.js: on Windows the lazy import of PurchaseCostForm(.jsx) would
// load it (CLAUDE.md §9).
// Docs: ../backend/doc/week10/purchase-costs.txt (fields, checks), FRONTEND_WEEK10_READ_FIRST PART 2 / 3 (texts).
//
// The form (typed TEXT for the amounts):
//   { costDate, purchaseInvoiceId, allocationMethod ("VALUE" | "QUANTITY"), payment ("CASH" | "CREDIT"),
//     cashAccountId, supplierId, reference, notes, lines: [{ key, type, amount, notes }] }
// payment is screen only: «نقدي» → cashAccountId is sent, «آجل» → supplierId (exactly one, decision 3).
import { isVehicleCustody } from "../../utils/accounts";
import { toDay, todayDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { validateMoney } from "../../utils/money";

export const REFERENCE_MAX = 100;
export const NOTES_MAX = 500;
export const LINE_NOTES_MAX = 250;
export const MAX_LINES = 20;

export const PAYMENT_OPTIONS = [
  { value: "CASH", label: "نقدي", hint: "اتدفع من خزنة أو بنك" },
  { value: "CREDIT", label: "آجل", hint: "شركة الشحن أو المخلّص بقى مورد لينا عنده فلوس" },
];

export const METHOD_OPTIONS = [
  { value: "VALUE", label: "بالقيمة", hint: "الصنف الأغلى في الفاتورة بياخد نصيب أكبر" },
  { value: "QUANTITY", label: "بالكمية", hint: "كل قطعة بتاخد نفس النصيب، مهما كان سعرها" },
];

let nextKey = 1;
export function newCostLine() {
  nextKey += 1;
  return { key: `line-${nextKey}`, type: "", amount: "", notes: "" };
}

const numberText = (value) => (value === null || value === undefined ? "" : String(Number(value)));

// Starting values: the saved DRAFT (edit) or an empty form; invoiceId = the invoice of ?invoice=<id> (new, locked).
export function getInitialForm(cost, invoiceId = "") {
  if (cost) {
    return {
      costDate: toDay(cost.costDate),
      purchaseInvoiceId: cost.purchaseInvoiceId,
      allocationMethod: cost.allocationMethod,
      payment: cost.supplierId ? "CREDIT" : "CASH",
      cashAccountId: cost.cashAccountId ?? "",
      supplierId: cost.supplierId ?? "",
      reference: cost.reference ?? "",
      notes: cost.notes ?? "",
      lines: (cost.lines ?? []).map((line) => ({
        key: line.id,
        type: line.type,
        amount: numberText(line.amount),
        notes: line.notes ?? "",
      })),
    };
  }
  return {
    costDate: todayDay(),
    purchaseInvoiceId: invoiceId,
    allocationMethod: "VALUE",
    payment: "CASH",
    cashAccountId: "",
    supplierId: "",
    reference: "",
    notes: "",
    lines: [newCostLine()],
  };
}

const lineText = (line) => `${line.type}|${line.amount.trim()}|${line.notes.trim()}`;
const isLineFilled = (line) => Boolean(line.type || line.amount.trim() || line.notes.trim());

// The rows the user filled (an untouched row is ignored: not checked, not sent).
export function filledCostLines(lines) {
  return lines.filter(isLineFilled);
}

// Server "lines.N" = the N-th SENT row → its index in form.lines.
export function sentLineIndex(lines, sentIndex) {
  const indexes = lines.map((line, index) => (isLineFilled(line) ? index : -1)).filter((index) => index >= 0);
  return indexes[sentIndex] ?? null;
}

export function isFormDirty(form, initialForm) {
  const header = Object.keys(initialForm).some((key) => key !== "lines" && form[key] !== initialForm[key]);
  const lines = filledCostLines(form.lines).map(lineText).join("/");
  return header || lines !== filledCostLines(initialForm.lines).map(lineText).join("/");
}

// «اتدفع من»: the cash boxes and banks only — never a van's custody (children of acc-1106).
export function payableCashAccounts(cashAccounts) {
  return (cashAccounts ?? []).filter((account) => !isVehicleCustody(account));
}

export const AMOUNT_ERROR = "المبلغ لازم يكون أكبر من صفر وبحد أقصى رقمين عشريين";
const DATE_BEFORE_INVOICE = "التاريخ لازم يكون في يوم الفاتورة أو بعده";
const TYPE_ERROR = "اختار نوع البند";
const LINES_ERROR = "اكتب بند واحد على الأقل (لحد 20 بند)";

// Client checks. invalidDate = DateInput's flag; invoice = the chosen invoice once loaded (its date). → { ok, errors }
// errors.lines = { [rowIndex]: { type?, amount?, notes? } }, errors.linesAll = the whole list's error.
export function validateForm(form, invalidDate, invoice) {
  const errors = {};
  if (invalidDate) errors.costDate = "تاريخ غير صحيح";
  else if (!form.costDate) errors.costDate = "اكتب التاريخ";
  else if (invoice && form.costDate < String(invoice.invoiceDate ?? "").slice(0, 10)) errors.costDate = DATE_BEFORE_INVOICE;
  if (!form.purchaseInvoiceId) errors.purchaseInvoiceId = "اختار فاتورة الشراء";
  if (form.payment === "CASH" && !form.cashAccountId) errors.cashAccountId = "اختار الخزنة أو البنك اللي اتدفع منه";
  if (form.payment === "CREDIT" && !form.supplierId) errors.supplierId = "اختار المورد (شركة الشحن أو المخلّص)";
  if (form.reference.trim().length > REFERENCE_MAX) errors.reference = `الحد الأقصى ${REFERENCE_MAX} حرف`;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;

  const lineErrors = {};
  form.lines.forEach((line, index) => {
    if (!isLineFilled(line)) return;
    const rowErrors = {};
    if (!line.type) rowErrors.type = TYPE_ERROR;
    const amount = line.amount.trim();
    if (!amount) rowErrors.amount = "اكتب المبلغ";
    else if (validateMoney(amount) || Number(amount) <= 0) rowErrors.amount = AMOUNT_ERROR;
    if (line.notes.trim().length > LINE_NOTES_MAX) rowErrors.notes = `الحد الأقصى ${LINE_NOTES_MAX} حرف`;
    if (Object.keys(rowErrors).length) lineErrors[index] = rowErrors;
  });
  if (Object.keys(lineErrors).length) errors.lines = lineErrors;
  const count = filledCostLines(form.lines).length;
  if (count === 0 || count > MAX_LINES) errors.linesAll = LINES_ERROR;
  return { ok: Object.keys(errors).length === 0, errors };
}

// ---- Server errors (texts of THIS page: FRONTEND_WEEK10_READ_FIRST PART 2 / 3) ----

export const HEADER_FIELDS = ["costDate", "purchaseInvoiceId", "allocationMethod", "cashAccountId", "supplierId", "reference", "notes"];

// A choice that no longer exists (DOES_NOT_EXIST): what to clear (the lists are then loaded again).
export const CLEAR_ON_MISSING = {
  purchaseInvoiceId: { purchaseInvoiceId: "" },
  cashAccountId: { cashAccountId: "" },
  supplierId: { supplierId: "" },
};

// Each text is true for EVERY case its code + field can mean (CLAUDE.md §6): BAD_REQUEST purchaseInvoiceId = "not
// POSTED" OR "no stock lines"; BAD_REQUEST cashAccountId = "none / both payees" OR "not a cash account".
const SAVE_ERRORS = {
  "DOES_NOT_EXIST:purchaseInvoiceId": "الفاتورة غير موجودة أو محذوفة",
  "BAD_REQUEST:purchaseInvoiceId": "لازم الفاتورة تكون مرحّلة وفيها أصناف مخزنية",
  "FORBIDDEN:purchaseInvoiceId": "دي فاتورة فرع تاني: مسموحلك بفرعك بس",
  "BAD_REQUEST:costDate": DATE_BEFORE_INVOICE,
  "VALIDATION_FAILED:costDate": "تاريخ غير صحيح",
  "BAD_REQUEST:cashAccountId": "اختار خزنة أو بنك، أو مورد آجل (واحد بس)",
  "DOES_NOT_EXIST:cashAccountId": "الخزنة أو البنك غير موجود أو محذوف",
  "DOES_NOT_EXIST:supplierId": "المورد غير موجود أو محذوف",
  "BAD_REQUEST:allocationMethod": "أصناف الفاتورة من غير قيمة: وزّع بالكمية",
  "VALIDATION_FAILED:lines": LINES_ERROR,
};
const LINE_ERRORS = { amount: AMOUNT_ERROR, type: TYPE_ERROR, notes: `الحد الأقصى ${LINE_NOTES_MAX} حرف` };

export const NOT_FOUND_TEXT = "مصاريف الشراء دي غير موجودة أو محذوفة";

// "lines.2.amount" → { sentIndex: 2, field: "amount" } or null.
export function parseLineError(field) {
  const match = /^lines\.(\d+)\.(\w+)$/.exec(field ?? "");
  return match ? { sentIndex: Number(match[1]), field: match[2] } : null;
}

// The Arabic message of a save error (create / edit / delete from the form).
export function getCostSaveErrorMessage(err) {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS") return "المستند مش مسودة: مايتعدلش ولا يتمسح";
  if (code === "NOT_FOUND") return NOT_FOUND_TEXT;
  const line = parseLineError(field);
  if (line && code === "VALIDATION_FAILED") return `البند رقم ${line.sentIndex + 1}: ${LINE_ERRORS[line.field] ?? "راجع البنود"}`;
  return SAVE_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}

// The Arabic message of an action error on the details page (post / cancel / delete).
export function getCostActionErrorMessage(err, action) {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS") {
    if (action === "cancel") return "المستند مش مرحّل: اتلغى أو اتغيّر من شوية";
    if (action === "post") return "المستند مش مسودة: اترحّل أو اتغيّر من شوية";
    return "المستند مش مسودة: مايتعدلش ولا يتمسح";
  }
  if (code === "NOT_FOUND") return NOT_FOUND_TEXT;
  if (action === "post" && code === "BAD_REQUEST" && field === "purchaseInvoiceId") {
    return "الفاتورة اتلغت: المصاريف ماتترحلش";
  }
  if (code === "DOES_NOT_EXIST" && field === "supplierId") return "المورد اتمسح: عدّل المستند واختار مورد تاني";
  if (code === "DOES_NOT_EXIST" && field === "cashAccountId") return "الخزنة اتمسحت: عدّل المستند واختار خزنة تانية";
  return SAVE_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}
