// All backend calls of أعمار الديون (/reports/aging). Docs: ../backend/doc/week6/accounting-reports.txt section 4),
// FRONTEND_WEEK6_READ_FIRST PART 6.1, week6flow 7.1 + 11.9.
// Read only (reports.accounts; NOT branch-scoped). type + asOf are always sent by the page; the party id goes as
// customerId ONLY with type customers and as supplierId ONLY with type suppliers; an EMPTY value is LEFT OUT.
import api from "../../services/api";

// customers.view: the العميل filter (the page asks only with that permission).
export async function getCustomers() {
  const response = await api.get("/customer");
  return response.data.data;
}

// suppliers.view: the المورد filter.
export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}

// GET /reports/aging?type&asOf&customerId&supplierId
// → { type, asOf, rows: [{ partyId, code, name, balance, d0_30, d31_60, d61_90, over90, advance,
//       oldestDocument | null, oldestDays | null }], totals: { balance, d0_30, d31_60, d61_90, over90, advance } }
// Every amount is a 2-decimal string; rows in the server's order (the largest balance first).
export async function getAgingReport({ type, asOf, partyId }) {
  const params = { type };
  if (asOf) params.asOf = asOf;
  if (partyId) params[type === "customers" ? "customerId" : "supplierId"] = partyId;
  const response = await api.get("/reports/aging", { params });
  return response.data.data;
}
