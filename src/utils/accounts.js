// Week 4 accounting: the fixed account ids of the default chart (week4flow §1.1) the screens need, the
// "<code> — <name>" label / SearchSelect option of an account and a branch's cash box. Plain (no React, no API).
//   accountLabel({ code: "1102", name: "البنك" })  → "1102 — البنك"
//   branchCashId({ cashAccountId: null })          → "acc-1101"   (null = الخزنة الرئيسية)
import { ACCOUNT_TYPES, getLabel } from "./labels";

export const MAIN_CASH_ACCOUNT_ID = "acc-1101"; // الخزنة الرئيسية
export const CUSTOMERS_ACCOUNT_ID = "acc-1103"; // العملاء: a journal line on it needs a customer
export const INVENTORY_ACCOUNT_ID = "acc-1104"; // المخزون: never in a manual entry or a voucher
export const SUPPLIERS_ACCOUNT_ID = "acc-2101"; // الموردين: a journal line on it needs a supplier

export function accountLabel(account) {
  return `${account.code} — ${account.name}`;
}

// A branch's cash box: its cashAccountId, or the main cash box when it has none (null).
export function branchCashId(branch) {
  return branch.cashAccountId ?? MAIN_CASH_ACCOUNT_ID;
}

// A SearchSelect option of an account: "<code> — <name>", its type under it, found by its code too.
export function accountOption(account) {
  return {
    value: account.id,
    label: accountLabel(account),
    sub: getLabel(ACCOUNT_TYPES, account.type),
    keywords: account.code,
  };
}
