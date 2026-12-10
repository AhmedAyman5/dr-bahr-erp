// Plain helpers of the stock reports (no React, no API): the table rows of قيمة المخزون (with the warehouse subtotals
// and the grand total), the expiry status text and the Excel definitions of the three tabs (utils/excelExport.js).
// Every number is the server's: the subtotals / total are data.warehouses / data.totals, never summed here.
import { dayToText } from "../../utils/dates";
import { formatCount } from "../../utils/format";

// The value rows in the server's order (by warehouse). With showCost: after the last row of each warehouse a
// "subtotal" row (that warehouse's stockValue from data.warehouses), and a final "total" row (data.totals).
// Without it: the data rows only (the server sent no value at all).
export function buildValueRows(data, showCost) {
  const rows = [];
  data.rows.forEach((row, index) => {
    rows.push({ ...row, rowId: `${row.warehouseId}:${row.productId}` });
    const next = data.rows[index + 1];
    if (showCost && next?.warehouseId !== row.warehouseId) {
      const warehouse = data.warehouses.find((item) => item.warehouseId === row.warehouseId);
      rows.push({
        rowId: `subtotal:${row.warehouseId}`,
        style: "subtotal",
        warehouseName: row.warehouseName,
        stockValue: warehouse?.stockValue,
      });
    }
  });
  if (showCost && rows.length > 0) rows.push({ rowId: "total", style: "total", stockValue: data.totals.stockValue });
  return rows;
}

// daysLeft < 0 → "منتهي من 3 أيام" (red) · 0 → "بينتهي النهارده" (red) · > 0 → "فاضل 13 يوم" (amber).
export function getExpiryStatus(daysLeft) {
  if (daysLeft < 0) return { text: `منتهي من ${formatCount(-daysLeft, "يوم", "أيام")}`, tone: "red" };
  if (daysLeft === 0) return { text: "بينتهي النهارده", tone: "red" };
  return { text: `فاضل ${formatCount(daysLeft, "يوم", "أيام")}`, tone: "amber" };
}

// ---------- Excel: the same columns as the screen (the stacked parts in their own columns), no actions ----------

function warehouseText(row) {
  if (row.style === "subtotal") return `إجمالي ${row.warehouseName}`;
  if (row.style === "total") return "الإجمالي";
  return row.warehouseName;
}

export function valueExcelColumns(branches, showCost) {
  const columns = [
    { header: "المخزن", type: "text", width: 24, value: warehouseText },
    {
      header: "الفرع",
      type: "text",
      width: 20,
      value: (row) => (row.style ? "" : (branches.find((branch) => branch.id === row.branchId)?.name ?? "")),
    },
    { header: "كود الصنف", type: "text", width: 14, value: (row) => row.productCode },
    { header: "الصنف", type: "text", width: 28, value: (row) => row.productName },
    { header: "التصنيف", type: "text", width: 18, value: (row) => row.categoryName },
    { header: "الكمية (بالوحدة الأساسية)", type: "quantity", width: 14, value: (row) => row.quantity },
  ];
  if (!showCost) return columns;
  return [
    ...columns,
    { header: "متوسط التكلفة", type: "money4", width: 14, value: (row) => row.avgCost },
    { header: "قيمة المخزون", type: "money", width: 16, value: (row) => row.stockValue },
  ];
}

export const REORDER_EXCEL_COLUMNS = [
  { header: "المخزن", type: "text", width: 24, value: (row) => row.warehouseName },
  { header: "كود الصنف", type: "text", width: 14, value: (row) => row.productCode },
  { header: "الصنف", type: "text", width: 28, value: (row) => row.productName },
  { header: "الكمية الحالية", type: "quantity", width: 14, value: (row) => row.quantity },
  { header: "حد الطلب", type: "quantity", width: 12, value: (row) => row.reorderLimit },
  { header: "الناقص", type: "quantity", width: 12, value: (row) => row.shortage },
];

// The expiry tab: ONE sheet with both lists one after another (each with its own title row).
export function expiryExcelSections(data) {
  return [
    {
      title: `اللي صلاحيته هتخلص خلال ${formatCount(data.days, "يوم", "أيام")} (والمنتهي)`,
      columns: [
        { header: "الصنف", type: "text", width: 28, value: (row) => row.productName },
        { header: "كود الصنف", type: "text", width: 14, value: (row) => row.productCode },
        { header: "تاريخ الصلاحية", type: "text", width: 14, value: (row) => dayToText(row.expiryDate) },
        { header: "الحالة", type: "text", width: 18, value: (row) => getExpiryStatus(row.daysLeft).text },
        { header: "الكمية التقديرية", type: "quantity", width: 14, value: (row) => row.estimatedQuantity },
      ],
      rows: data.rows,
    },
    {
      title: "رصيد صلاحيته مش معروفة",
      columns: [
        { header: "الصنف", type: "text", width: 28, value: (row) => row.productName },
        { header: "الكمية", type: "quantity", width: 14, value: (row) => row.quantity },
      ],
      rows: data.unknownExpiry,
    },
  ];
}
