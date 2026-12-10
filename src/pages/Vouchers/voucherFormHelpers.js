// Plain functions of the voucher form (VoucherForm / components/VoucherEditor): starting values (+ the ?customer= /
// ?supplier= / ?source= prefill), the unsaved-changes check, the client validation, the cash box default, the party
// lists, the balance preview and the server errors. No React, no API calls (the body is built in vouchersApi.js).
// NOT named voucherForm.js: on Windows (case-insensitive, .js before .jsx) the lazy import of VoucherForm would load it.
// Docs: ../backend/doc/week4/vouchers.txt ("The rules") + FRONTEND_WEEK4_READ_FIRST.txt PART 7.
//
// The form object (the amount is the typed TEXT, like every money input):
//   { voucherDate, branchId, cashAccountId, partyType, customerId, supplierId, accountId, employeeId, amount,
//     reference, notes, cashPicked }   // cashPicked (screen only, never sent): the user chose the cash box → a branch
//                                      // change keeps it
// All four party ids stay in the form; only the one of partyType is sent (PARTY_FIELD).
// Week 7 (FRONTEND_WEEK7_READ_FIRST 0.8): the party «موظف» (EMPLOYEE → employeeId, 1107 سلف وعهد الموظفين); 1107 is
// refused as an ACCOUNT party. A vehicle's custody is a normal cash box here (0.3: the morning custody = a PV with
// the party ACCOUNT on it), never the employee's own debt.
import {
  CUSTOMERS_ACCOUNT_ID,
  EMPLOYEES_ACCOUNT_ID,
  INVENTORY_ACCOUNT_ID,
  SUPPLIERS_ACCOUNT_ID,
  branchCashId,
} from "../../utils/accounts";
import { toDay, todayDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { validateMoney } from "../../utils/money";

export const REFERENCE_MAX = 100;
export const NOTES_MAX = 500;

// Fixed accounts the server refuses as an ACCOUNT party (vouchers.txt "accountId"): customers / suppliers go
// / employees through their own party type, the stock account never takes a voucher. Hidden from the "الحساب" list.
const REFUSED_PARTY_ACCOUNTS = [CUSTOMERS_ACCOUNT_ID, SUPPLIERS_ACCOUNT_ID, INVENTORY_ACCOUNT_ID, EMPLOYEES_ACCOUNT_ID];

// partyType → the ONE id it needs.
export const PARTY_FIELD = { CUSTOMER: "customerId", SUPPLIER: "supplierId", ACCOUNT: "accountId", EMPLOYEE: "employeeId" };

// A party type change clears every party id.
export const NO_PARTY = { customerId: "", supplierId: "", accountId: "", employeeId: "" };

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const AMOUNT_ERROR = "المبلغ يجب أن يكون أكبر من صفر برقمين عشريين بحد أقصى";
const PICK_PARTY = {
  customerId: "اختر العميل",
  supplierId: "اختر المورد",
  accountId: "اختر الحساب",
  employeeId: "اختر الموظف",
};

// The form fields the unsaved-changes check compares (cashPicked is screen state).
const DIRTY_FIELDS = [
  "voucherDate",
  "branchId",
  "cashAccountId",
  "partyType",
  "customerId",
  "supplierId",
  "accountId",
  "employeeId",
  "amount",
  "reference",
  "notes",
];

// The cash box a branch suggests: its own cashAccountId, or 1101 الخزنة الرئيسية when it has none — only when that
// account is in the cash list (else "": the user chooses).
export function branchCashAccountId(branch, cashAccounts) {
  if (!branch) return "";
  const id = branchCashId(branch);
  return cashAccounts.some((account) => account.id === id) ? id : "";
}

// Starting values.
//   edit:  the saved voucher (the cash box counts as chosen by hand: a branch change keeps it).
//   new:   today, the branch when there is exactly one (+ its cash box), the type's party type, and the prefill of
//          a link (prefill = the query string, VoucherForm): ?customer=<id> / ?supplier=<id> / ?employee=<id> /
//          ?account=<id> choose that party, ?cash=<id> the cash box (as if picked by hand), ?branch=<id> the branch
//          (+ its cash box), ?date=<YYYY-MM-DD> the date, ?source=<code> writes the notes. An id not in its list (a
//          scoped user's other branch, a deleted record, a refused party account) is ignored. The amount ONLY with
//          ?employee= (the drivers report «سداد»: his debt on 1107); never for an invoice (decision 9: a voucher is
//          not linked to an invoice).
export function getInitialForm(config, lists, voucher, prefill = {}) {
  if (voucher) {
    return {
      voucherDate: toDay(voucher.voucherDate),
      branchId: voucher.branchId,
      cashAccountId: voucher.cashAccountId,
      partyType: voucher.partyType,
      customerId: voucher.customerId ?? "",
      supplierId: voucher.supplierId ?? "",
      accountId: voucher.accountId ?? "",
      employeeId: voucher.employeeId ?? "",
      amount: String(Number(voucher.amount)),
      reference: voucher.reference ?? "",
      notes: voucher.notes ?? "",
      cashPicked: true,
    };
  }

  const linkedBranch = lists.branches.find((branch) => branch.id === prefill.branch);
  const branch = linkedBranch ?? (lists.branches.length === 1 ? lists.branches[0] : null);
  const linkedCash = lists.cashAccounts.some((account) => account.id === prefill.cash) ? prefill.cash : "";
  const form = {
    voucherDate: DAY_PATTERN.test(prefill.date ?? "") ? prefill.date : todayDay(),
    branchId: branch?.id ?? "",
    cashAccountId: linkedCash || branchCashAccountId(branch, lists.cashAccounts),
    partyType: config.defaultPartyType,
    customerId: "",
    supplierId: "",
    accountId: "",
    employeeId: "",
    amount: "",
    reference: "",
    notes: prefill.source ? config.sourceNotes(prefill.source) : "",
    cashPicked: Boolean(linkedCash),
  };
  if (prefill.customer && lists.customers.some((customer) => customer.id === prefill.customer)) {
    form.partyType = "CUSTOMER";
    form.customerId = prefill.customer;
  } else if (prefill.supplier && lists.suppliers.some((supplier) => supplier.id === prefill.supplier)) {
    form.partyType = "SUPPLIER";
    form.supplierId = prefill.supplier;
  } else if (prefill.employee && lists.employees.some((employee) => employee.id === prefill.employee)) {
    form.partyType = "EMPLOYEE";
    form.employeeId = prefill.employee;
    if (prefill.amount && !validateAmount(prefill.amount)) form.amount = prefill.amount;
  } else if (getPartyAccounts(lists.accounts, form.cashAccountId).some((account) => account.id === prefill.account)) {
    form.partyType = "ACCOUNT";
    form.accountId = prefill.account;
  }
  return form;
}

export function isFormDirty(form, initialForm) {
  return DIRTY_FIELDS.some((field) => form[field] !== initialForm[field]);
}

// The leaf accounts an ACCOUNT party may use: not 1103 / 2101 / 1104 / 1107 and not the chosen cash box (another cash box
// or bank stays: a payment from the cash box to the bank = a bank deposit).
export function getPartyAccounts(accounts, cashAccountId) {
  return accounts.filter((account) => !REFUSED_PARTY_ACCOUNTS.includes(account.id) && account.id !== cashAccountId);
}

// "" when the amount is valid: > 0, at most 2 decimals.
function validateAmount(text) {
  const value = String(text ?? "").trim();
  if (!value) return "المبلغ مطلوب";
  if (validateMoney(value) || Number(value) <= 0) return AMOUNT_ERROR;
  return "";
}

// The balance preview under a customer / supplier: the current balance and the balance after this voucher, in
// integer cents (no float drift). sign = config.partySign[partyType]. → { before, after } (after null while the
// amount is not valid). The FINAL balance is the server's, after posting.
export function getBalancePreview(balance, amountText, sign) {
  const beforeCents = Math.round(Number(balance) * 100);
  if (validateAmount(amountText)) return { before: balance, after: null };
  const afterCents = beforeCents + sign * Math.round(Number(amountText) * 100);
  return { before: balance, after: (afterCents / 100).toFixed(2) };
}

// Client validation. invalidDate = DateInput's flag (half typed / impossible date). → { ok, errors }
export function validateForm(form, invalidDate) {
  const errors = {};
  if (invalidDate) errors.voucherDate = "تاريخ غير صحيح";
  else if (!form.voucherDate) errors.voucherDate = "تاريخ السند مطلوب";
  if (!form.branchId) errors.branchId = "اختر الفرع";
  if (!form.cashAccountId) errors.cashAccountId = "اختر الخزنة أو البنك";
  const partyField = PARTY_FIELD[form.partyType];
  if (!form[partyField]) errors[partyField] = PICK_PARTY[partyField];
  const amountError = validateAmount(form.amount);
  if (amountError) errors.amount = amountError;
  if (form.reference.trim().length > REFERENCE_MAX) errors.reference = `الحد الأقصى ${REFERENCE_MAX} حرف`;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
  return { ok: Object.keys(errors).length === 0, errors };
}

// ---- Server errors (texts of THIS page: the same code + field means other things on other pages) ----

// The form fields a server error can point at (the same names as the body).
export const FORM_FIELDS = [
  "voucherDate",
  "branchId",
  "cashAccountId",
  "partyType",
  "customerId",
  "supplierId",
  "accountId",
  "employeeId",
  "amount",
  "reference",
  "notes",
];

// A choice that no longer exists (DOES_NOT_EXIST): what to clear (the lists are then loaded again).
export const CLEAR_ON_MISSING = {
  branchId: { branchId: "" },
  cashAccountId: { cashAccountId: "", cashPicked: false },
  customerId: { customerId: "" },
  supplierId: { supplierId: "" },
  accountId: { accountId: "" },
  employeeId: { employeeId: "" },
};

const VOUCHER_ERRORS = {
  "BAD_REQUEST:cashAccountId": "اختر خزنة أو بنكًا (حسابًا فرعيًا من نوع خزنة / بنك)",
  "BAD_REQUEST:accountId":
    "لا يمكن استخدام هذا الحساب في السند: حساب رئيسي، أو نفس الخزنة، أو حساب العملاء / الموردين (اختر نوع الطرف عميل / مورد)، أو حساب المخزون",
  "VALIDATION_FAILED:customerId": PICK_PARTY.customerId,
  "VALIDATION_FAILED:supplierId": PICK_PARTY.supplierId,
  "VALIDATION_FAILED:accountId": PICK_PARTY.accountId,
  "VALIDATION_FAILED:employeeId": PICK_PARTY.employeeId,
  "VALIDATION_FAILED:amount": AMOUNT_ERROR,
};

// Week 7: an ACCOUNT party on 1107 (a DRAFT saved before Week 7; the list no longer offers it) → told apart by the
// voucher's own accountId, never by the message.
const EMPLOYEES_ACCOUNT_ERROR = "استخدم نوع الطرف «موظف» لحساب سلف وعهد الموظفين";

// The Arabic message of a voucher save / post error: this page's texts first, else the general one
// (DOES_NOT_EXIST → "<field> غير موجود أو محذوف", INVALID_STATUS, no connection, …).
// accountId = the ACCOUNT party of the form / the voucher (optional).
export function getVoucherErrorMessage(err, accountId) {
  const { code, field } = err?.response?.data || {};
  if (code === "BAD_REQUEST" && field === "accountId" && accountId === EMPLOYEES_ACCOUNT_ID) return EMPLOYEES_ACCOUNT_ERROR;
  return VOUCHER_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}
