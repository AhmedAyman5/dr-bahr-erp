// Plain functions of the purchase invoice pages (PurchaseInvoiceForm / components/InvoiceEditor / details):
// starting values, the unsaved-changes check, the live totals preview (+ the paid / remaining rows), the client
// validation, the server error fields, the duplicate supplier-bill check and the expiry checks. No React, no API
// calls. The body is built in purchaseInvoicesApi.js.
//
// The form object (every number is the typed text):
//   { invoiceDate, supplierId, supplierInvoiceNumber, paymentType: "" | "CASH" | "CREDIT", dueDate,
//     branchId, warehouseId, currencyId, exchangeRate, notes,
//     discountType: "percent" | "amount", discount, paidAmount, lines: [line objects, utils/documentLines.js] }
// Week 9: no header tax: every line has its own taxPercent (from the product, editable; doc/week9/tax-per-line.txt).
import { toDay, todayDay } from "../../utils/dates";
import { calcDocumentTotals, calcLineTotal, roundHalfUp } from "../../utils/documentTotals";
import { filledLineIndexes, isEmptyLine, lineFromServer, newLine, validateLines } from "../../utils/documentLines";
import { autoWarehouseId, discountFromServer, getDefaultCurrency, validateDiscount } from "../../utils/documents";
import { validateMoney } from "../../utils/money";

export const NOTES_MAX = 500;
export const BATCH_MAX = 50;
// Invoices that can still be edited / deleted (week2flow §6.2): only a draft.
export const EDITABLE_STATUSES = ["DRAFT"];
const EXPIRY_REQUIRED = "تاريخ الصلاحية مطلوب لهذا الصنف";
export const PAID_TOO_MUCH = "المدفوع أكبر من صافي الفاتورة";
export const DUE_BEFORE_INVOICE = "تاريخ الاستحقاق لا يمكن أن يكون قبل تاريخ الفاتورة";

// Server errors → the form (InvoiceEditor's handleSaveError):
// a server line field → the field name of the line object (utils/documentLines.js);
export const LINE_FIELDS = {
  productId: "productId",
  itemUnitId: "itemUnitId",
  quantity: "quantity",
  unitCost: "price",
  discountPercent: "discount",
  discountValue: "discount",
  batchNumber: "batchNumber",
  expiryDate: "expiryDate",
  taxPercent: "taxPercent",
  notes: "notes",
};
// a server header field → the form field that shows its error;
export const HEADER_FIELDS = {
  supplierId: "supplierId",
  supplierInvoiceNumber: "supplierInvoiceNumber",
  invoiceDate: "invoiceDate",
  dueDate: "dueDate",
  paymentType: "paymentType",
  branchId: "branchId",
  warehouseId: "warehouseId",
  currencyId: "currencyId",
  exchangeRate: "exchangeRate",
  discountPercent: "discount",
  discountValue: "discount",
  paidAmount: "paidAmount",
  notes: "notes",
};
// a dropdown choice that no longer exists (DOES_NOT_EXIST): what to clear.
export const CLEAR_ON_MISSING = {
  supplierId: { supplierId: "" },
  branchId: { branchId: "", warehouseId: "" },
  warehouseId: { warehouseId: "" },
  currencyId: { currencyId: "", exchangeRate: "" },
};

// Starting values. invoice = the saved invoice (edit) or null (new). lists = { branches, inventories, currencies }.
// New: today's date, no payment type (the user must choose), the only branch / warehouse chosen by itself,
// the default currency, one empty line. Edit: every line keeps its saved rate (an old draft: its document's rate).
export function getInitialForm(invoice, lists) {
  const defaultCurrency = getDefaultCurrency(lists.currencies);
  if (!invoice) {
    const branchId = lists.branches.length === 1 ? lists.branches[0].id : "";
    return {
      invoiceDate: todayDay(),
      supplierId: "",
      supplierInvoiceNumber: "",
      paymentType: "",
      dueDate: "",
      branchId,
      warehouseId: autoWarehouseId(lists.inventories, branchId),
      currencyId: defaultCurrency?.id ?? "",
      exchangeRate: "",
      notes: "",
      discountType: "percent",
      discount: "0",
      paidAmount: "0",
      lines: [newLine()],
    };
  }
  const isDefaultCurrency = invoice.currencyId === defaultCurrency?.id;
  return {
    invoiceDate: toDay(invoice.invoiceDate),
    supplierId: invoice.supplierId,
    supplierInvoiceNumber: invoice.supplierInvoiceNumber ?? "",
    paymentType: invoice.paymentType,
    dueDate: toDay(invoice.dueDate),
    branchId: invoice.branchId,
    warehouseId: invoice.warehouseId,
    currencyId: invoice.currencyId,
    exchangeRate: isDefaultCurrency ? "" : String(invoice.exchangeRate),
    notes: invoice.notes ?? "",
    ...discountFromServer(invoice),
    paidAmount: invoice.paymentType === "CREDIT" ? String(invoice.paidAmount) : "0",
    lines: invoice.lines.map((line) => lineFromServer(line, line.unitCost)),
  };
}

// What counts for "unsaved changes": the header + the filled lines without the screen-only fields
// (an added empty row, an opened notes / batch box alone is not a change).
function comparable(form) {
  const lines = filledLineIndexes(form.lines).map((index) => {
    const line = form.lines[index];
    return [
      line.productId,
      line.itemUnitId,
      line.quantity,
      line.price,
      line.discountType,
      line.discount,
      line.taxPercent,
      line.notes,
      line.batchNumber,
      line.expiryDate,
    ];
  });
  return JSON.stringify({ ...form, lines });
}

export function isFormDirty(form, initialForm) {
  return comparable(form) !== comparable(initialForm) || form.lines.some((line) => line.expiryInvalid);
}

// Text → number for the paid preview ("" = 0), or null when it is not a valid amount.
function paidNumber(text) {
  const value = String(text ?? "").trim();
  if (value === "") return 0;
  return /^\d+(\.\d+)?$/.test(value) ? Number(value) : null;
}

// The live preview: { subTotal, discountValue, taxValue, netTotal, taxPercent, taxes, paid, remaining } (numbers,
// every line at its own rate) + the total of every row (null when it can't be computed). paid / remaining: null until a payment type is chosen (or an invalid
// paid amount). نقدي: paid = the net total. The server computes the real values when saving.
export function getPreview(form) {
  const lineTotals = form.lines.map((line) => calcLineTotal(line));
  const totals = calcDocumentTotals(
    form.lines.map((line, index) => ({ lineTotal: lineTotals[index], taxPercent: line.taxPercent })),
    { discountType: form.discountType, discount: form.discount },
  );
  let paid = null;
  if (form.paymentType === "CASH") paid = totals.netTotal;
  if (form.paymentType === "CREDIT") paid = paidNumber(form.paidAmount);
  const remaining = paid === null ? null : roundHalfUp(totals.netTotal - paid, 2);
  return { ...totals, paid, remaining, lineTotals };
}

// المدفوع / المتبقي under الصافي (TotalsBox extraRows): نقدي = paid in full; آجل = the paid input + the remaining;
// no payment type chosen → no rows. paidInput = { error, disabled, onChange(paidAmount) } of the آجل input.
export function getPaymentRows(form, preview, paidInput) {
  if (form.paymentType === "CASH") {
    return [
      { key: "paid", label: "المدفوع", value: preview.paid, hint: "مدفوع بالكامل" },
      { key: "remaining", label: "المتبقي", value: 0 },
    ];
  }
  if (form.paymentType === "CREDIT") {
    return [
      {
        key: "paid",
        label: "المدفوع",
        input: {
          value: form.paidAmount,
          onChange: paidInput.onChange,
          error: paidInput.error,
          disabled: paidInput.disabled,
        },
      },
      { key: "remaining", label: "المتبقي", value: preview.remaining, strong: true },
    ];
  }
  return [];
}

// The lines table (components/LineExpiryFields): is the expiry date input shown? Always for a product with
// hasExpiryDate; for another product only while a date is filled / half typed (nothing hidden is ever sent).
export function showsExpiryInput(line, product) {
  return Boolean(product?.hasExpiryDate) || Boolean(line.expiryDate) || line.expiryInvalid;
}

// Is the batch input shown? Always for a product with hasExpiryDate; otherwise after "+ رقم التشغيلة" or when filled.
export function showsBatchInput(line, product) {
  return Boolean(product?.hasExpiryDate) || line.batchOpen || line.batchNumber.trim() !== "";
}

// LinesTable's getLineLinks: "+ رقم التشغيلة" next to "+ ملاحظة للبند" for a STOCK product whose batch input is not
// shown yet. update = the row's update function (LinesTable).
export function getBatchLinks(line, product, update) {
  if (product?.itemType !== "STOCK" || showsBatchInput(line, product)) return [];
  return [{ key: "batch", label: "+ رقم التشغيلة", onClick: () => update({ batchOpen: true }) }];
}

// "منتهي الصلاحية": the goods expire before the invoice date (a warning only: saving is allowed).
export function isExpiredOnInvoiceDate(expiryDate, invoiceDate) {
  return Boolean(expiryDate && invoiceDate && expiryDate < invoiceDate);
}

// Client validation.
// invalidDates = DateInput's flags { invoiceDate, dueDate } (half typed / impossible).
// productById = Map of the products (hasExpiryDate), defaultCurrencyId = the default currency.
// → { errors (header fields), lineErrors (per row), linesError, ok }
export function validateForm(form, invalidDates, productById, defaultCurrencyId) {
  const errors = {};
  const isCredit = form.paymentType === "CREDIT";
  if (!form.supplierId) errors.supplierId = "اختر المورد";

  if (invalidDates.invoiceDate) errors.invoiceDate = "تاريخ غير صحيح";
  else if (!form.invoiceDate) errors.invoiceDate = "تاريخ الفاتورة مطلوب";

  if (!form.paymentType) errors.paymentType = "اختر طريقة الدفع";
  // The due date is only shown (and sent) for آجل.
  if (isCredit && invalidDates.dueDate) errors.dueDate = "تاريخ غير صحيح";
  else if (isCredit && form.dueDate && form.invoiceDate && form.dueDate < form.invoiceDate) {
    errors.dueDate = DUE_BEFORE_INVOICE;
  }

  if (!form.branchId) errors.branchId = "اختر الفرع";
  if (!form.warehouseId) errors.warehouseId = "اختر المخزن";
  if (!form.currencyId) errors.currencyId = "اختر العملة";
  else if (form.currencyId !== defaultCurrencyId) {
    const rate = form.exchangeRate.trim();
    const error = rate === "" ? "سعر الصرف مطلوب" : validateMoney(rate, { maxDecimals: 4 });
    if (error) errors.exchangeRate = error;
    else if (Number(rate) <= 0) errors.exchangeRate = "سعر الصرف يجب أن يكون أكبر من صفر";
  }
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;

  const preview = getPreview(form);
  Object.assign(errors, validateDiscount(form, preview.subTotal));

  if (isCredit) {
    const error = validateMoney(form.paidAmount, { min: 0 });
    if (error) errors.paidAmount = error;
    else if (Number(form.paidAmount || 0) > preview.netTotal) errors.paidAmount = PAID_TOO_MUCH;
  }

  // The lines: the shared checks + the invoice ones (expiry date, batch number).
  const lines = validateLines(form.lines, { requireTax: true });
  const lineErrors = lines.errors.map((lineError, index) => {
    const line = form.lines[index];
    if (isEmptyLine(line)) return lineError;
    const next = { ...lineError };
    if (line.expiryInvalid) next.expiryDate = "تاريخ غير صحيح";
    else if (productById.get(line.productId)?.hasExpiryDate && !line.expiryDate) next.expiryDate = EXPIRY_REQUIRED;
    if (line.batchNumber.trim().length > BATCH_MAX) next.batchNumber = `الحد الأقصى ${BATCH_MAX} حرفًا`;
    return next;
  });
  const linesError = lines.filledCount === 0 ? "يجب إضافة بند واحد على الأقل" : "";
  const hasLineErrors = lineErrors.some((lineError) => Object.keys(lineError).length > 0);

  return {
    errors,
    lineErrors,
    linesError,
    ok: Object.keys(errors).length === 0 && !hasLineErrors && !linesError,
  };
}

// The duplicate supplier bill: another invoice (any status) of the same supplier with EXACTLY this
// رقم فاتورة المورد (spaces around it and the letter case ignored). invoices = the search answer
// (it also contains partial matches and matches on the code / notes). → that invoice, or null.
export function findDuplicateInvoice(invoices, supplierInvoiceNumber, ownId) {
  const wanted = supplierInvoiceNumber.trim().toLowerCase();
  if (!wanted) return null;
  return (
    invoices.find(
      (invoice) => invoice.id !== ownId && (invoice.supplierInvoiceNumber ?? "").trim().toLowerCase() === wanted,
    ) ?? null
  );
}

// Details page: the numbers (from 1) of the STOCK lines whose product needs an expiry date and has none.
// Posting refuses them (VALIDATION_FAILED lines.N.expiryDate), e.g. a draft converted from a quotation.
// (SERVICE lines are skipped by the post, so they are not listed here.)
export function getMissingExpiryLines(invoice) {
  return invoice.lines.flatMap((line, index) =>
    line.product?.itemType === "STOCK" && line.product?.hasExpiryDate && !line.expiryDate ? [index + 1] : [],
  );
}
