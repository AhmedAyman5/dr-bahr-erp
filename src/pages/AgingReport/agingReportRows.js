// Plain helpers of أعمار الديون (no React, no API): the two types and their texts, the page's own error text, the
// statement link of a row, the table rows (+ the "الإجمالي" row), the print / Excel lines and the Excel columns.
// Every number is the server's string: nothing is summed here (the total row = data.totals).
import { getReportErrorMessage } from "../../utils/reports";
import { dayToText } from "../../utils/dates";

export const TITLE = "أعمار الديون";

export const AGING_TYPES = {
  customers: {
    value: "customers",
    label: "العملاء",
    hint: "اللي لينا عند العملاء",
    partyLabel: "العميل",
    emptyLabel: "كل العملاء",
    permission: "customers.view",
    // A row → its statement up to asOf (the same balance).
    statementPath: "/customers",
    countWord: "عميل",
    emptyText: "مفيش ديون على العملاء في التاريخ ده",
  },
  suppliers: {
    value: "suppliers",
    label: "الموردين",
    hint: "اللي علينا للموردين",
    partyLabel: "المورد",
    emptyLabel: "كل الموردين",
    permission: "suppliers.view",
    statementPath: "/suppliers",
    countWord: "مورد",
    emptyText: "مفيش ديون للموردين في التاريخ ده",
  },
};

export const TYPE_OPTIONS = Object.values(AGING_TYPES).map(({ value, label, hint }) => ({ value, label, hint }));

// The page's own text for a bad type (the global FIELD_AR "type" = "نوع الحركة" stays for the old screens).
const TYPE_ERROR_TEXT = "اختار عملاء أو موردين";

export function getAgingErrorMessage(error) {
  const { code, field } = error?.response?.data || {};
  if (code === "VALIDATION_FAILED" && field === "type") return TYPE_ERROR_TEXT;
  return getReportErrorMessage(error);
}

export function statementPath(typeConfig, partyId, asOf) {
  return `${typeConfig.statementPath}/${partyId}/statement?dateTo=${asOf}`;
}

// The server's rows (its order) + a last "الإجمالي" row from data.totals.
export function buildRows(data) {
  if (data.rows.length === 0) return [];
  return [...data.rows, { ...data.totals, partyId: "__total", style: "total" }];
}

// ["النوع: العملاء", "في تاريخ: 28/12/2026"(, "العميل: صيدلية الشفاء")]
export function reportLines(typeConfig, filters, parties) {
  const lines = [`النوع: ${typeConfig.label}`, `في تاريخ: ${dayToText(filters.asOf)}`];
  if (filters.partyId) {
    const name = parties?.find((party) => party.id === filters.partyId)?.name ?? "-";
    lines.push(`${typeConfig.partyLabel}: ${name}`);
  }
  return lines;
}

export const BUCKETS = [
  { key: "d0_30", label: "0–30 يوم" },
  { key: "d31_60", label: "31–60" },
  { key: "d61_90", label: "61–90" },
  { key: "over90", label: "أكتر من 90" },
];

export function excelColumns(typeConfig) {
  return [
    {
      header: typeConfig.partyLabel,
      type: "text",
      width: 30,
      value: (row) => (row.style === "total" ? "الإجمالي" : row.name),
    },
    { header: "الكود", type: "text", width: 14, value: (row) => row.code },
    { header: "الرصيد", type: "money", width: 16, value: (row) => row.balance },
    ...BUCKETS.map((bucket) => ({ header: bucket.label, type: "money", width: 14, value: (row) => row[bucket.key] })),
    { header: "مدفوع مقدم", type: "money", width: 14, value: (row) => row.advance },
    { header: "أقدم مستند", type: "text", width: 18, value: (row) => row.oldestDocument },
    { header: "عمره بالأيام", type: "number", width: 12, value: (row) => row.oldestDays },
  ];
}
