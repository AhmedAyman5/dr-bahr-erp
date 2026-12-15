// Plain functions of the sales return pages (SalesReturnForm / components/ReturnEditor / details): starting values,
// the unsaved-changes check, the live totals preview, the client validation and the server error fields. No React,
// no API calls. The body is built in salesReturnsApi.js. The linked-return math (quantitiesFromLines,
// invoiceUnitCost, rowQuantity, sentLineIds, getLinkedPreview) is shared with the purchase returns:
// utils/documentReturns.js.
//
// A sales return is ALWAYS linked to a POSTED sales invoice (week3flow §4 decision 2). The form object (every number
// is the typed text):
//   { returnDate, reason, notes, refundAmount,
//     condition,                                               // Week 8: "SOUND" سليم (default) | "DAMAGED" تالف
//     filterCustomerId,                                        // the picker's customer filter (screen only)
//     salesInvoiceId,                                          // the invoice (fixed after creation)
//     quantities: { [invoiceLineId]: { quantity, notes, notesOpen } } }  // what is returned per invoice line
import { toDay, todayDay } from "../../utils/dates";
import { LINE_NOTES_MAX } from "../../utils/documentLines";
import { getLinkedPreview, quantitiesFromLines } from "../../utils/documentReturns";
import { validateMoney } from "../../utils/money";

export const REASON_MAX = 250;
export const NOTES_MAX = 500;
// Returns that can still be edited / deleted / posted (week3flow §6.3): only a draft.
export const EDITABLE_STATUSES = ["DRAFT"];
// Quick picks that fill سبب الإرجاع (free text stays possible).
export const REASON_CHIPS = ["تالف", "منتهي الصلاحية", "زيادة عن الطلب", "صنف غير مطابق"];
export const RETURN_BEFORE_INVOICE = "تاريخ المرتجع لا يمكن أن يكون قبل تاريخ الفاتورة";
export const REFUND_TOO_MUCH = "المبلغ المردود أكبر من صافي المرتجع";
export const NO_QUANTITY = "أدخل كمية بند واحد على الأقل";
// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.8): «حالة البضاعة» for the WHOLE return (mixed goods → two returns). DAMAGED →
// the server puts the goods in the branch's damaged-goods warehouse (never sent by the form) and the refund comes
// from the branch's cash box (also for a sale from a vehicle).
export const CONDITION_HINTS = {
  SOUND: "ترجع لمخزن الفاتورة وتتباع تاني",
  DAMAGED: "تدخل مخزن التالف بتاع الفرع",
};
export const DAMAGED_HINT = "البضاعة هتدخل مخزن التالف";
export const DAMAGED_REFUND_HINT = "المبلغ المردود بيطلع من خزنة الفرع";
// A DRAFT whose invoice was cancelled / deleted meanwhile: it can't be saved or posted any more.
export const INVOICE_NOT_POSTED =
  "فاتورة البيع الأصلية لم تعد مُرحّلة، لا يمكن حفظ هذا المرتجع أو ترحيله — احذفه وأنشئ مرتجعًا جديدًا";

const DECIMALS_4 = { maxDecimals: 4 };

// Server errors → the form (ReturnEditor's handleSaveError):
// a server line field → the field of a row (form.quantities[lineId]);
export const ROW_FIELDS = { quantity: "quantity", notes: "notes", salesInvoiceLineId: "quantity" };
// a server header field → the form field that shows its error.
export const HEADER_FIELDS = {
  returnDate: "returnDate",
  salesInvoiceId: "salesInvoiceId",
  refundAmount: "refundAmount",
  condition: "condition",
  reason: "reason",
  notes: "notes",
};

function isBlank(text) {
  return String(text ?? "").trim() === "";
}

// Starting values. ret = the saved return (edit) or null (new).
// invoiceId: ?invoice=<id> of a new return (the invoice is then chosen and locked).
export function getInitialForm(ret, invoiceId = "") {
  if (!ret) {
    return {
      returnDate: todayDay(),
      reason: "",
      notes: "",
      refundAmount: "0",
      condition: "SOUND",
      filterCustomerId: "",
      salesInvoiceId: invoiceId,
      quantities: {},
    };
  }
  return {
    returnDate: toDay(ret.returnDate),
    reason: ret.reason ?? "",
    notes: ret.notes ?? "",
    refundAmount: String(ret.refundAmount ?? "0"),
    condition: ret.condition ?? "SOUND",
    filterCustomerId: "",
    salesInvoiceId: ret.salesInvoiceId,
    quantities: quantitiesFromLines(ret.lines, "salesInvoiceLineId"),
  };
}

// What counts for "unsaved changes", without the screen-only fields (the picker's customer filter, an opened notes
// box).
function comparable(form) {
  const rows = Object.entries(form.quantities)
    .filter(([, row]) => !isBlank(row.quantity) || !isBlank(row.notes))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, row]) => [id, row.quantity, row.notes]);
  const header = [form.returnDate, form.reason, form.notes, form.refundAmount, form.condition, form.salesInvoiceId];
  return JSON.stringify([...header, rows]);
}

export function isFormDirty(form, initialForm) {
  return comparable(form) !== comparable(initialForm);
}

// The live preview of the totals: the invoice's discount share + every line at its invoice line's rate (Week 9; the
// server computes the real ones).
export function getPreview(form, invoice) {
  return getLinkedPreview(form, invoice);
}

// Client validation.
// invalidDates = DateInput's flags { returnDate }. linked = { invoice, returnable } (the loaded invoice, or nulls).
// → { errors (header), rowErrors (per invoice line id), linesError, ok }
export function validateForm(form, invalidDates, { invoice, returnable } = {}) {
  const errors = {};

  if (invalidDates.returnDate) errors.returnDate = "تاريخ غير صحيح";
  else if (!form.returnDate) errors.returnDate = "تاريخ المرتجع مطلوب";
  else if (invoice && form.returnDate < toDay(invoice.invoiceDate)) errors.returnDate = RETURN_BEFORE_INVOICE;

  if (form.reason.trim().length > REASON_MAX) errors.reason = `الحد الأقصى ${REASON_MAX} حرف`;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;

  const preview = getPreview(form, invoice);
  const refundError = validateMoney(form.refundAmount, { min: 0 });
  if (refundError) errors.refundAmount = refundError;
  else if (Number(form.refundAmount || 0) > preview.netTotal) errors.refundAmount = REFUND_TOO_MUCH;

  if (!form.salesInvoiceId) errors.salesInvoiceId = "اختر فاتورة البيع";
  else if (!invoice || !returnable) errors.salesInvoiceId = "تعذر تحميل بنود الفاتورة";

  const remaining = new Map((returnable?.lines ?? []).map((line) => [line.lineId, Number(line.remainingQuantity)]));
  const rowErrors = {};
  let filled = 0;
  for (const line of invoice?.lines ?? []) {
    const row = form.quantities[line.id];
    if (!row) continue;
    const rowError = {};
    if (!isBlank(row.quantity)) {
      filled += 1;
      const error = validateMoney(row.quantity, DECIMALS_4);
      const left = remaining.get(line.id) ?? 0;
      if (error) rowError.quantity = error;
      else if (Number(row.quantity) <= 0) rowError.quantity = "الكمية يجب أن تكون أكبر من صفر";
      else if (Number(row.quantity) > left) rowError.quantity = `الكمية أكبر من المتاح للإرجاع (${left})`;
    }
    if (row.notes.trim().length > LINE_NOTES_MAX) rowError.notes = `الحد الأقصى ${LINE_NOTES_MAX} حرفًا`;
    if (Object.keys(rowError).length > 0) rowErrors[line.id] = rowError;
  }
  const linesError = invoice && filled === 0 ? NO_QUANTITY : "";

  return {
    errors,
    rowErrors,
    linesError,
    ok: Object.keys(errors).length === 0 && Object.keys(rowErrors).length === 0 && !linesError,
  };
}
