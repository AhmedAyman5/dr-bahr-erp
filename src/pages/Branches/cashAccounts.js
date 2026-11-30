// خزنة الفرع: plain helpers (no React, no API) for the list column and the form.
import { MAIN_CASH_ACCOUNT_ID } from "./branchesApi";

// "1101 — الخزنة الرئيسية"
export function cashAccountLabel(account) {
  return `${account.code} — ${account.name}`;
}

// The form's starting value: null on the branch means the main cash box.
export function startingCashAccountId(branch) {
  return branch.cashAccountId ?? MAIN_CASH_ACCOUNT_ID;
}

// The text of a branch's cash box: null → "الخزنة الرئيسية"; an id not in the list (or no list) → "-".
export function branchCashAccountText(branch, cashAccounts) {
  if (!branch.cashAccountId) return "الخزنة الرئيسية";
  const account = (cashAccounts ?? []).find((item) => item.id === branch.cashAccountId);
  return account ? cashAccountLabel(account) : "-";
}
