// All backend calls of تقرير الضريبة (/reports/vat). Docs: ../backend/doc/week6/accounting-reports.txt section 3),
// FRONTEND_WEEK6_READ_FIRST PART 5.3, week6flow 7.1 + 11.8.
// Read only (reports.accounts; NOT branch-scoped). An EMPTY date is LEFT OUT.
import api from "../../services/api";

// GET /reports/vat?dateFrom&dateTo
// → { dateFrom, dateTo, outputTax, inputTax, netVat, taxableSales, taxablePurchases, exemptSales, exemptPurchases,
//     byRate: [{ taxPercent, taxableSales, salesTax, taxablePurchases, purchasesTax }] (ascending, 0% included),
//     documents: [{ type: SI | SR | PI | PR, id, code, date, taxableAmount, exemptAmount, taxValue }] (a return is
//     negative; only the documents WITH a tax), matchesLedger }  (every amount a 2-decimal string; Week 9 0.13)
export async function getVatReport({ dateFrom, dateTo }) {
  const params = {};
  if (dateFrom) params.dateFrom = dateFrom;
  if (dateTo) params.dateTo = dateTo;
  const response = await api.get("/reports/vat", { params });
  return response.data.data;
}
