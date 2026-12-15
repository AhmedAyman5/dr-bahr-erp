// Plain functions of the sales invoice pages (SalesInvoiceForm / components/InvoiceEditor / details): starting
// values, the unsaved-changes check, the live totals preview (+ the paid / remaining rows), the client validation
// and the server error fields. No React, no API calls. The body is built in salesInvoicesApi.js; the price
// suggestion (فئة السعر) is utils/salesPrices.js and the stock checks utils/documentStock.js.
// A copy of pages/PurchaseInvoices/invoiceForm.js without the purchase-only parts (supplier bill number, expiry /
// batch), with the customer instead of the supplier.
//
// The form object (every number is the typed text):
//   { invoiceDate, customerId, paymentType: "" | "CASH" | "CREDIT", dueDate, branchId, warehouseId, currencyId,
//     exchangeRate, notes, discountType: "percent" | "amount", discount, paidAmount,
//     lines: [line objects, utils/documentLines.js (+ the screen-only priceAuto)] }
// Week 9: no header tax: every line has its own taxPercent (from the product, editable; doc/week9/tax-per-line.txt).
import { toDay, todayDay } from "../../utils/dates";
import { calcDocumentTotals, calcLineTotal, roundHalfUp } from "../../utils/documentTotals";
import { filledLineIndexes, lineFromServer, newLine, validateLines } from "../../utils/documentLines";
import { autoWarehouseId, discountFromServer, getDefaultCurrency, validateDiscount } from "../../utils/documents";
import { validateMoney } from "../../utils/money";

export const NOTES_MAX = 500;
// Invoices that can still be edited / deleted (week3flow §6.2): only a draft.
export const EDITABLE_STATUSES = ["DRAFT"];
export const PAID_TOO_MUCH = "المدفوع أكبر من صافي الفاتورة";
export const DUE_BEFORE_INVOICE = "تاريخ الاستحقاق لا يمكن أن يكون قبل تاريخ الفاتورة";

// Server errors → the form (InvoiceEditor's handleSaveError):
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
  customerId: { customerId: "" },
  branchId: { branchId: "", warehouseId: "" },
  warehouseId: { warehouseId: "" },
  currencyId: { currencyId: "", exchangeRate: "" },
};

// Starting values. invoice = the saved invoice (edit) or null (new). lists = { branches, inventories, currencies }.
// New: today's date, no payment type (the user must choose), the only branch / warehouse chosen by itself,
// the default currency, one empty line. Saved lines start as typed prices (no priceAuto) with their saved rates.
export function getInitialForm(invoice, lists) {
  const defaultCurrency = getDefaultCurrency(lists.currencies);
  if (!invoice) {
    const branchId = lists.branches.length === 1 ? lists.branches[0].id : "";
    return {
      invoiceDate: todayDay(),
      customerId: "",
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
    customerId: invoice.customerId,
    paymentType: invoice.paymentType,
    dueDate: toDay(invoice.dueDate),
    branchId: invoice.branchId,
    warehouseId: invoice.warehouseId,
    currencyId: invoice.currencyId,
    exchangeRate: isDefaultCurrency ? "" : String(invoice.exchangeRate),
    notes: invoice.notes ?? "",
    ...discountFromServer(invoice),
    paidAmount: invoice.paymentType === "CREDIT" ? String(invoice.paidAmount) : "0",
    lines: invoice.lines.map((line) => lineFromServer(line, line.unitPrice)),
  };
}

// What counts for "unsaved changes": the header + the filled lines without the screen-only fields
// (an added empty row, an opened notes box, priceAuto alone is not a change; فئة السعر is not in the form).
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

// المدفوع / المتبقي على العميل under الصافي (TotalsBox extraRows): نقدي = paid in full; آجل = the paid input + the
// remaining; no payment type chosen → no rows. paidInput = { error, disabled, onChange(paidAmount) } of the آجل input.
export function getPaymentRows(form, preview, paidInput) {
  if (form.paymentType === "CASH") {
    return [
      { key: "paid", label: "المدفوع", value: preview.paid, hint: "مدفوع بالكامل" },
      { key: "remaining", label: "المتبقي على العميل", value: 0 },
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
      { key: "remaining", label: "المتبقي على العميل", value: preview.remaining, strong: true },
    ];
  }
  return [];
}

// Client validation.
// invalidDates = DateInput's flags { invoiceDate, dueDate } (half typed / impossible).
// defaultCurrencyId = the default currency.
// → { errors (header fields), lineErrors (per row), linesError, ok }
export function validateForm(form, invalidDates, defaultCurrencyId) {
  const errors = {};
  const isCredit = form.paymentType === "CREDIT";
  if (!form.customerId) errors.customerId = "اختر العميل";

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

  // The lines: the shared checks.
  const lines = validateLines(form.lines, { requireTax: true });
  const linesError = lines.filledCount === 0 ? "يجب إضافة بند واحد على الأقل" : "";
  const hasLineErrors = lines.errors.some((lineError) => Object.keys(lineError).length > 0);

  return {
    errors,
    lineErrors: lines.errors,
    linesError,
    ok: Object.keys(errors).length === 0 && !hasLineErrors && !linesError,
  };
}
