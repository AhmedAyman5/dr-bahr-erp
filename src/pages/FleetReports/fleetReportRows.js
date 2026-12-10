// Plain helpers of تقارير الأسطول (no React, no API): the starting filters, the typed-number checks, the alert line
// texts, the print lines, the Excel columns and the page's error texts. Every number is the server's: nothing is
// summed or divided here (the totals row = data.totals).
import { dayToText, monthStartDay, todayDay } from "../../utils/dates";
import { formatCount, formatDay, formatNumber } from "../../utils/format";
import { FLEET_ALERT_KINDS, VEHICLE_DOCUMENT_TYPES, getLabel } from "../../utils/labels";
import { getReportErrorMessage, scopeFilterLines } from "../../utils/reports";

export const DEFAULT_DAYS = "30";
export const DEFAULT_KM = "500";

// The costs period starts on the CURRENT month (its 1st → today): the server's own default (fleet-reports.txt 1),
// sent explicitly so the date inputs show it.
export function getDefaultFilters() {
  const today = todayDay();
  return {
    branchId: "",
    vehicleId: "",
    dateFrom: monthStartDay(today),
    dateTo: today,
    days: DEFAULT_DAYS,
    daysText: DEFAULT_DAYS,
    km: DEFAULT_KM,
    kmText: DEFAULT_KM,
    asOf: today,
  };
}

export const NUMBER_ERROR = "اكتب رقم صحيح أكبر من صفر";

// "30" → true when a whole number 1 … max (days 3650, km 1,000,000).
export function isValidWhole(text, max) {
  const trimmed = String(text ?? "").trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const value = Number(trimmed);
  return value >= 1 && value <= max;
}
export const MAX_DAYS = 3650;
export const MAX_KM = 1000000;

// The report errors: days / km (VALIDATION_FAILED) have this page's own text; the rest = the shared report texts.
export function getFleetErrorMessage(error) {
  const { code, field } = error?.response?.data || {};
  if (code === "VALIDATION_FAILED" && (field === "days" || field === "km")) return NUMBER_ERROR;
  return getReportErrorMessage(error);
}

// null (can't be computed: fewer than 2 readings / fills) → «—».
export function orDash(value, format) {
  return value === null || value === undefined ? "—" : format(value);
}

// ---- The alerts (fleet-alerts rows) ----

// daysLeft 13 → "باقي 13 يوم" · 0 → "النهارده" · −3 → "خلص من 3 أيام".
function daysText(daysLeft) {
  if (daysLeft === 0) return "النهارده";
  if (daysLeft > 0) return `باقي ${formatCount(daysLeft, "يوم", "أيام")}`;
  return `خلص من ${formatCount(-daysLeft, "يوم", "أيام")}`;
}

// kmLeft 260 → "باقي 260 كم" · −40 → "فات ميعادها بـ 40 كم".
function kmText(kmLeft) {
  if (kmLeft >= 0) return `باقي ${formatNumber(kmLeft)} كم`;
  return `فات ميعادها بـ ${formatNumber(-kmLeft)} كم`;
}

// The one line of an alert row (week7flow 11.5; the date as DD/MM/YYYY):
//   «التأمين بيخلص 20/12/2026 (باقي 13 يوم)» · «رخصة سعيد محمود بتخلص 31/12/2026 (باقي 24 يوم)» ·
//   «الصيانة عند 50,500 كم (باقي 260 كم)» · «الصيانة ميعادها 15/01/2027 (باقي 36 يوم)».
// The document / licence number goes in its own line (`detail`), with the vehicle.
export function alertText(row) {
  if (row.kind === "VEHICLE_DOCUMENT") {
    // «رخصة العربية بتخلص» (feminine) · «التأمين بيخلص» · «مستند بيخلص» (OTHER = «أخرى»).
    const name = row.documentType === "OTHER" ? "مستند" : getLabel(VEHICLE_DOCUMENT_TYPES, row.documentType);
    const verb = row.documentType === "VEHICLE_LICENSE" ? "بتخلص" : "بيخلص";
    return `${name} ${verb} ${dayToText(row.dueDate)} (${daysText(row.daysLeft)})`;
  }
  if (row.kind === "DRIVING_LICENSE") {
    return `رخصة ${row.driver?.fullName ?? "السواق"} بتخلص ${dayToText(row.dueDate)} (${daysText(row.daysLeft)})`;
  }
  if (row.kind === "MAINTENANCE_DATE") return `الصيانة ميعادها ${dayToText(row.dueDate)} (${daysText(row.daysLeft)})`;
  return `الصيانة عند ${formatNumber(row.nextServiceKm)} كم (${kmText(row.kmLeft)})`;
}

// The gray line under it: the vehicle (+ its driver), the number, the odometer now.
export function alertDetail(row) {
  const parts = [`${row.vehicle?.plateNumber ?? ""} — ${row.vehicle?.name ?? ""}`];
  if (row.kind !== "DRIVING_LICENSE" && row.driver) parts.push(`السواق: ${row.driver.fullName}`);
  if (row.documentNumber) parts.push(`رقم ${row.documentNumber}`);
  if (row.kind === "MAINTENANCE_KM") parts.push(`العداد دلوقتي ${formatNumber(row.currentOdometer)} كم`);
  return parts.join(" · ");
}

// Where a row opens: the vehicle's page, or the employees page for a driving licence (its expiry is typed there).
export function alertPath(row) {
  return row.kind === "DRIVING_LICENSE" ? "/employees" : `/vehicles/${row.vehicle?.id}`;
}

// ---- Print / Excel lines ----

export function costsLines(user, lists, filters, vehicles) {
  const vehicle = (vehicles ?? []).find((item) => item.id === filters.vehicleId);
  return [
    `الفترة: من ${formatDay(filters.dateFrom)} إلى ${formatDay(filters.dateTo)}`,
    ...scopeFilterLines(user, { ...lists, warehouses: [], value: filters, showWarehouse: false }),
    `العربية: ${filters.vehicleId ? (vehicle?.plateNumber ?? "-") : "كل العربيات"}`,
  ];
}

export function alertsLines(user, lists, filters, data) {
  return [
    ...scopeFilterLines(user, { ...lists, warehouses: [], value: filters, showWarehouse: false }),
    `خلال ${formatCount(Number(filters.days), "يوم", "أيام")} أو ${formatNumber(Number(filters.km))} كم`,
    data?.filters?.today ? `النهارده: ${formatDay(data.filters.today)}` : "",
  ].filter(Boolean);
}

export function driversLines(user, lists, filters) {
  return [
    `في تاريخ: ${formatDay(filters.asOf)}`,
    ...scopeFilterLines(user, { ...lists, warehouses: [], value: filters, showWarehouse: false }),
  ];
}

// ---- Excel ----

// The costs rows + the totals row (style "total").
export function costsExcelRows(data) {
  return [
    ...data.rows,
    { ...data.totals, vehicle: { plateNumber: "الإجمالي" }, branch: null, driver: null, style: "total" },
  ];
}

export const COSTS_EXCEL_COLUMNS = [
  { header: "العربية", type: "text", width: 18, value: (row) => row.vehicle?.plateNumber },
  { header: "الفرع", type: "text", width: 18, value: (row) => row.branch?.name },
  { header: "السواق", type: "text", width: 18, value: (row) => row.driver?.fullName },
  { header: "وقود", type: "money", value: (row) => row.fuel },
  { header: "صيانة", type: "money", value: (row) => row.maintenance },
  { header: "رخص وتأمين", type: "money", value: (row) => row.licenses },
  { header: "مصروفات أخرى", type: "money", value: (row) => row.other },
  { header: "إجمالي المصروفات", type: "money", value: (row) => row.totalExpenses },
  { header: "الكيلومترات", type: "number", value: (row) => row.km },
  { header: "اللترات", type: "money", value: (row) => row.liters },
  { header: "لتر / 100 كم", type: "money", value: (row) => row.fuelPer100Km },
  { header: "تكلفة الكيلو", type: "money", value: (row) => row.costPerKm },
  { header: "صافي مبيعات العربية", type: "money", value: (row) => row.netSales },
  { header: "عدد الفواتير", type: "number", value: (row) => row.invoicesCount },
];

export const ALERTS_EXCEL_COLUMNS = [
  { header: "النوع", type: "text", width: 16, value: (row) => getLabel(FLEET_ALERT_KINDS, row.kind) },
  { header: "التنبيه", type: "text", width: 44, value: (row) => alertText(row) },
  { header: "العربية", type: "text", width: 18, value: (row) => row.vehicle?.plateNumber },
  { header: "السواق", type: "text", width: 18, value: (row) => row.driver?.fullName },
  { header: "رقم المستند", type: "text", width: 16, value: (row) => row.documentNumber },
  { header: "خلص / فات", type: "text", value: (row) => (row.expired ? "نعم" : "") },
];

export const DRIVERS_EXCEL_COLUMNS = [
  { header: "الموظف", type: "text", width: 24, value: (row) => row.employee?.fullName },
  { header: "الفرع", type: "text", width: 20, value: (row) => row.branch?.name },
  { header: "الرصيد (+ عليه / − له)", type: "money", width: 20, value: (row) => row.balance },
];
