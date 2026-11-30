// The credit limit warning of a DRAFT sales invoice (plain, no React). The server checks the same on post
// (statements.txt "The credit limit"): balance + remainingAmount × exchangeRate (2 decimals) > creditLimit,
// only when the invoice leaves something to pay and the customer has a limit (0 = no limit).
import { roundHalfUp } from "../../utils/documentTotals";

// The ترحيل button's reason when the limit is exceeded.
export const CREDIT_LIMIT_BLOCK_TEXT = "تجاوز الحد الائتماني للعميل — لا يمكن الترحيل الآن";

// → null (no warning) or { balance, base, total, limit } (numbers, in the default currency).
// customer = GET /customer/:id (null = deleted: no warning).
export function getCreditLimitExcess(invoice, customer) {
  if (invoice.status !== "DRAFT" || !customer) return null;
  const remaining = Number(invoice.remainingAmount);
  const limit = Number(customer.creditLimit);
  if (!(remaining > 0) || !(limit > 0)) return null;
  const rate = Number(invoice.exchangeRate) || 1;
  const base = roundHalfUp(remaining * rate, 2);
  const balance = Number(customer.balance);
  const total = roundHalfUp(balance + base, 2);
  if (!(total > limit)) return null;
  return { balance, base, total, limit };
}
