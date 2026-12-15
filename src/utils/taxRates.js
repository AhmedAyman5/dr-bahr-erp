// The tax rate texts of the 6 trade documents (Week 9: a rate per line, ../backend/doc/week9/tax-per-line.txt).
// Plain functions, no React. Used by components/documents (TotalsBox, the lines tables, LinesTable), the details
// lines cards of the 6 documents and components/print/PrintDocument.
//
//   lineRateText("14") → "14"   lineRateText("0") → "معفي"            (a line's «الضريبة %» cell)
//   headerRateText("14") → "14%"   headerRateText(null) → "متعددة"    (the header rate: one rate, or the lines differ)
//   taxesRowRate("14") → "14%"   taxesRowRate("0") → "معفي (0%)"      (the «النسبة» cell of the taxes table)
//   rateInputText("12.50") → "12.5"   rateInputText(undefined) → ""   (a saved / product rate → a line's input text)
import { formatNumber } from "./format";

export const EXEMPT = "معفي";
export const MULTIPLE_RATES = "متعددة";
// The headers of the taxes table (one row per rate) under the totals, on screen and on the print.
export const TAXES_HEADERS = ["النسبة", "الخاضع للضريبة", "قيمة الضريبة"];

function isRate(value) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
}

export function lineRateText(value) {
  if (!isRate(value)) return "—";
  return Number(value) === 0 ? EXEMPT : formatNumber(value);
}

export function headerRateText(value) {
  return isRate(value) ? `${formatNumber(value)}%` : MULTIPLE_RATES;
}

export function taxesRowRate(value) {
  return Number(value) === 0 ? "معفي (0%)" : `${formatNumber(value)}%`;
}

export function rateInputText(value) {
  return isRate(value) ? String(Number(value)) : "";
}
