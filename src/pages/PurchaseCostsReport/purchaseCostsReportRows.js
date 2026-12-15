// Plain helpers of تقرير مصاريف الشراء (no React, no API): the starting filters, the page's error texts, the print
// lines and the Excel sections. Every number is the server's string: nothing is summed here.
import { dayToText, monthStartDay, todayDay } from "../../utils/dates";
import { PURCHASE_COST_TYPES, getLabel } from "../../utils/labels";
import { getReportErrorMessage, scopeFilterLines } from "../../utils/reports";

export const TITLE = "تقرير مصاريف الشراء";
export const SUPPLIER_LABEL = "مورد البضاعة";
export const SUPPLIER_HINT = "مورد الفاتورة، مش شركة الشحن";
export const EMPTY_TEXT = "مفيش مصاريف شراء في الفترة دي";
export const DAYS_NOTE = "الفترة حسب تاريخ المستند. التقسيم على المخزون وتكلفة المبيعات محسوب يوم الترحيل. المستندات الملغية مش محسوبة";

// The CURRENT month (its 1st → today), every branch, every supplier.
export function getDefaultFilters() {
  const today = todayDay();
  return { dateFrom: monthStartDay(today), dateTo: today, branchId: "", supplierId: "" };
}

const DATE_ORDER_TEXT = "تاريخ النهاية لازم يكون بعد البداية";
const NOT_FOUND_TEXT = "الفرع / المورد غير موجود";
const OTHER_BRANCH_TEXT = "مسموحلك بفرعك بس";

// The report errors (FRONTEND_WEEK10_READ_FIRST PART 4 "The errors to show"), then the shared report texts.
export function getPurchaseCostsReportError(error) {
  const status = error?.response?.status;
  const { code, field } = error?.response?.data || {};
  if (code === "BAD_REQUEST" && field === "dateTo") return DATE_ORDER_TEXT;
  if (status === 404) return NOT_FOUND_TEXT;
  if (code === "FORBIDDEN" && field === "branchId") return OTHER_BRANCH_TEXT;
  return getReportErrorMessage(error);
}

export function typeLabel(type) {
  return getLabel(PURCHASE_COST_TYPES, type);
}

function periodLine({ dateFrom, dateTo }) {
  if (dateFrom && dateTo) return `الفترة: من ${dayToText(dateFrom)} إلى ${dayToText(dateTo)}`;
  if (dateFrom) return `الفترة: من ${dayToText(dateFrom)}`;
  if (dateTo) return `الفترة: حتى ${dayToText(dateTo)}`;
  return "الفترة: كل الفترات";
}

function supplierName(suppliers, id) {
  if (!id) return "كل الموردين";
  return (suppliers ?? []).find((supplier) => supplier.id === id)?.name ?? "مورد محذوف";
}

// The print header / Excel lines: the active filters.
export function reportLines(user, lists, filters) {
  return [
    periodLine(filters),
    ...scopeFilterLines(user, { branches: lists.branches, warehouses: [], value: filters, showWarehouse: false }),
    `${SUPPLIER_LABEL}: ${supplierName(lists.suppliers, filters.supplierId)}`,
  ];
}

const AMOUNT_COLUMN = { header: "المبلغ", type: "money", width: 16, value: (row) => row.amount };

// ONE sheet: the summary (the cost parts only with showCost), بالبند, بالفاتورة.
export function excelSections(data, showCost) {
  const summary = [
    { label: "عدد المستندات", value: String(data.count) },
    { label: "إجمالي المصاريف", amount: data.totalAmount, style: "total" },
    ...(showCost
      ? [
          { label: "على المخزون", amount: data.stockCost },
          { label: "على تكلفة المبيعات", amount: data.cogsCost },
        ]
      : []),
  ];
  return [
    {
      title: "الملخص",
      columns: [
        { header: "البند", type: "text", width: 24, value: (row) => row.label },
        { header: "العدد", type: "text", width: 18, value: (row) => row.value },
        { header: "المبلغ", type: "money", width: 16, value: (row) => row.amount },
      ],
      rows: summary,
    },
    {
      title: "بالبند",
      columns: [{ header: "البند", type: "text", width: 24, value: (row) => typeLabel(row.type) }, AMOUNT_COLUMN],
      rows: data.byType,
    },
    {
      title: "بالفاتورة",
      columns: [
        { header: "رقم الفاتورة", type: "text", width: 24, value: (row) => row.code },
        { header: "المورد", type: "text", width: 28, value: (row) => row.supplierName },
        AMOUNT_COLUMN,
      ],
      rows: data.byInvoice,
    },
  ];
}
