// Plain functions of the scrap note pages (ScrapNoteForm / components/ScrapNoteEditor / the list / the details):
// starting values, the unsaved-changes check, the client validation, the warehouse options and the server errors.
// No React, no API calls. The body is built in scrapNotesApi.js; the stock checks are utils/documentStock.js.
// NOT named scrapNoteForm.js: on Windows (case-insensitive) the lazy import of ScrapNoteForm would load it.
// Docs: ../backend/doc/week8/scrap-notes.txt + FRONTEND_WEEK8_READ_FIRST.txt PART 2.
//
// The form object (the quantity is the typed text):
//   { scrapDate, warehouseId, notes,
//     lines: [line objects of utils/documentLines.js + reason ("BROKEN" …) + supplierId ("" = none)] }
// LinesTable adds rows with newLine() (no reason / supplierId): read them as `line.reason ?? ""`.
import { toDay, todayDay } from "../../utils/dates";
import { filledLineIndexes, lineFromServer, newLine, validateLines } from "../../utils/documentLines";
import { getErrorMessage, getLineError } from "../../utils/errors";

export const NOTES_MAX = 500;
export const EDITABLE_STATUSES = ["DRAFT"];
export const DUPLICATE_TEXT = "الصنف ده متكرر في الإذن";
const SERVICE_TEXT = "الخدمة ملهاش مخزون";

// A new scrap line: an empty document line + no reason / supplier yet.
export function newScrapLine() {
  return { ...newLine(), reason: "", supplierId: "" };
}

// The warehouse dropdown: every warehouse of the user's scope (the caller passes scopedWarehouses), the damaged ones
// FIRST (where a damaged return lands: the usual place of a scrap note). "<warehouse> — <branch>"; a damaged one is
// named after its branch already («تالف - فرع المعادي»).
export function toWarehouseOptions(inventories, branches) {
  const branchNames = new Map(branches.map((branch) => [branch.id, branch.name]));
  const sorted = [...inventories.filter((item) => item.isDamaged), ...inventories.filter((item) => !item.isDamaged)];
  return sorted.map((inventory) => ({
    value: inventory.id,
    label:
      inventory.isDamaged || !branchNames.has(inventory.branchId)
        ? inventory.name
        : `${inventory.name} — ${branchNames.get(inventory.branchId)}`,
  }));
}

// Starting values: the saved note (edit) or today + no warehouse + one empty line.
export function getInitialForm(note) {
  if (!note) return { scrapDate: todayDay(), warehouseId: "", notes: "", lines: [newScrapLine()] };
  return {
    scrapDate: toDay(note.scrapDate),
    warehouseId: note.warehouseId,
    notes: note.notes ?? "",
    lines: note.lines.map((line) => ({
      ...lineFromServer(line, ""),
      reason: line.reason,
      supplierId: line.supplierId ?? "",
    })),
  };
}

// What counts for "unsaved changes": the header + the filled lines (an added empty row alone is not a change).
function comparable(form) {
  const lines = filledLineIndexes(form.lines).map((index) => {
    const line = form.lines[index];
    return [line.productId, line.itemUnitId, line.quantity, line.reason ?? "", line.supplierId ?? "", line.notes];
  });
  return JSON.stringify({ scrapDate: form.scrapDate, warehouseId: form.warehouseId, notes: form.notes, lines });
}

export function isFormDirty(form, initialForm) {
  return comparable(form) !== comparable(initialForm);
}

// The form rows whose product is on an EARLIER filled row too (a product once per note).
function duplicateRows(lines) {
  const seen = new Set();
  const rows = new Set();
  for (const index of filledLineIndexes(lines)) {
    const productId = lines[index].productId;
    if (!productId) continue;
    if (seen.has(productId)) rows.add(index);
    seen.add(productId);
  }
  return rows;
}

// Client validation. dateInvalid = DateInput's flag. → { errors, lineErrors, linesError, ok }
export function validateForm(form, dateInvalid) {
  const errors = {};
  if (dateInvalid) errors.scrapDate = "تاريخ غير صحيح";
  else if (!form.scrapDate) errors.scrapDate = "التاريخ مطلوب";
  if (!form.warehouseId) errors.warehouseId = "اختر المخزن";
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;

  // The shared line checks (no price), then the reason and the "once per note" rule.
  const lines = validateLines(form.lines, { requirePrice: false });
  const lineErrors = [...lines.errors];
  const duplicates = duplicateRows(form.lines);
  let extraErrors = false;
  for (const index of filledLineIndexes(form.lines)) {
    const line = form.lines[index];
    const own = {};
    if (!line.reason) own.reason = "اختار السبب";
    if (duplicates.has(index) && !lineErrors[index]?.productId) own.productId = DUPLICATE_TEXT;
    if (Object.keys(own).length > 0) {
      lineErrors[index] = { ...lineErrors[index], ...own };
      extraErrors = true;
    }
  }
  const linesError = lines.filledCount === 0 ? "يجب إضافة بند واحد على الأقل" : "";
  return {
    errors,
    lineErrors,
    linesError,
    ok: Object.keys(errors).length === 0 && !lines.hasErrors && !extraErrors && !linesError,
  };
}

// ---- Server errors ----

// A server line field → the line object's field; a header field → the form field.
export const LINE_FIELDS = {
  productId: "productId",
  itemUnitId: "itemUnitId",
  quantity: "quantity",
  reason: "reason",
  supplierId: "supplierId",
  notes: "notes",
};
export const HEADER_FIELDS = { scrapDate: "scrapDate", warehouseId: "warehouseId", notes: "notes" };
// A choice that no longer exists (DOES_NOT_EXIST): what to clear on the header.
export const CLEAR_ON_MISSING = { warehouseId: { warehouseId: "" } };

const STATUS_TEXTS = {
  save: "الإذن ده اترحّل: مينفعش يتعدّل",
  delete: "الإذن ده اترحّل: مينفعش يتمسح",
  post: "الإذن ده اترحّل قبل كده",
  cancel: "الإذن لازم يكون مرحّل عشان يتلغي",
};

// The texts of THIS page for a line error "<code>:<field>" (before the global ones of utils/errorTexts.js).
const LINE_TEXTS = {
  "INSUFFICIENT_STOCK:quantity": "الكمية في المخزن مش كفاية",
  "DOES_NOT_EXIST:productId": "الصنف مش موجود أو اتمسح",
  "DOES_NOT_EXIST:supplierId": "المورد مش موجود أو اتمسح",
  "BAD_REQUEST:itemUnitId": "الوحدة دي مش متعرّفة للصنف ده",
};

// The Arabic message of a save / action error. action = "save" | "delete" | "post" | "cancel";
// productIds = the productId of each SENT line (form: the filled rows; details: note.lines), to tell the two meanings
// of BAD_REQUEST lines.N.productId apart (the same product twice / a SERVICE product) without the English message.
export function getScrapErrorMessage(err, { action = "save", productIds = [] } = {}) {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS" && STATUS_TEXTS[action]) return STATUS_TEXTS[action];
  const lineError = getLineError(err);
  if (lineError?.field) {
    const prefix = `البند رقم ${lineError.lineIndex + 1}: `;
    if (code === "BAD_REQUEST" && lineError.field === "productId") {
      const productId = productIds[lineError.lineIndex];
      const repeated = productIds.filter((id) => id === productId).length > 1;
      return prefix + (repeated ? DUPLICATE_TEXT : SERVICE_TEXT);
    }
    const text = LINE_TEXTS[`${code}:${lineError.field}`];
    if (text) return prefix + text;
  }
  if (code === "DOES_NOT_EXIST" && field === "warehouseId") return "المخزن مش موجود أو اتمسح";
  return getErrorMessage(err);
}

// The message without "البند رقم N: " (shown under the field of that row).
export function withoutLinePrefix(message) {
  return message.replace(/^البند رقم \d+: /, "");
}
