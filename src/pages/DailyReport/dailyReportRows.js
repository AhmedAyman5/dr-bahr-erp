// Plain helpers of the daily report (no React, no API): the document type labels, "is the profit shown", the print /
// Excel lines and the Excel sections. Every number is the server's string: nothing is summed or recomputed here.
import { dayToText } from "../../utils/dates";
import { scopeFilterLines } from "../../utils/reports";

export const TITLE = "التقرير اليومي";

// The document types of "مستندات اليوم" (the server's order: SI SR PI PR RV PV).
export const DOCUMENT_TYPE_LABELS = {
  SI: "فاتورة بيع",
  SR: "مرتجع بيع",
  PI: "فاتورة شراء",
  PR: "مرتجع شراء",
  RV: "سند قبض",
  PV: "سند صرف",
};

export function documentTypeLabel(type) {
  return DOCUMENT_TYPE_LABELS[type] ?? type;
}

// A cash line's document: its number, or "قيد يدوي" (a MANUAL entry has no document).
export function lineDocumentText(line) {
  if (line.sourceType === "MANUAL" || !line.sourceCode) return "قيد يدوي";
  return line.sourceCode;
}

// The profit card / Excel section: only with cost.view AND when the answer has the cost keys (absent otherwise).
export function isProfitShown(showCost, profit) {
  return showCost && profit?.grossProfit !== undefined;
}

// ["اليوم: 30/11/2026", "الفرع: فرع المعادي"]. A scoped user's branch is his own (ReportScopeFilters).
export function reportLines(user, branches, filters) {
  return [
    `اليوم: ${dayToText(filters.date)}`,
    ...scopeFilterLines(user, { branches, warehouses: [], value: filters, showWarehouse: false }),
  ];
}

// ---------- Excel: one section per part of the screen, the same values, one value per column ----------

const SALES_COLUMNS = [
  { header: "البند", type: "text", width: 22, value: (row) => row.label },
  { header: "العدد", type: "number", width: 12, value: (row) => row.count },
  { header: "قبل الضريبة", type: "money", width: 16, value: (row) => row.amount },
  { header: "الضريبة", type: "money", width: 14, value: (row) => row.taxValue },
  { header: "بالضريبة", type: "money", width: 16, value: (row) => row.totalWithTax },
  { header: "المدفوع", type: "money", width: 14, value: (row) => row.paidAmount },
];

const PROFIT_COLUMNS = [
  { header: "صافي المبيعات", type: "money", value: (row) => row.netSales },
  { header: "التكلفة", type: "money", value: (row) => row.totalCost },
  { header: "مجمل الربح", type: "money", value: (row) => row.grossProfit },
  { header: "نسبة الربح %", type: "number", value: (row) => row.grossMargin },
];

const CASH_COLUMNS = [
  { header: "الحساب", type: "text", width: 22, value: (row) => row.name },
  { header: "الكود", type: "text", width: 12, value: (row) => row.code },
  { header: "أول اليوم", type: "money", value: (row) => row.openingBalance },
  { header: "داخل", type: "money", value: (row) => row.cashIn },
  { header: "خارج", type: "money", value: (row) => row.cashOut },
  { header: "آخر اليوم", type: "money", value: (row) => row.closingBalance },
];

const CASH_LINE_COLUMNS = [
  { header: "الحساب", type: "text", width: 22, value: (row) => row.accountName },
  { header: "رقم القيد", type: "text", width: 18, value: (row) => row.entryCode },
  { header: "المستند", type: "text", width: 18, value: (row) => lineDocumentText(row) },
  { header: "البيان", type: "text", width: 40, value: (row) => row.description },
  { header: "داخل", type: "money", value: (row) => row.cashIn },
  { header: "خارج", type: "money", value: (row) => row.cashOut },
];

const CREDIT_COLUMNS = [
  { header: "الفاتورة", type: "text", width: 18, value: (row) => row.code },
  { header: "العميل", type: "text", width: 28, value: (row) => row.customerName },
  { header: "الإجمالي", type: "money", value: (row) => row.netTotal },
  { header: "المدفوع", type: "money", value: (row) => row.paidAmount },
  { header: "المتبقي", type: "money", value: (row) => row.remainingAmount },
];

const DOCUMENT_COLUMNS = [
  { header: "النوع", type: "text", width: 16, value: (row) => documentTypeLabel(row.type) },
  { header: "الرقم", type: "text", width: 18, value: (row) => row.code },
  { header: "أنشأه", type: "text", width: 18, value: (row) => row.createdBy },
  { header: "المبلغ", type: "money", value: (row) => row.amount },
];

// The sales rows: نقدي / آجل / مرتجعات, then the net (bold; no count, the server sends none).
function salesRows(sales) {
  return [
    { label: "بيع نقدي", ...sales.cash },
    { label: "بيع آجل", ...sales.credit },
    { label: "مرتجعات البيع", ...sales.returns },
    { label: "صافي المبيعات", ...sales.net, style: "total" },
  ];
}

// The sections of exportToExcel (utils/excelExport.js): an empty part keeps its title + header row.
export function excelSections(data, profitShown) {
  const sections = [{ title: "المبيعات", columns: SALES_COLUMNS, rows: salesRows(data.sales) }];
  if (profitShown) sections.push({ title: "الربح", columns: PROFIT_COLUMNS, rows: [data.profit] });
  sections.push(
    { title: "الخزن والبنوك", columns: CASH_COLUMNS, rows: data.cash },
    {
      title: "حركات الخزن",
      columns: CASH_LINE_COLUMNS,
      rows: data.cash.flatMap((account) => account.lines.map((line) => ({ ...line, accountName: account.name }))),
    },
    { title: "آجل النهارده", columns: CREDIT_COLUMNS, rows: data.newCredit },
    { title: "مستندات اليوم", columns: DOCUMENT_COLUMNS, rows: data.documents },
  );
  return sections;
}
