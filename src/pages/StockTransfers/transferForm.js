// Plain functions of the stock transfer pages (StockTransferForm / components/TransferEditor / the list): starting
// values, the unsaved-changes check, the client validation, the warehouse options and the server error fields.
// No React, no API calls. The body is built in stockTransfersApi.js; the stock checks are utils/documentStock.js.
//
// The form object (the quantity is the typed text):
//   { transferDate, fromWarehouseId, toWarehouseId, notes,
//     lines: [line objects, utils/documentLines.js — price / discount stay empty: a transfer has no prices] }
import { toDay, todayDay } from "../../utils/dates";
import { filledLineIndexes, lineFromServer, newLine, validateLines } from "../../utils/documentLines";

export const NOTES_MAX = 500;
// Transfers that can still be edited / deleted (week3flow §6.4): only a draft.
export const EDITABLE_STATUSES = ["DRAFT"];
export const SAME_WAREHOUSE = "اختر مخزنًا مختلفًا عن المخزن المحوَّل منه";

// Server errors → the form (TransferEditor's handleSaveError):
// a server line field → the field name of the line object (utils/documentLines.js);
export const LINE_FIELDS = {
  productId: "productId",
  itemUnitId: "itemUnitId",
  quantity: "quantity",
  notes: "notes",
};
// a server header field → the form field that shows its error;
export const HEADER_FIELDS = {
  transferDate: "transferDate",
  fromWarehouseId: "fromWarehouseId",
  toWarehouseId: "toWarehouseId",
  notes: "notes",
};
// a dropdown choice that no longer exists (DOES_NOT_EXIST): what to clear.
export const CLEAR_ON_MISSING = {
  fromWarehouseId: { fromWarehouseId: "" },
  toWarehouseId: { toWarehouseId: "" },
};

// Every warehouse as a Select option "<warehouse> — <branch>" (a transfer may go to another branch).
// inventories = GET /inventory (each has branchId), branches = GET /branch.
export function toWarehouseOptions(inventories, branches) {
  const branchNames = new Map(branches.map((branch) => [branch.id, branch.name]));
  return inventories.map((inventory) => ({
    value: inventory.id,
    label: branchNames.has(inventory.branchId)
      ? `${inventory.name} — ${branchNames.get(inventory.branchId)}`
      : inventory.name,
  }));
}

// "<warehouse> — <branch>" of a saved transfer's warehouse ({ name, branch }), for "(محذوف)".
export function savedWarehouseName(warehouse) {
  if (!warehouse) return "";
  return warehouse.branch?.name ? `${warehouse.name} — ${warehouse.branch.name}` : warehouse.name;
}

// Starting values. transfer = the saved transfer (edit) or null (new): today's date, no warehouses, one empty line.
// The saved lines have no price: lineFromServer gets "" (the price stays empty and is never sent).
export function getInitialForm(transfer) {
  if (!transfer) {
    return { transferDate: todayDay(), fromWarehouseId: "", toWarehouseId: "", notes: "", lines: [newLine()] };
  }
  return {
    transferDate: toDay(transfer.transferDate),
    fromWarehouseId: transfer.fromWarehouseId,
    toWarehouseId: transfer.toWarehouseId,
    notes: transfer.notes ?? "",
    lines: transfer.lines.map((line) => lineFromServer(line, "")),
  };
}

// What counts for "unsaved changes": the header + the filled lines' product / unit / quantity / notes (an added
// empty row or an opened notes box alone is not a change).
function comparable(form) {
  const lines = filledLineIndexes(form.lines).map((index) => {
    const line = form.lines[index];
    return [line.productId, line.itemUnitId, line.quantity, line.notes];
  });
  return JSON.stringify({
    transferDate: form.transferDate,
    fromWarehouseId: form.fromWarehouseId,
    toWarehouseId: form.toWarehouseId,
    notes: form.notes,
    lines,
  });
}

export function isFormDirty(form, initialForm) {
  return comparable(form) !== comparable(initialForm);
}

// Client validation. dateInvalid = DateInput's flag (half typed / impossible date).
// → { errors (header fields), lineErrors (per row), linesError, ok }
export function validateForm(form, dateInvalid) {
  const errors = {};
  if (dateInvalid) errors.transferDate = "تاريخ غير صحيح";
  else if (!form.transferDate) errors.transferDate = "تاريخ التحويل مطلوب";

  if (!form.fromWarehouseId) errors.fromWarehouseId = "اختر المخزن المحوَّل منه";
  if (!form.toWarehouseId) errors.toWarehouseId = "اختر المخزن المحوَّل إليه";
  else if (form.toWarehouseId === form.fromWarehouseId) errors.toWarehouseId = SAME_WAREHOUSE;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;

  // The lines: the shared checks without the price / discount ones.
  const lines = validateLines(form.lines, { requirePrice: false });
  const linesError = lines.filledCount === 0 ? "يجب إضافة بند واحد على الأقل" : "";

  return {
    errors,
    lineErrors: lines.errors,
    linesError,
    ok: Object.keys(errors).length === 0 && !lines.hasErrors && !linesError,
  };
}
