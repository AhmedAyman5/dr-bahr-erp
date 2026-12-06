// خزنة الفرع: the text of the list column (the form starts from branchCashId, utils/accounts.js).
import { accountLabel } from "../../utils/accounts";

// The text of a branch's cash box: null → "الخزنة الرئيسية"; an id not in the list (or no list) → "-".
export function branchCashAccountText(branch, cashAccounts) {
  if (!branch.cashAccountId) return "الخزنة الرئيسية";
  const account = (cashAccounts ?? []).find((item) => item.id === branch.cashAccountId);
  return account ? accountLabel(account) : "-";
}
