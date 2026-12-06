// All backend calls of ميزان المراجعة. Docs: ../backend/doc/week4/statements.txt section 4. Read only.
import api from "../../services/api";

// GET /accounts/trial-balance?dateTo&includeZero
// → { dateTo, accounts: [{ accountId, code, name, type, debit, credit, balanceDebit, balanceCredit }],
//     totals: { debit, credit, balanceDebit, balanceCredit }, balanced } (every amount a 2-decimal string).
// dateTo (a plain day, the entry date is date-only) only when set; includeZero only when true.
export async function getTrialBalance({ dateTo, includeZero }) {
  const params = {};
  if (dateTo) params.dateTo = dateTo;
  if (includeZero) params.includeZero = true;
  const response = await api.get("/accounts/trial-balance", { params });
  return response.data.data;
}
