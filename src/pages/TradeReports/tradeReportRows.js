// Plain helpers of the trade reports (no React, no API): the starting filters, "do the filters differ from them",
// the month label, the group name of a row, the table rows (+ the "الإجمالي" row), the print / Excel lines and the
// Excel columns. Every number is the server's string: nothing is summed or recomputed here.
import { dayToText, monthStartDay, todayDay } from "../../utils/dates";
import { formatDay } from "../../utils/format";
import { scopeFilterLines } from "../../utils/reports";
import { GROUP_BY_LABELS } from "./tradeReportKinds";

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

// The starting filters: the kind's groupBy and the CURRENT month (its 1st → today), nothing else.
export function defaultFilters(kind) {
  const today = todayDay();
  return {
    groupBy: kind.defaultGroupBy,
    dateFrom: monthStartDay(today),
    dateTo: today,
    branchId: "",
    partyId: "",
    productId: "",
    categoryId: "",
    userId: "",
  };
}

// Anything different from the defaults (dates = what the DateInputs hold now: a half-typed date counts) → "مسح الفلاتر".
export function filtersDiffer(filters, dates, defaults) {
  return Boolean(
    filters.groupBy !== defaults.groupBy ||
      dates.dateFrom !== defaults.dateFrom ||
      dates.dateTo !== defaults.dateTo ||
      filters.branchId ||
      filters.partyId ||
      filters.productId ||
      filters.categoryId ||
      filters.userId,
  );
}

// monthLabel("2026-11") → "نوفمبر 2026" (Western digits; plain text, no Date).
export function monthLabel(month) {
  const index = Number(month.slice(5, 7)) - 1;
  return `${MONTHS[index] ?? month.slice(5, 7)} ${month.slice(0, 4)}`;
}

// The name of a row as shown (and exported): a day → "30 نوفمبر 2026", a month → "نوفمبر 2026", else the server's name.
export function groupName(row, groupBy) {
  if (row.style === "total") return "الإجمالي";
  if (groupBy === "day") return formatDay(row.key);
  if (groupBy === "month") return monthLabel(row.key);
  return row.name;
}

// Quantities only exist for product / category (in pieces, the primary unit).
export function hasQuantity(groupBy) {
  return groupBy === "product" || groupBy === "category";
}

// The server's rows (its order) + a last "الإجمالي" row from data.totals.
export function buildRows(data) {
  if (data.rows.length === 0) return [];
  return [...data.rows, { ...data.totals, key: "__total", style: "total" }];
}

// ---------- Print / Excel lines ----------

function periodLine({ dateFrom, dateTo }) {
  if (dateFrom && dateTo) return `الفترة: من ${dayToText(dateFrom)} إلى ${dayToText(dateTo)}`;
  if (dateFrom) return `الفترة: من ${dayToText(dateFrom)}`;
  if (dateTo) return `الفترة: حتى ${dayToText(dateTo)}`;
  return "الفترة: كل الفترات";
}

function nameOf(list, id, field = "name") {
  return list?.find((item) => item.id === id)?.[field] ?? "-";
}

// "تجميع حسب: الصنف" · "الفترة: …" · "الفرع: …" · then each other filter that is set.
export function reportLines(kind, user, lists, filters) {
  const lines = [
    `تجميع حسب: ${GROUP_BY_LABELS[filters.groupBy]}`,
    periodLine(filters),
    ...scopeFilterLines(user, { branches: lists.branches, warehouses: [], value: filters, showWarehouse: false }),
  ];
  if (filters.partyId) lines.push(`${kind.party.label}: ${nameOf(lists.parties, filters.partyId)}`);
  if (filters.productId) lines.push(`الصنف: ${nameOf(lists.products, filters.productId)}`);
  if (filters.categoryId) lines.push(`التصنيف: ${nameOf(lists.categories, filters.categoryId)}`);
  if (filters.userId) lines.push(`المستخدم: ${nameOf(lists.users, filters.userId, "username")}`);
  return lines;
}

// ---------- Excel: one column per value (no stacking), the total row bold ----------

export function excelColumns(kind, groupBy, costShown) {
  const columns = [
    { header: GROUP_BY_LABELS[groupBy], type: "text", width: 30, value: (row) => groupName(row, groupBy) },
    { header: "الكود", type: "text", width: 16, value: (row) => row.code },
    { header: "عدد الفواتير", type: "number", width: 12, value: (row) => row.invoicesCount },
    { header: "عدد المرتجعات", type: "number", width: 12, value: (row) => row.returnsCount },
  ];
  if (hasQuantity(groupBy)) {
    columns.push({ header: "الكمية (بالوحدة الأساسية)", type: "quantity", width: 14, value: (row) => row.quantity });
  }
  columns.push(
    { header: kind.amountLabel, type: "money", width: 16, value: (row) => row[kind.amountKey] },
    { header: "المرتجعات", type: "money", width: 14, value: (row) => row.returnsAmount },
    { header: "الصافي", type: "money", width: 16, value: (row) => row[kind.netKey] },
    { header: "الضريبة", type: "money", width: 14, value: (row) => row.taxValue },
    { header: "بالضريبة", type: "money", width: 16, value: (row) => row.totalWithTax },
  );
  if (costShown) {
    columns.push(
      { header: "التكلفة", type: "money", width: 16, value: (row) => row.totalCost },
      { header: "مجمل الربح", type: "money", width: 16, value: (row) => row.grossProfit },
      { header: "نسبة الربح %", type: "number", width: 12, value: (row) => row.grossMargin },
    );
  }
  return columns;
}
