// Plain functions of the purchase return pages (PurchaseReturnForm / components/ReturnEditor / details):
// starting values, the unsaved-changes check, the live totals preview of both kinds, the client validation and the
// server error fields. No React, no API calls. The body is built in purchaseReturnsApi.js; the stock checks
// ("المتاح في المخزن") are in utils/documentStock.js + returnStock.js (the linked rows).
//
// The form object (every number is the typed text):
//   { kind: "linked" | "free",                                 // من فاتورة شراء / بدون فاتورة (fixed after creation)
//     returnDate, reason, notes, refundAmount,                 // both kinds
//     filterSupplierId, purchaseInvoiceId,                     // linked: the picker's supplier filter + the invoice
//     quantities: { [invoiceLineId]: { quantity, notes, notesOpen } },  // linked: what is returned per invoice line
//     supplierId, branchId, warehouseId,                       // not linked
//     discountType: "percent" | "amount", discount, tax,       // not linked (linked: the invoice's)
//     lines: [line objects, utils/documentLines.js] }          // not linked
import { toDay, todayDay } from "../../utils/dates";
import { calcDocumentTotals, calcLineTotal, roundHalfUp, toNumber } from "../../utils/documentTotals";
import { LINE_NOTES_MAX, filledLineIndexes, lineFromServer, newLine, validateLines } from "../../utils/documentLines";
import { autoWarehouseId, discountFromServer, validateDiscountAndTax } from "../../utils/documents";
import { validateMoney } from "../../utils/money";

export const REASON_MAX = 250;
export const NOTES_MAX = 500;
// Returns that can still be edited / deleted / posted (week2flow §6.3): only a draft.
export const EDITABLE_STATUSES = ["DRAFT"];
// Quick picks that fill سبب الإرجاع (free text stays possible).
export const REASON_CHIPS = ["تالف", "منتهي الصلاحية", "زيادة عن المطلوب", "خطأ في التوريد"];
export const RETURN_BEFORE_INVOICE = "تاريخ المرتجع لا يمكن أن يكون قبل تاريخ الفاتورة";
export const REFUND_TOO_MUCH = "المبلغ المسترد أكبر من صافي المرتجع";
export const NO_QUANTITY = "أدخل كمية بند واحد على الأقل";
// A linked DRAFT whose invoice was cancelled / deleted meanwhile: it can't be saved or posted any more.
export const INVOICE_NOT_POSTED =
  "الفاتورة الأصلية لم تعد مُرحّلة، لا يمكن حفظ هذا المرتجع أو ترحيله — احذفه وأنشئ مرتجعًا جديدًا";

const DECIMALS_4 = { maxDecimals: 4 };

// Server errors → the form (ReturnEditor's handleSaveError):
// a server line field → the field name of a not-linked line object (utils/documentLines.js);
export const FREE_LINE_FIELDS = {
  productId: "productId",
  itemUnitId: "itemUnitId",
  quantity: "quantity",
  unitCost: "price",
  notes: "notes",
};
// a server line field → the field of a linked row (form.quantities[lineId]);
export const LINKED_ROW_FIELDS = { quantity: "quantity", notes: "notes", purchaseInvoiceLineId: "quantity" };
// a server header field → the form field that shows its error;
export const HEADER_FIELDS = {
  returnDate: "returnDate",
  purchaseInvoiceId: "purchaseInvoiceId",
  supplierId: "supplierId",
  branchId: "branchId",
  warehouseId: "warehouseId",
  discountPercent: "discount",
  discountValue: "discount",
  taxPercent: "tax",
  refundAmount: "refundAmount",
  reason: "reason",
  notes: "notes",
};
// a not-linked dropdown choice that no longer exists (DOES_NOT_EXIST): what to clear.
export const CLEAR_ON_MISSING = {
  supplierId: { supplierId: "" },
  branchId: { branchId: "", warehouseId: "" },
  warehouseId: { warehouseId: "" },
};

function isBlank(text) {
  return String(text ?? "").trim() === "";
}

// The saved lines of a linked return → { [invoiceLineId]: { quantity, notes, notesOpen } }. Two saved lines on the
// same invoice line (possible through the API) are added together: the form has one row per invoice line.
export function quantitiesFromLines(lines) {
  const quantities = {};
  for (const line of lines) {
    const id = line.purchaseInvoiceLineId;
    if (!id) continue;
    const old = quantities[id];
    const quantity = old ? roundHalfUp(Number(old.quantity) + Number(line.quantity), 4) : Number(line.quantity);
    const notes = old?.notes || line.notes || "";
    quantities[id] = { quantity: String(quantity), notes, notesOpen: Boolean(notes) };
  }
  return quantities;
}

// Starting values. ret = the saved return (edit) or null (new). lists = { branches, inventories }.
// invoiceId: ?invoice=<id> of a new return (the invoice is then chosen and locked).
// New: من فاتورة شراء (recommended), today's date, refund 0; the only branch / warehouse chosen by itself for the
// not-linked kind.
export function getInitialForm(ret, lists, invoiceId = "") {
  const branchId = lists.branches.length === 1 ? lists.branches[0].id : "";
  const empty = {
    kind: "linked",
    returnDate: todayDay(),
    reason: "",
    notes: "",
    refundAmount: "0",
    filterSupplierId: "",
    purchaseInvoiceId: invoiceId,
    quantities: {},
    supplierId: "",
    branchId,
    warehouseId: autoWarehouseId(lists.inventories, branchId),
    discountType: "percent",
    discount: "0",
    tax: "0",
    lines: [newLine()],
  };
  if (!ret) return empty;

  const common = {
    ...empty,
    returnDate: toDay(ret.returnDate),
    reason: ret.reason ?? "",
    notes: ret.notes ?? "",
    refundAmount: String(ret.refundAmount ?? "0"),
  };
  if (ret.purchaseInvoiceId) {
    return {
      ...common,
      kind: "linked",
      purchaseInvoiceId: ret.purchaseInvoiceId,
      quantities: quantitiesFromLines(ret.lines),
    };
  }
  return {
    ...common,
    kind: "free",
    purchaseInvoiceId: "",
    supplierId: ret.supplierId,
    branchId: ret.branchId,
    warehouseId: ret.warehouseId,
    ...discountFromServer(ret),
    tax: String(ret.taxPercent ?? "0"),
    lines: ret.lines.map((line) => lineFromServer(line, line.unitCost)),
  };
}

// What counts for "unsaved changes": the common fields + the fields of ONE kind (the current one), without the
// screen-only fields (the picker's supplier filter, an opened notes box, an added empty row).
function comparable(form, kind) {
  const common = [form.returnDate, form.reason, form.notes, form.refundAmount];
  if (kind === "linked") {
    const rows = Object.entries(form.quantities)
      .filter(([, row]) => !isBlank(row.quantity) || !isBlank(row.notes))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, row]) => [id, row.quantity, row.notes]);
    return JSON.stringify([common, form.purchaseInvoiceId, rows]);
  }
  const lines = filledLineIndexes(form.lines).map((index) => {
    const line = form.lines[index];
    return [line.productId, line.itemUnitId, line.quantity, line.price, line.notes];
  });
  return JSON.stringify([
    common,
    form.supplierId,
    form.branchId,
    form.warehouseId,
    form.discountType,
    form.discount,
    form.tax,
    lines,
  ]);
}

export function isFormDirty(form, initialForm) {
  return comparable(form, form.kind) !== comparable(initialForm, form.kind);
}

// ─── Linked: the invoice's lines ─────────────────────────────────────────────────────────────────────────────

// The return price of one invoice line: its total after the LINE discount / its quantity, 4 decimals
// (the server: unitCost = round4(lineTotal / quantity)).
export function invoiceUnitCost(invoiceLine) {
  const quantity = Number(invoiceLine.quantity);
  return quantity > 0 ? roundHalfUp(Number(invoiceLine.lineTotal) / quantity, 4) : 0;
}

// The typed quantity of a row as a number (> 0), or null (empty / not a number).
export function rowQuantity(form, lineId) {
  const quantity = toNumber(form.quantities[lineId]?.quantity);
  return quantity !== null && quantity > 0 ? quantity : null;
}

// The invoice line ids, in order, whose row has a quantity: the lines that are SENT. The server's "lines.N" is
// sentLineIds(...)[N].
export function sentLineIds(form, invoice) {
  return (invoice?.lines ?? [])
    .map((line) => line.id)
    .filter((lineId) => !isBlank(form.quantities[lineId]?.quantity));
}

// The invoice's discount as a SHARE of this return (the server: round2(subTotal × invoice discountValue /
// invoice subTotal), 0 when the invoice subTotal is 0).
export function discountShare(subTotal, invoice) {
  const invoiceSubTotal = Number(invoice.subTotal);
  if (!(invoiceSubTotal > 0)) return 0;
  return roundHalfUp((subTotal * Number(invoice.discountValue)) / invoiceSubTotal, 2);
}

// Linked preview: { subTotal, discountValue, taxValue, netTotal, lineTotals: { [invoiceLineId]: total | null } }.
function getLinkedPreview(form, invoice) {
  const lineTotals = {};
  let sum = 0;
  for (const line of invoice?.lines ?? []) {
    const quantity = rowQuantity(form, line.id);
    const total =
      quantity === null
        ? null
        : calcLineTotal({ quantity: String(quantity), price: String(invoiceUnitCost(line)), discount: "" });
    lineTotals[line.id] = total;
    if (total !== null) sum += total;
  }
  const subTotal = roundHalfUp(sum, 2);
  if (!invoice) return { subTotal, discountValue: 0, taxValue: 0, netTotal: subTotal, lineTotals };
  const discountValue = discountShare(subTotal, invoice);
  const taxValue = roundHalfUp(((subTotal - discountValue) * Number(invoice.taxPercent)) / 100, 2);
  const netTotal = roundHalfUp(subTotal - discountValue + taxValue, 2);
  return { subTotal, discountValue, taxValue, netTotal, lineTotals };
}

// ─── Both kinds ──────────────────────────────────────────────────────────────────────────────────────────────

// The live preview of the totals (the server computes the real ones when saving).
// Linked: the invoice's discount share + the invoice's tax %. Not linked: the typed discount / tax, like an invoice.
export function getPreview(form, invoice) {
  if (form.kind === "linked") return getLinkedPreview(form, invoice);
  const lineTotals = form.lines.map((line) => calcLineTotal({ ...line, discount: "" }));
  const totals = calcDocumentTotals(
    lineTotals.filter((total) => total !== null),
    { discountType: form.discountType, discount: form.discount, tax: form.tax },
  );
  return { ...totals, lineTotals };
}

// Client validation.
// invalidDates = DateInput's flags { returnDate }. linked = { invoice, returnable } (the loaded invoice, or nulls).
// → { errors (header), lineErrors (not linked: per row), rowErrors (linked: per invoice line id), linesError, ok }
export function validateForm(form, invalidDates, linked = {}) {
  const errors = {};
  const { invoice, returnable } = linked;
  const isLinked = form.kind === "linked";

  if (invalidDates.returnDate) errors.returnDate = "تاريخ غير صحيح";
  else if (!form.returnDate) errors.returnDate = "تاريخ المرتجع مطلوب";
  else if (isLinked && invoice && form.returnDate < toDay(invoice.invoiceDate)) errors.returnDate = RETURN_BEFORE_INVOICE;

  if (form.reason.trim().length > REASON_MAX) errors.reason = `الحد الأقصى ${REASON_MAX} حرف`;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;

  const preview = getPreview(form, invoice);
  const refundError = validateMoney(form.refundAmount, { min: 0 });
  if (refundError) errors.refundAmount = refundError;
  else if (Number(form.refundAmount || 0) > preview.netTotal) errors.refundAmount = REFUND_TOO_MUCH;

  let lineErrors = [];
  const rowErrors = {};
  let linesError = "";

  if (isLinked) {
    if (!form.purchaseInvoiceId) errors.purchaseInvoiceId = "اختر فاتورة الشراء";
    else if (!invoice || !returnable) errors.purchaseInvoiceId = "تعذر تحميل بنود الفاتورة";
    const remaining = new Map((returnable?.lines ?? []).map((line) => [line.lineId, Number(line.remainingQuantity)]));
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
    if (invoice && filled === 0) linesError = NO_QUANTITY;
  } else {
    if (!form.supplierId) errors.supplierId = "اختر المورد";
    if (!form.branchId) errors.branchId = "اختر الفرع";
    if (!form.warehouseId) errors.warehouseId = "اختر المخزن";
    Object.assign(errors, validateDiscountAndTax(form, preview.subTotal));
    const lines = validateLines(form.lines);
    lineErrors = lines.errors;
    if (lines.filledCount === 0) linesError = "يجب إضافة بند واحد على الأقل";
  }

  const hasLineErrors =
    lineErrors.some((lineError) => Object.keys(lineError).length > 0) || Object.keys(rowErrors).length > 0;
  return {
    errors,
    lineErrors,
    rowErrors,
    linesError,
    ok: Object.keys(errors).length === 0 && !hasLineErrors && !linesError,
  };
}
