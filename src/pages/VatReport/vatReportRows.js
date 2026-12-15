// Plain helpers of تقرير الضريبة (no React, no API): the starting period, the document types, the meaning of the net
// tax, the print / Excel lines and the Excel sections. Every number is the server's string: nothing is summed here.
import { dayToText, monthStartDay, todayDay } from "../../utils/dates";
import { formatDay } from "../../utils/format";
import { taxesRowRate } from "../../utils/taxRates";

export const TITLE = "تقرير الضريبة";
// Under the documents table: an all-exempt document has taxValue 0, so the server leaves it out of documents[].
export const EXEMPT_NOTE = "المستندات اللي كل أصنافها معفية مش بتظهر هنا، بس قيمتها محسوبة في «المعفاة»";

// The «النسبة» cell of «حسب نسبة الضريبة»: the same text as the documents' taxes table (one spelling for 0%):
// "0" → «معفي (0%)», "14" → "14%", "12.50" → "12.5%".
export const rateLabel = taxesRowRate;

// The CURRENT month (its 1st → today).
export function defaultPeriod() {
  const today = todayDay();
  return { dateFrom: monthStartDay(today), dateTo: today };
}

export const DOCUMENT_TYPE_LABELS = {
  SI: "فاتورة بيع",
  SR: "مرتجع بيع",
  PI: "فاتورة شراء",
  PR: "مرتجع شراء",
};

export function documentTypeLabel(type) {
  return DOCUMENT_TYPE_LABELS[type] ?? type;
}

// netVat > 0 → we owe it; < 0 → a credit at the tax authority; 0 → nothing due.
export function netVatMeaning(netVat) {
  const value = Number(netVat);
  if (value > 0) return "مستحقة لمصلحة الضرائب";
  if (value < 0) return "رصيد لينا عند الضرائب";
  return "مفيش ضريبة مستحقة";
}

export function periodLine({ dateFrom, dateTo }) {
  if (dateFrom && dateTo) return `الفترة: من ${dayToText(dateFrom)} إلى ${dayToText(dateTo)}`;
  if (dateFrom) return `الفترة: من ${dayToText(dateFrom)}`;
  if (dateTo) return `الفترة: حتى ${dayToText(dateTo)}`;
  return "الفترة: كل الفترات";
}

// ---------- Excel: the summary, the rates, then the documents ----------

const SUMMARY_COLUMNS = [
  { header: "البند", type: "text", width: 30, value: (row) => row.label },
  { header: "المبلغ", type: "money", width: 18, value: (row) => row.amount },
  { header: "ملاحظة", type: "text", width: 26, value: (row) => row.note },
];

const DOCUMENT_COLUMNS = [
  { header: "النوع", type: "text", width: 30, value: (row) => documentTypeLabel(row.type) },
  { header: "الرقم", type: "text", width: 18, value: (row) => row.code },
  { header: "التاريخ", type: "text", width: 26, value: (row) => formatDay(row.date) },
  { header: "الخاضع للضريبة", type: "money", width: 16, value: (row) => row.taxableAmount },
  { header: "معفي", type: "money", width: 14, value: (row) => row.exemptAmount },
  { header: "الضريبة", type: "money", width: 14, value: (row) => row.taxValue },
];

const RATE_COLUMNS = [
  { header: "النسبة", type: "text", width: 30, value: (row) => rateLabel(row.taxPercent) },
  { header: "المبيعات الخاضعة", type: "money", width: 18, value: (row) => row.taxableSales },
  { header: "ضريبة المبيعات", type: "money", width: 26, value: (row) => row.salesTax },
  { header: "المشتريات الخاضعة", type: "money", width: 16, value: (row) => row.taxablePurchases },
  { header: "ضريبة المشتريات", type: "money", width: 14, value: (row) => row.purchasesTax },
];

export function excelSections(data) {
  const summary = [
    { label: "ضريبة المبيعات (مخرجات)", amount: data.outputTax },
    { label: "ضريبة المشتريات (مدخلات)", amount: data.inputTax },
    { label: "صافي الضريبة", amount: data.netVat, note: netVatMeaning(data.netVat), style: "total" },
    { label: "المبيعات الخاضعة", amount: data.taxableSales, note: "قبل الضريبة" },
    { label: "المبيعات المعفاة", amount: data.exemptSales, note: "نسبتها 0%" },
    { label: "المشتريات الخاضعة", amount: data.taxablePurchases, note: "قبل الضريبة" },
    { label: "المشتريات المعفاة", amount: data.exemptPurchases, note: "نسبتها 0%" },
    { label: "مطابق للقيود", note: data.matchesLedger ? "نعم" : "لا" },
  ];
  return [
    { title: "الملخص", columns: SUMMARY_COLUMNS, rows: summary },
    { title: "حسب نسبة الضريبة", columns: RATE_COLUMNS, rows: data.byRate },
    { title: "المستندات", columns: DOCUMENT_COLUMNS, rows: data.documents },
  ];
}
