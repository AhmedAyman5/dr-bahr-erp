// Plain helpers of تقارير الهالك والصيانة (no React, no API): the starting filters, the page's error texts, the
// print lines and the Excel sections. Every number is the server's: nothing is summed or divided here (the totals
// row = data.totals). A cost column / value exists only when the server sent "totalCost" (cost.view).
import { monthStartDay, todayDay } from "../../utils/dates";
import { formatDay } from "../../utils/format";
import { MAINTENANCE_RESULTS, MAINTENANCE_STATUSES, SCRAP_REASONS, getLabel } from "../../utils/labels";
import { getReportErrorMessage, scopeFilterLines } from "../../utils/reports";

// Both reports start on the CURRENT month (its 1st → today). The scrap rate needs both dates; the maintenance
// report may run without them (= everything).
export function getDefaultFilters() {
  const today = todayDay();
  return {
    dateFrom: monthStartDay(today),
    dateTo: today,
    branchId: "",
    categoryId: "",
    productId: "",
    supplierId: "",
    technicianId: "",
  };
}

const DATE_REQUIRED_TEXT = "اختار التاريخ";
const DATE_ORDER_TEXT = "تاريخ النهاية لازم يكون بعد تاريخ البداية";
const OTHER_BRANCH_TEXT = "مش مسموح لك تشوف فرع تاني";

// The report errors (service-reports.txt, READ_FIRST PART 4 "Errors to show"), then the shared report texts.
export function getServiceErrorMessage(error) {
  const { code, field } = error?.response?.data || {};
  if (code === "VALIDATION_FAILED" && (field === "dateFrom" || field === "dateTo")) return DATE_REQUIRED_TEXT;
  if (code === "BAD_REQUEST" && field === "dateTo") return DATE_ORDER_TEXT;
  if (code === "FORBIDDEN" && field === "branchId") return OTHER_BRANCH_TEXT;
  return getReportErrorMessage(error);
}

// Has the server sent the cost (cost.view)? One check on the answer's object: absent = hidden.
export function hasCost(value) {
  return Boolean(value) && "totalCost" in value;
}

function nameOf(list, id, fallback) {
  if (!id) return fallback;
  return (list ?? []).find((item) => item.id === id)?.name ?? "-";
}

function periodLine(filters) {
  if (!filters.dateFrom && !filters.dateTo) return "الفترة: كل الفترات";
  return `الفترة: من ${filters.dateFrom ? formatDay(filters.dateFrom) : "البداية"} إلى ${filters.dateTo ? formatDay(filters.dateTo) : "النهارده"}`;
}

// ---- نسبة الهالك ----

export function scrapLines(user, lists, filters) {
  return [
    periodLine(filters),
    ...scopeFilterLines(user, { branches: lists.branches, warehouses: [], value: filters, showWarehouse: false }),
    `التصنيف: ${nameOf(lists.categories, filters.categoryId, "كل التصنيفات")}`,
    `الصنف: ${nameOf(lists.products, filters.productId, "كل الأصناف")}`,
    `المورد المسؤول: ${nameOf(lists.suppliers, filters.supplierId, "كل الموردين")}`,
  ];
}

// "50.00" → "50.00 %" · null (nothing sold) → «—».
export function rateText(rate) {
  return rate === null || rate === undefined ? "—" : `${rate} %`;
}

export function scrapExcelSections(data) {
  const withCost = hasCost(data.totals);
  const costColumn = withCost ? [{ header: "تكلفة الهالك", type: "money", value: (row) => row.totalCost }] : [];
  return [
    {
      title: "الأصناف",
      columns: [
        { header: "الكود", type: "text", width: 14, value: (row) => row.code },
        { header: "الصنف", type: "text", width: 28, value: (row) => row.name },
        { header: "الوحدة", type: "text", width: 10, value: (row) => row.unitName },
        { header: "المباع", type: "quantity", value: (row) => row.soldQty },
        { header: "مرتجع تالف", type: "quantity", value: (row) => row.damagedReturnQty },
        { header: "هالك", type: "quantity", value: (row) => row.scrapQty },
        { header: "نسبة الهالك %", type: "money", value: (row) => row.scrapRate },
        { header: "أوامر صيانة", type: "number", value: (row) => row.maintenanceCount },
        { header: "في الضمان", type: "number", value: (row) => row.warrantyCount },
        ...costColumn,
      ],
      rows: [...data.rows, { ...data.totals, name: "الإجمالي", style: "total" }],
    },
    {
      title: "حسب السبب",
      columns: [
        { header: "السبب", type: "text", width: 18, value: (row) => getLabel(SCRAP_REASONS, row.reason) },
        { header: "الكمية", type: "quantity", value: (row) => row.quantity },
        ...costColumn,
      ],
      rows: data.byReason,
    },
    {
      title: "حسب المورد",
      columns: [
        { header: "المورد المسؤول", type: "text", width: 24, value: (row) => row.name },
        { header: "الكمية", type: "quantity", value: (row) => row.quantity },
        ...costColumn,
      ],
      rows: data.bySupplier,
    },
  ];
}

// ---- تقرير الصيانة ----

export function maintenanceLines(user, lists, filters) {
  const technician = filters.technicianId
    ? ((lists.employees ?? []).find((item) => item.id === filters.technicianId)?.fullName ?? "-")
    : "كل الفنيين";
  return [
    periodLine(filters),
    ...scopeFilterLines(user, { branches: lists.branches, warehouses: [], value: filters, showWarehouse: false }),
    `الفني: ${technician}`,
  ];
}

// byStatus / byResult (objects with every key) → rows in the labels' order.
export function countRows(counts, labels) {
  return labels.map((item) => ({ key: item.value, label: item.label, count: counts?.[item.value] ?? 0 }));
}

export function maintenanceExcelSections(data) {
  const withCost = hasCost(data.warranty);
  const summary = [
    { label: "اتستلم", value: data.received },
    { label: "اتسلم", value: data.delivered },
    { label: "اتلغى", value: data.cancelled },
    { label: "في الضمان", value: data.underWarranty },
    { label: "متوسط أيام التسليم", value: data.avgDaysToDeliver ?? "—" },
    { label: "أوامر في الضمان اتسلمت", value: data.warranty.orders },
    ...(withCost ? [{ label: "تكلفة الضمان", value: data.warranty.totalCost }] : []),
    { label: "أجرة اتحصلت (قبل الضريبة)", value: data.chargedNet },
  ];
  const countColumns = (header) => [
    { header, type: "text", width: 24, value: (row) => row.label },
    { header: "العدد", type: "number", value: (row) => row.count },
  ];
  return [
    {
      title: "الملخص",
      columns: [
        { header: "البند", type: "text", width: 28, value: (row) => row.label },
        { header: "القيمة", type: "text", width: 16, value: (row) => row.value },
      ],
      rows: summary,
    },
    { title: "حسب الحالة", columns: countColumns("الحالة"), rows: countRows(data.byStatus, MAINTENANCE_STATUSES) },
    { title: "حسب النتيجة", columns: countColumns("النتيجة"), rows: countRows(data.byResult, MAINTENANCE_RESULTS) },
    {
      title: "الأوامر المفتوحة دلوقتي",
      columns: [
        { header: "الأمر", type: "text", width: 18, value: (row) => row.code },
        { header: "العميل", type: "text", width: 24, value: (row) => row.customer?.name },
        { header: "الجهاز", type: "text", width: 24, value: (row) => row.product?.name },
        { header: "الحالة", type: "text", width: 14, value: (row) => getLabel(MAINTENANCE_STATUSES, row.status) },
        { header: "الاستلام", type: "text", width: 12, value: (row) => formatDay(row.receivedDate) },
        { header: "التاريخ المتوقع", type: "text", width: 14, value: (row) => (row.expectedDate ? formatDay(row.expectedDate) : "") },
        { header: "عندنا من (يوم)", type: "number", value: (row) => row.daysOpen },
        { header: "متأخر", type: "text", value: (row) => (row.late ? "متأخر" : "") },
      ],
      rows: data.open,
    },
  ];
}
