// Plain helpers of ميزان المراجعة (no React, no API): the print / Excel lines and the Excel columns + rows (the table
// as shown: one row per account + "الإجمالي"; the stacked account parts in their own columns; 0 = an empty cell like
// the screen, the totals always shown). Every number is the server's string: nothing is summed here.
import { dayToText } from "../../utils/dates";
import { ACCOUNT_TYPES, getLabel } from "../../utils/labels";

export const TITLE = "ميزان المراجعة";

// ["حتى تاريخ: 30/11/2026", "مع الحسابات بدون حركة"]
export function trialBalanceLines(filters) {
  const lines = [filters.dateTo ? `حتى تاريخ: ${dayToText(filters.dateTo)}` : "حتى تاريخ: كل الفترات"];
  if (filters.includeZero) lines.push("مع الحسابات بدون حركة");
  return lines;
}

// An amount cell: empty for 0 on an account row (AmountCell blankZero), always shown on the total row.
function amount(key) {
  return (row) => (row.style === "total" || Number(row[key]) !== 0 ? row[key] : "");
}

export const EXCEL_COLUMNS = [
  { header: "كود الحساب", type: "text", width: 14, value: (row) => row.code },
  { header: "الحساب", type: "text", width: 30, value: (row) => (row.style === "total" ? "الإجمالي" : row.name) },
  { header: "النوع", type: "text", width: 14, value: (row) => (row.style === "total" ? "" : getLabel(ACCOUNT_TYPES, row.type)) },
  { header: "حركة مدينة", type: "money", width: 16, value: amount("debit") },
  { header: "حركة دائنة", type: "money", width: 16, value: amount("credit") },
  { header: "رصيد مدين", type: "money", width: 16, value: amount("balanceDebit") },
  { header: "رصيد دائن", type: "money", width: 16, value: amount("balanceCredit") },
];

export function excelRows(trialBalance) {
  return [...trialBalance.accounts, { ...trialBalance.totals, style: "total" }];
}
