// Plain functions of the maintenance order pages (the list, MaintenanceOrderForm / components/MaintenanceEditor, the
// details and its parts card): starting values, the unsaved-changes check, the client validation, the parts rows,
// the invoice options and "عندنا من N يوم". No React, no API calls. The body is built in maintenanceOrdersApi.js;
// the error texts are maintenanceErrors.js.
// NOT named maintenanceOrderForm.js: on Windows (case-insensitive) the lazy import of MaintenanceOrderForm would load it.
// Docs: ../backend/doc/week8/maintenance-orders.txt + FRONTEND_WEEK8_READ_FIRST PART 3.
//
// The form object (typed text):
//   { branchId, customerId, productId, salesInvoiceId, serialNumber, receivedDate, expectedDate, complaint,
//     technicianId, notes, diagnosis (edit only) }
// A part row = a line object of utils/documentLines.js + warehouseId.
import { toDay, todayDay } from "../../utils/dates";
import { filledLineIndexes, lineFromServer, newLine, validateLines } from "../../utils/documentLines";
import { formatDay, formatMoney } from "../../utils/format";

export const TEXT_MAX = 500;
export const SERIAL_MAX = 100;
export const REASON_MAX = 250;
// RECEIVED / IN_REPAIR / READY: the order is still with us (edit, parts, cancel).
export const OPEN_STATUSES = ["RECEIVED", "IN_REPAIR", "READY"];
export const FUTURE_DATE_TEXT = "تاريخ الاستلام مينفعش يكون في المستقبل";
export const NOT_ON_INVOICE_TEXT = "الفاتورة دي مفيهاش الصنف ده";

// ---- The receive / edit form ----

// Starting values: the saved order (edit) or today + the only branch (a scoped user's own) + nothing else.
export function getInitialForm(order, branches) {
  if (!order) {
    return {
      branchId: branches.length === 1 ? branches[0].id : "",
      customerId: "",
      productId: "",
      salesInvoiceId: "",
      serialNumber: "",
      receivedDate: todayDay(),
      expectedDate: "",
      complaint: "",
      technicianId: "",
      notes: "",
      diagnosis: "",
    };
  }
  return {
    branchId: order.branchId,
    customerId: order.customerId,
    productId: order.productId,
    salesInvoiceId: order.salesInvoiceId ?? "",
    serialNumber: order.serialNumber ?? "",
    receivedDate: toDay(order.receivedDate),
    expectedDate: toDay(order.expectedDate),
    complaint: order.complaint ?? "",
    technicianId: order.technicianId ?? "",
    notes: order.notes ?? "",
    diagnosis: order.diagnosis ?? "",
  };
}

export function isFormDirty(form, initialForm) {
  return Object.keys(initialForm).some((key) => form[key] !== initialForm[key]);
}

// Client validation. invalid = { receivedDate, expectedDate } (DateInput's flags); notOnInvoice = the chosen invoice
// was loaded and the device is not on it. → { errors, ok }
export function validateForm(form, invalid, notOnInvoice) {
  const errors = {};
  if (!form.branchId) errors.branchId = "اختر الفرع";
  if (!form.customerId) errors.customerId = "اختر العميل";
  if (!form.productId) errors.productId = "اختر الصنف";
  if (notOnInvoice) errors.salesInvoiceId = NOT_ON_INVOICE_TEXT;
  if (invalid.receivedDate) errors.receivedDate = "تاريخ غير صحيح";
  else if (!form.receivedDate) errors.receivedDate = "تاريخ الاستلام مطلوب";
  else if (form.receivedDate > todayDay()) errors.receivedDate = FUTURE_DATE_TEXT;
  if (invalid.expectedDate) errors.expectedDate = "تاريخ غير صحيح";
  if (!form.complaint.trim()) errors.complaint = "اكتب الشكوى";
  else if (form.complaint.trim().length > TEXT_MAX) errors.complaint = `الحد الأقصى ${TEXT_MAX} حرف`;
  if (form.serialNumber.trim().length > SERIAL_MAX) errors.serialNumber = `الحد الأقصى ${SERIAL_MAX} حرف`;
  for (const key of ["notes", "diagnosis"]) {
    if (form[key].trim().length > TEXT_MAX) errors[key] = `الحد الأقصى ${TEXT_MAX} حرف`;
  }
  return { errors, ok: Object.keys(errors).length === 0 };
}

// «فاتورة البيع» / «ربط فاتورة الأجرة» options: "SI-2026-000006 — 7 ديسمبر 2026 — 1,482.00".
export function toInvoiceOptions(invoices) {
  return invoices.map((invoice) => ({
    value: invoice.id,
    label: `${invoice.code} — ${formatDay(invoice.invoiceDate)} — ${formatMoney(invoice.netTotal)}`,
    keywords: invoice.code,
  }));
}

// ---- The list ----

// Whole days between two "YYYY-MM-DD" days (plain UTC day math: no time zone can shift it).
function daysBetween(from, to) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// An OPEN order of the list: how many days it has been with us (today − receivedDate, like the server's daysOpen of
// GET /:id; the list items carry no daysOpen). A delivered / cancelled order → null.
export function listDaysOpen(order) {
  if (!OPEN_STATUSES.includes(order.status)) return null;
  return Math.max(daysBetween(toDay(order.receivedDate), todayDay()), 0);
}

// ---- The spare parts (قطع الغيار) ----

function newPartLine() {
  return { ...newLine(), warehouseId: "" };
}

// The saved parts → part rows (no price: parts have none). No parts → one empty row.
export function partsFromServer(parts) {
  if (parts.length === 0) return [newPartLine()];
  return parts.map((part) => ({ ...lineFromServer({ ...part, notes: null }, ""), warehouseId: part.warehouseId }));
}

// What counts for "unsaved parts": the filled rows (an added empty row alone is not a change).
function comparableParts(lines) {
  return JSON.stringify(
    filledLineIndexes(lines).map((index) => {
      const line = lines[index];
      return [line.productId, line.itemUnitId, line.quantity, line.warehouseId ?? ""];
    }),
  );
}

export function arePartsDirty(lines, savedLines) {
  return comparableParts(lines) !== comparableParts(savedLines);
}

// The shared line checks (no price) + «المخزن» per row. No filled row is fine: [] clears the parts.
// → { lineErrors, ok }
export function validateParts(lines) {
  const checked = validateLines(lines, { requirePrice: false });
  const lineErrors = [...checked.errors];
  let missingWarehouse = false;
  for (const index of filledLineIndexes(lines)) {
    if (!lines[index].warehouseId) {
      lineErrors[index] = { ...lineErrors[index], warehouseId: "اختر المخزن" };
      missingWarehouse = true;
    }
  }
  return { lineErrors, ok: !checked.hasErrors && !missingWarehouse };
}
