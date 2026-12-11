// Plain functions of the cash transfer pages (CashTransferForm / components/CashTransferEditor / the details): the
// account lists, starting values, the unsaved-changes check, the client validation, the live "هيتخصم من" preview and
// the server errors. No React, no API calls (the body is built in cashTransfersApi.js).
// NOT named cashTransferForm.js: on Windows (case-insensitive) the lazy import of CashTransferForm would load it.
// Docs: ../backend/doc/week8/cash-transfers.txt ("The rules") + FRONTEND_WEEK8_READ_FIRST.txt PART 1 B.
//
// The form object (money = the typed TEXT, like every money input):
//   { transferDate, branchId, fromAccountId, toAccountId, amount, feeAmount, reference, notes }
import { isVehicleCustody } from "../../utils/accounts";
import { toDay, todayDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { validateMoney } from "../../utils/money";

export const REFERENCE_MAX = 100;
export const NOTES_MAX = 500;
// Who may read GET /accounts/cash, the «من» / «إلى» lists and the «الحساب» filter (week8flow §8).
export const CASH_LIST_KEYS = ["accounts.view", "receipt-vouchers.create", "payment-vouchers.create"];
// Only a DRAFT can be edited / deleted (week8flow §6.1).
export const EDITABLE_STATUSES = ["DRAFT"];

const AMOUNT_ERROR = "المبلغ يجب أن يكون أكبر من صفر برقمين عشريين بحد أقصى";
const FEE_ERROR = "الرسوم يجب أن تكون صفرًا أو أكثر برقمين عشريين بحد أقصى";

// The doc's Arabic texts (FRONTEND_WEEK8_READ_FIRST PART 1 B 5).
export const TRANSFER_TEXTS = {
  different: "لازم «إلى» تكون غير «من»",
  custody: "عهدة العربية بتتحرك بسندات القبض والصرف ويومية العربية بس",
  notCash: "اختار خزنة أو بنك",
};

// The two dropdowns «من» / «إلى» = GET /accounts/cash WITHOUT the vehicles' custodies (parentId acc-1106): the server
// refuses them here (they move only through vouchers and vehicle days).
export function transferAccounts(cashAccounts) {
  return cashAccounts.filter((account) => !isVehicleCustody(account));
}

// Starting values: the saved transfer (edit), or today + the branch when there is exactly one (a scoped user: his).
export function getInitialForm(lists, transfer) {
  if (transfer) {
    return {
      transferDate: toDay(transfer.transferDate),
      branchId: transfer.branchId,
      fromAccountId: transfer.fromAccountId,
      toAccountId: transfer.toAccountId,
      amount: String(Number(transfer.amount)),
      feeAmount: Number(transfer.feeAmount) > 0 ? String(Number(transfer.feeAmount)) : "",
      reference: transfer.reference ?? "",
      notes: transfer.notes ?? "",
    };
  }
  return {
    transferDate: todayDay(),
    branchId: lists.branches.length === 1 ? lists.branches[0].id : "",
    fromAccountId: "",
    toAccountId: "",
    amount: "",
    feeAmount: "",
    reference: "",
    notes: "",
  };
}

const FIELDS = ["transferDate", "branchId", "fromAccountId", "toAccountId", "amount", "feeAmount", "reference", "notes"];

export function isFormDirty(form, initialForm) {
  return FIELDS.some((field) => form[field] !== initialForm[field]);
}

function isBlank(text) {
  return String(text ?? "").trim() === "";
}

// "" when the amount is valid: > 0, at most 2 decimals.
function amountError(text) {
  if (isBlank(text)) return "المبلغ مطلوب";
  return validateMoney(text) || Number(text) <= 0 ? AMOUNT_ERROR : "";
}

// "" when the fee is valid: empty (= 0) or ≥ 0 with at most 2 decimals.
function feeError(text) {
  if (isBlank(text)) return "";
  return validateMoney(text, { min: 0 }) ? FEE_ERROR : "";
}

// Client validation. invalidDate = DateInput's flag (half typed / impossible date). → { ok, errors }
export function validateForm(form, invalidDate) {
  const errors = {};
  if (invalidDate) errors.transferDate = "تاريخ غير صحيح";
  else if (!form.transferDate) errors.transferDate = "التاريخ مطلوب";
  if (!form.branchId) errors.branchId = "اختر الفرع";
  if (!form.fromAccountId) errors.fromAccountId = "اختر الخزنة أو البنك اللي الفلوس هتخرج منه";
  if (!form.toAccountId) errors.toAccountId = "اختر الخزنة أو البنك اللي الفلوس هتدخله";
  else if (form.toAccountId === form.fromAccountId) errors.toAccountId = TRANSFER_TEXTS.different;
  const amount = amountError(form.amount);
  if (amount) errors.amount = amount;
  const fee = feeError(form.feeAmount);
  if (fee) errors.feeAmount = fee;
  if (form.reference.trim().length > REFERENCE_MAX) errors.reference = `الحد الأقصى ${REFERENCE_MAX} حرف`;
  if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
  return { ok: Object.keys(errors).length === 0, errors };
}

const toCents = (text) => Math.round(Number(text) * 100);
const fromCents = (cents) => (cents / 100).toFixed(2);

// The live preview under the form, in integer cents (no float drift): what leaves «من» (amount + fee), what reaches
// «إلى» (amount), and «من»'s balance after it (GET /accounts/cash has each balance). null while the accounts or the
// amount / fee are not valid yet. The real numbers are the server's, after posting.
//   → { from, to, out: "505.00", in: "500.00", fee: "5.00", balanceAfter: "4495.00" | null }
export function getTransferPreview(form, accounts) {
  const from = accounts.find((account) => account.id === form.fromAccountId);
  const to = accounts.find((account) => account.id === form.toAccountId);
  if (!from || !to || amountError(form.amount) || feeError(form.feeAmount)) return null;
  const amountCents = toCents(form.amount);
  const feeCents = isBlank(form.feeAmount) ? 0 : toCents(form.feeAmount);
  const outCents = amountCents + feeCents;
  const hasBalance = from.balance !== undefined && from.balance !== null;
  return {
    from,
    to,
    out: fromCents(outCents),
    in: fromCents(amountCents),
    fee: fromCents(feeCents),
    balanceAfter: hasBalance ? fromCents(toCents(from.balance) - outCents) : null,
  };
}

// ---- Server errors (texts of THIS page) ----

// The form fields a server error can point at (the body's names).
export const FORM_FIELDS = FIELDS;

// A choice that no longer exists (DOES_NOT_EXIST): what to clear (the lists are then loaded again).
export const CLEAR_ON_MISSING = {
  branchId: { branchId: "" },
  fromAccountId: { fromAccountId: "" },
  toAccountId: { toAccountId: "" },
};

const TRANSFER_ERRORS = {
  "DOES_NOT_EXIST:fromAccountId": "الحساب اللي في «من» مش موجود أو اتمسح",
  "DOES_NOT_EXIST:toAccountId": "الحساب اللي في «إلى» مش موجود أو اتمسح",
  "VALIDATION_FAILED:amount": AMOUNT_ERROR,
  "VALIDATION_FAILED:feeAmount": FEE_ERROR,
};

// A wrong status (409 INVALID_STATUS): one text per action (someone else changed the transfer meanwhile).
const STATUS_TEXTS = {
  save: "التحويل ده اترحّل: مينفعش يتعدّل",
  delete: "التحويل ده اترحّل: مينفعش يتمسح",
  post: "التحويل ده اترحّل قبل كده",
  cancel: "التحويل لازم يكون مرحّل عشان يتلغي",
};

// The Arabic message of a save / action error. context = { action: "save" | "delete" | "post" | "cancel",
// fromAccountId, toAccountId (the form's / the transfer's), accounts (the FULL GET /accounts/cash list, custodies
// included, or [] on the details page) }.
// BAD_REQUEST on «من» / «إلى» has three meanings (the same account twice, a vehicle custody, not a cash leaf): told apart
// by the chosen ids and the account's parent, never by the English message.
export function getTransferErrorMessage(err, { action = "save", fromAccountId, toAccountId, accounts = [] } = {}) {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS" && STATUS_TEXTS[action]) return STATUS_TEXTS[action];
  if (code === "BAD_REQUEST" && (field === "fromAccountId" || field === "toAccountId")) {
    if (field === "toAccountId" && fromAccountId && fromAccountId === toAccountId) return TRANSFER_TEXTS.different;
    const account = accounts.find((item) => item.id === (field === "fromAccountId" ? fromAccountId : toAccountId));
    if (isVehicleCustody(account)) return TRANSFER_TEXTS.custody;
    // On posting (the details page): the account stopped being a cash leaf since the save.
    if (action === "post") {
      const side = field === "fromAccountId" ? "«من»" : "«إلى»";
      return `الحساب اللي في ${side} مبقاش خزنة أو بنك: عدّل التحويل واختار حساب تاني`;
    }
    return TRANSFER_TEXTS.notCash;
  }
  return TRANSFER_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}
