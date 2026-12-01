// Plain functions of the manual journal entry form (JournalEntryForm / components/EntryEditor): starting values, the
// unsaved-changes check, the live totals, the client validation and the server error fields.
// No React, no API calls. The body sent to the API is built in journalEntriesApi.js (from the helpers here).
// Docs: ../backend/doc/week4/journal-entries.txt ("The rules of every entry").
//
// The form object (amounts are the typed TEXT, like every money input):
//   { entryDate, description, branchId, lines: [line objects] }
// One line:
//   { key,                                  // React key (never sent)
//     accountId, customerId, supplierId,    // "" = not chosen; customer only on 1103, supplier only on 2101
//     description, debit, credit,           // a line is a debit OR a credit (typing one clears the other)
//     savedAccountName, savedCustomerName, savedSupplierName } // edit: names from the entry ("(محذوف)")
import { toDay, todayDay } from "../../utils/dates";
import { validateMoney } from "../../utils/money";

export const DESCRIPTION_MAX = 500;
export const LINE_DESCRIPTION_MAX = 250;

// Fixed account ids (week4flow §1.1): the lines that need a customer / supplier, and the stock account that a
// manual entry can never use (hidden from the account list).
export const CUSTOMERS_ACCOUNT_ID = "acc-1103";
export const SUPPLIERS_ACCOUNT_ID = "acc-2101";
export const INVENTORY_ACCOUNT_ID = "acc-1104";

// Server errors → the form (EntryEditor's handleSaveError):
// a server line field ("lines.N.<field>") → the key of the row's errors (a whole line "lines.N" → "line");
export const LINE_FIELDS = {
  accountId: "accountId",
  customerId: "customerId",
  supplierId: "supplierId",
  debit: "debit",
  credit: "credit",
  description: "description",
};
// a server header field → the form field that shows its error;
export const HEADER_FIELDS = { entryDate: "entryDate", description: "description", branchId: "branchId" };
// a choice that no longer exists (DOES_NOT_EXIST): what to clear (a line: on that row).
export const CLEAR_ON_MISSING = {
  branchId: { branchId: "" },
};
export const CLEAR_LINE_ON_MISSING = {
  accountId: { accountId: "", customerId: "", supplierId: "", savedAccountName: "", savedCustomerName: "", savedSupplierName: "" },
  customerId: { customerId: "", savedCustomerName: "" },
  supplierId: { supplierId: "", savedSupplierName: "" },
};

let lastKey = 0;

// A new empty line.
export function newEntryLine() {
  lastKey += 1;
  return {
    key: `entry-line-${lastKey}`,
    accountId: "",
    customerId: "",
    supplierId: "",
    description: "",
    debit: "",
    credit: "",
    savedAccountName: "",
    savedCustomerName: "",
    savedSupplierName: "",
  };
}

// A saved line → a form line. The side with 0 stays empty.
function lineFromServer(line) {
  return {
    ...newEntryLine(),
    accountId: line.accountId,
    customerId: line.customerId ?? "",
    supplierId: line.supplierId ?? "",
    description: line.description ?? "",
    debit: Number(line.debit) > 0 ? String(line.debit) : "",
    credit: Number(line.credit) > 0 ? String(line.credit) : "",
    savedAccountName: line.account ? `${line.account.code} — ${line.account.name}` : "",
    savedCustomerName: line.customer?.name ?? "",
    savedSupplierName: line.supplier?.name ?? "",
  };
}

// Starting values. entry = the saved entry (edit) or null (new: today, no branch, 2 empty rows).
export function getInitialForm(entry) {
  if (!entry) {
    return { entryDate: todayDay(), description: "", branchId: "", lines: [newEntryLine(), newEntryLine()] };
  }
  return {
    entryDate: toDay(entry.entryDate),
    description: entry.description ?? "",
    branchId: entry.branchId ?? "",
    lines: entry.lines.map(lineFromServer),
  };
}

function isBlank(text) {
  return String(text ?? "").trim() === "";
}

// An empty row (no account, no amount, no description): ignored on save (not validated, not sent).
export function isEmptyEntryLine(line) {
  return !line.accountId && isBlank(line.debit) && isBlank(line.credit) && isBlank(line.description);
}

// The form indexes of the rows that are sent, in order: the server's "lines.N" = form row filledEntryIndexes(lines)[N].
export function filledEntryIndexes(lines) {
  return lines.flatMap((line, index) => (isEmptyEntryLine(line) ? [] : [index]));
}

// What counts for "unsaved changes": the header + the filled rows without the screen-only fields.
function comparable(form) {
  const lines = filledEntryIndexes(form.lines).map((index) => {
    const line = form.lines[index];
    return [line.accountId, line.customerId, line.supplierId, line.description.trim(), line.debit, line.credit];
  });
  return JSON.stringify({ ...form, description: form.description.trim(), lines });
}

export function isFormDirty(form, initialForm) {
  return comparable(form) !== comparable(initialForm);
}

// A typed amount → whole cents (0 for empty or invalid text): sums in integers, so 0.1 + 0.2 is exactly 0.30.
function toCents(text) {
  if (isBlank(text) || validateMoney(text, { min: 0 })) return 0;
  return Math.round(Number(text) * 100);
}

// The live totals under the lines, in CENTS: { debitCents, creditCents, differenceCents (debit − credit) }.
export function getTotals(lines) {
  let debitCents = 0;
  let creditCents = 0;
  for (const line of lines) {
    debitCents += toCents(line.debit);
    creditCents += toCents(line.credit);
  }
  return { debitCents, creditCents, differenceCents: debitCents - creditCents };
}

// Does the account need a customer / a supplier on its line?
export function needsCustomer(accountId) {
  return accountId === CUSTOMERS_ACCOUNT_ID;
}
export function needsSupplier(accountId) {
  return accountId === SUPPLIERS_ACCOUNT_ID;
}

// The checks of one filled row → its errors ({} when valid).
function validateLine(line) {
  const errors = {};
  if (!line.accountId) errors.accountId = "اختر الحساب";
  if (needsCustomer(line.accountId) && !line.customerId) errors.customerId = "اختر العميل";
  if (needsSupplier(line.accountId) && !line.supplierId) errors.supplierId = "اختر المورد";
  if (line.description.trim().length > LINE_DESCRIPTION_MAX) errors.description = `الحد الأقصى ${LINE_DESCRIPTION_MAX} حرف`;

  const debitError = validateMoney(line.debit, { min: 0 });
  const creditError = validateMoney(line.credit, { min: 0 });
  if (debitError) errors.debit = debitError;
  if (creditError) errors.credit = creditError;
  if (!debitError && !creditError) {
    const hasDebit = Number(line.debit || 0) > 0;
    const hasCredit = Number(line.credit || 0) > 0;
    if (!hasDebit && !hasCredit) errors.debit = "أدخل المبلغ في مدين أو دائن";
    else if (hasDebit && hasCredit) errors.credit = "السطر يكون مدينًا أو دائنًا فقط، وليس الاثنين";
  }
  return errors;
}

// Client validation. invalidDate = DateInput's flag (half typed / impossible date).
// → { errors (header), lineErrors (per row), linesError (fewer than 2 rows / not balanced), ok }
// linesError is checked only when every row is valid (an invalid amount is not in the totals).
export function validateForm(form, invalidDate) {
  const errors = {};
  if (invalidDate) errors.entryDate = "تاريخ غير صحيح";
  else if (!form.entryDate) errors.entryDate = "تاريخ القيد مطلوب";
  const description = form.description.trim();
  if (!description || description.length > DESCRIPTION_MAX) errors.description = `البيان مطلوب (${DESCRIPTION_MAX} حرف بحد أقصى)`;

  const filled = filledEntryIndexes(form.lines);
  const lineErrors = form.lines.map(() => ({}));
  let hasLineErrors = false;
  for (const index of filled) {
    lineErrors[index] = validateLine(form.lines[index]);
    if (Object.keys(lineErrors[index]).length > 0) hasLineErrors = true;
  }

  let linesError = "";
  if (filled.length < 2) linesError = "القيد يحتاج سطرين على الأقل: مدين ودائن";
  else if (!hasLineErrors && getTotals(form.lines).differenceCents !== 0) {
    linesError = "القيد غير متوازن: مجموع المدين لا يساوي مجموع الدائن";
  }

  return {
    errors,
    lineErrors,
    linesError,
    fieldsInvalid: Object.keys(errors).length > 0 || hasLineErrors,
    ok: Object.keys(errors).length === 0 && !hasLineErrors && !linesError,
  };
}
