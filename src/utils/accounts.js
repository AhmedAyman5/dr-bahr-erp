// Week 4 accounting: the fixed account ids of the default chart (week4flow §1.1) the screens need, the
// "<code> — <name>" label / SearchSelect option of an account and a branch's cash box. Plain (no React, no API).
//   accountLabel({ code: "1102", name: "البنك" })  → "1102 — البنك"
//   branchCashId({ cashAccountId: null })          → "acc-1101"   (null = الخزنة الرئيسية)
import { ACCOUNT_TYPES, getLabel } from "./labels";

export const MAIN_CASH_ACCOUNT_ID = "acc-1101"; // الخزنة الرئيسية
export const CUSTOMERS_ACCOUNT_ID = "acc-1103"; // العملاء: a journal line on it needs a customer
export const INVENTORY_ACCOUNT_ID = "acc-1104"; // المخزون: never in a manual entry or a voucher
export const SUPPLIERS_ACCOUNT_ID = "acc-2101"; // الموردين: a journal line on it needs a supplier
// Week 7 (week7flow §3.3): 1106 عهد العربيات = the group of every vehicle's custody (a cash leaf made with the
// vehicle: 110601 "عهدة عربية ن ص ر 1234" …); 1107 سلف وعهد الموظفين = what the employees owe (a line needs an
// employee; a voucher reaches it with the party «موظف», never as an ACCOUNT party).
const VEHICLE_CUSTODY_GROUP_ID = "acc-1106";
export const EMPLOYEES_ACCOUNT_ID = "acc-1107";
// Week 8 (week8flow §3.3, decision 4): a bank = a cash account (خزنة / بنك) under 1102 البنك (110201 بنك مصر …): no
// banks screen. 5207 مصروفات بنكية takes the fee of a cash transfer (رسوم بنكية).
export const BANKS_GROUP_ID = "acc-1102";
export const BANK_CHARGES_ACCOUNT_ID = "acc-5207";

// A vehicle's custody goes only with its vehicle (FRONTEND_WEEK7_READ_FIRST 0.4): renaming is allowed; a child
// account, "خزنة / بنك" off, delete and "خزنة الفرع" are refused (400 BAD_REQUEST, the same message each time).
export const VEHICLE_CUSTODY_LOCKED = "الحساب ده عهدة عربية: بيتعدل ويتمسح مع العربية بس";

// Is the account a vehicle's custody? (a leaf under 1106; works on the tree, ?flat=true and GET /accounts/cash rows)
export function isVehicleCustody(account) {
  return account?.parentId === VEHICLE_CUSTODY_GROUP_ID;
}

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
