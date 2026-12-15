// Plain functions of the sales quotation form (SalesQuotationForm / components/QuotationEditor):
// starting values, the unsaved-changes check, the live totals preview, the client validation and the server error
// fields.
// No React, no API calls. The body sent to the API is built in salesQuotationsApi.js. The price suggestion
// (فئة السعر) is in utils/salesPrices.js: screen only, not part of the form object.
//
// The form object (every number is the typed text):
//   { quotationDate, validUntil, customerId, branchId, warehouseId, notes,
//     discountType: "percent" | "amount", discount, lines: [line objects, utils/documentLines.js + priceAuto] }
// Week 9: no header tax: every line has its own taxPercent (from the product, editable; doc/week9/tax-per-line.txt).
import { toDay, todayDay } from "../../utils/dates";
import { calcDocumentTotals, calcLineTotal } from "../../utils/documentTotals";
import { filledLineIndexes, lineFromServer, newLine, validateLines } from "../../utils/documentLines";
import { discountFromServer, validateDiscount } from "../../utils/documents";

export const NOTES_MAX = 500;
// Quotations that can still be edited (week3flow §6.1).
export const EDITABLE_STATUSES = ["DRAFT", "SENT"];

// Server errors → the form (QuotationEditor's handleSaveError):
// a server line field → the field name of the line object (utils/documentLines.js);
export const LINE_FIELDS = {
  productId: "productId",
  itemUnitId: "itemUnitId",
  quantity: "quantity",
  unitPrice: "price",
  discountPercent: "discount",
  discountValue: "discount",
  taxPercent: "taxPercent",
  notes: "notes",
};
// a server header field → the form field that shows its error;
export const HEADER_FIELDS = {
  customerId: "customerId",
  quotationDate: "quotationDate",
  validUntil: "validUntil",
  branchId: "branchId",
  warehouseId: "warehouseId",
  discountPercent: "discount",
  discountValue: "discount",
  notes: "notes",
};
// a dropdown choice that no longer exists (DOES_NOT_EXIST): what to clear.
export const CLEAR_ON_MISSING = {
  customerId: { customerId: "" },
  branchId: { branchId: "", warehouseId: "" },
  warehouseId: { warehouseId: "" },
};

// The "منتهي" badge (validUntil has passed): only while the quotation is still open (list + details).
export function showsExpired(quotation) {
  return Boolean(quotation.isExpired) && ["DRAFT", "SENT", "ACCEPTED"].includes(quotation.status);
}

// Starting values. quotation = the saved quotation (edit) or null (new).
// New: today's date, the branch already chosen when there is only one, one empty line. Edit: every line keeps its
// saved rate (an old draft: its document's rate).
export function getInitialForm(quotation, branches) {
  if (!quotation) {
    return {
      quotationDate: todayDay(),
      validUntil: "",
      customerId: "",
      branchId: branches.length === 1 ? branches[0].id : "",
      warehouseId: "",
      notes: "",
      discountType: "percent",
      discount: "0",
      lines: [newLine()],
    };
  }
  return {
    quotationDate: toDay(quotation.quotationDate),
    validUntil: toDay(quotation.validUntil),
    customerId: quotation.customerId,
    branchId: quotation.branchId,
    warehouseId: quotation.warehouseId ?? "",
    notes: quotation.notes ?? "",
    ...discountFromServer(quotation),
    lines: quotation.lines.map((line) => lineFromServer(line, line.unitPrice)),
  };
}

// What counts for "unsaved changes": the header + the filled lines without the screen-only fields
// (an added empty row or an opened notes box alone is not a change; priceAuto is not compared, but an auto-filled
// price IS a change: it will be saved).
function comparable(form) {
  const lines = filledLineIndexes(form.lines).map((index) => {
    const line = form.lines[index];
    return [line.productId, line.itemUnitId, line.quantity, line.price, line.discountType, line.discount, line.taxPercent, line.notes];
  });
  return JSON.stringify({ ...form, lines });
}

export function isFormDirty(form, initialForm) {
  return comparable(form) !== comparable(initialForm);
}

// The live preview: { subTotal, discountValue, taxValue, netTotal, taxPercent, taxes } (numbers, every line at its
// own rate) + the total of every row (null when it can't be computed). The server computes the real totals.
export function getPreview(form) {
  const lineTotals = form.lines.map((line) => calcLineTotal(line));
  const totals = calcDocumentTotals(
    form.lines.map((line, index) => ({ lineTotal: lineTotals[index], taxPercent: line.taxPercent })),
    { discountType: form.discountType, discount: form.discount },
  );
  return { ...totals, lineTotals };
}

// Client validation. invalidDates = DateInput's flags { quotationDate, validUntil } (half typed / impossible).
// → { errors (header fields), lineErrors (per row), linesError, ok }
export function validateForm(form, invalidDates) {
  const errors = {};
  if (!form.customerId) errors.customerId = "اختر العميل";

  if (invalidDates.quotationDate) errors.quotationDate = "تاريخ غير صحيح";
  else if (!form.quotationDate) errors.quotationDate = "تاريخ العرض مطلوب";

  if (invalidDates.validUntil) errors.validUntil = "تاريخ غير صحيح";
  else if (form.validUntil && form.quotationDate && form.validUntil < form.quotationDate) {
    errors.validUntil = "تاريخ الصلاحية لا يمكن أن يكون قبل تاريخ العرض";
  }

  if (!form.branchId) errors.branchId = "اختر الفرع";
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;

  Object.assign(errors, validateDiscount(form, getPreview(form).subTotal));

  const lines = validateLines(form.lines, { requireTax: true });
  const linesError = lines.filledCount === 0 ? "يجب إضافة بند واحد على الأقل" : "";

  return {
    errors,
    lineErrors: lines.errors,
    linesError,
    ok: Object.keys(errors).length === 0 && !lines.hasErrors && !linesError,
  };
}
