// Excel export of a report (Week 6, decision 15: done in the browser). The package write-excel-file is downloaded
// ONLY on the click (its own lazy chunk), so the pages stay small.
//
// Usage:
//   await exportToExcel({
//     fileName: "قيمة المخزون",                       // → "قيمة المخزون 2026-12-08.xlsx"
//     title: "تقرير قيمة المخزون",                     // row 1 (bold)
//     lines: ["الفرع: كل الفروع", "المخزن: كل المخازن"], // row 2, joined with " · "
//     columns: [
//       { header: "الصنف", type: "text", width: 30, value: (row) => row.productName },
//       { header: "القيمة", type: "money", value: (row) => row.stockValue },
//     ],
//     rows,                                            // a row may carry style: "subtotal" | "total" (bold)
//   });
//   // Several lists in ONE sheet, one after another (each with a bold title row and its own header row):
//   await exportToExcel({ fileName, title, lines, sections: [{ title: "…", columns, rows }, …] });
//
// Column types: text (as is) · money (2 decimals, "#,##0.00") · money4 (2–4 decimals) · quantity / number (a number,
// no forced decimals). The API sends numbers as strings: they become real numbers in the sheet. An empty / missing
// value → an empty cell (never 0). The sheet is right-to-left.
import { todayDay } from "./dates";

const FORMATS = { money: "#,##0.00", money4: "#,##0.00##" };
const NUMBER_TYPES = ["money", "money4", "quantity", "number"];
const HEADER_STYLE = { fontWeight: "bold", backgroundColor: "#F1F5F9" };
const ROW_STYLES = {
  subtotal: { fontWeight: "bold" },
  total: { fontWeight: "bold", backgroundColor: "#F1F5F9", topBorderStyle: "thin", topBorderColor: "#94A3B8" },
};
const DEFAULT_WIDTH = 16;

function isEmpty(value) {
  return value === null || value === undefined || String(value).trim() === "";
}

// One data cell: a number for the number types, the text otherwise; empty → null (or a styled empty cell).
function toCell(column, row) {
  const value = column.value(row);
  const style = ROW_STYLES[row.style] ?? {};
  if (isEmpty(value) || (NUMBER_TYPES.includes(column.type) && !Number.isFinite(Number(value)))) {
    return row.style ? { value: "", type: String, ...style } : null;
  }
  if (NUMBER_TYPES.includes(column.type)) {
    const format = FORMATS[column.type];
    return { value: Number(value), type: Number, ...(format ? { format } : {}), ...style };
  }
  return { value: String(value), type: String, ...style };
}

function sectionRows(section) {
  const rows = [];
  if (section.title) rows.push([{ value: section.title, type: String, fontWeight: "bold" }]);
  rows.push(section.columns.map((column) => ({ value: column.header, type: String, ...HEADER_STYLE })));
  for (const row of section.rows) rows.push(section.columns.map((column) => toCell(column, row)));
  return rows;
}

// The widest column definition per position (several sections may have different columns).
function columnWidths(sections) {
  const count = Math.max(...sections.map((section) => section.columns.length));
  return Array.from({ length: count }, (_, index) => ({
    width: Math.max(...sections.map((section) => section.columns[index]?.width ?? DEFAULT_WIDTH)),
  }));
}

// Excel refuses some characters in a sheet name and more than 31 characters.
function sheetName(title) {
  return (title || "التقرير").replace(/[[\]:*?/\\]/g, " ").slice(0, 31);
}

export async function exportToExcel({ fileName, title, lines = [], columns, rows, sections }) {
  const allSections = sections ?? [{ columns, rows }];
  const data = [[{ value: title, type: String, fontWeight: "bold", fontSize: 14 }]];
  if (lines.length > 0) data.push([{ value: lines.join(" · "), type: String }]);
  data.push([null]);
  allSections.forEach((section, index) => {
    if (index > 0) data.push([null]);
    data.push(...sectionRows(section));
  });

  const { default: writeExcelFile } = await import("write-excel-file/browser");
  await writeExcelFile(
    data,
    { sheet: sheetName(title), columns: columnWidths(allSections), rightToLeft: true },
    { fontFamily: "Cairo" },
  ).toFile(`${fileName} ${todayDay()}.xlsx`);
}
