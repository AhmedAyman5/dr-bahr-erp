// Plain functions of the stock count pages (الجرد): the warehouse options, the typed counts of the sheet (dirty /
// valid / preview difference), the summaries, the sheet filters and the line error message. No React, no API.
//
// The sheet state: counts = { [lineId]: the typed text } (pieces). A saved countedQuantity "145" starts as "145",
// null (not counted) as "". Only the lines whose text differs from the saved value are sent (stockCountsApi.js).
import { getErrorMessage } from "../../utils/errors";
import { validateMoney } from "../../utils/money";

export const NOTES_MAX = 500;
const COUNT_RULES = { min: 0, maxDecimals: 4 };

// Every warehouse as a Select option "<warehouse> — <branch>" (a count may be opened on any warehouse).
// inventories = GET /inventory (each has branchId), branches = GET /branch.
export function toWarehouseOptions(inventories, branches) {
  const branchNames = new Map(branches.map((branch) => [branch.id, branch.name]));
  return inventories.map((inventory) => ({
    value: inventory.id,
    label: branchNames.has(inventory.branchId)
      ? `${inventory.name} — ${branchNames.get(inventory.branchId)}`
      : inventory.name,
  }));
}

// "<warehouse> — <branch>" of a saved count's warehouse ({ name, branch }).
export function warehouseLabel(warehouse) {
  if (!warehouse) return "-";
  return warehouse.branch?.name ? `${warehouse.name} — ${warehouse.branch.name}` : warehouse.name;
}

// ─── The typed counts ─────────────────────────────────────────────────────────────────────────────────────────

// A saved countedQuantity ("145" / null) → the text of its input ("145" / "").
function savedText(line) {
  return line.countedQuantity === null || line.countedQuantity === undefined ? "" : String(Number(line.countedQuantity));
}

// The starting counts of the sheet: { [lineId]: text } from the saved values.
export function getInitialCounts(lines) {
  return Object.fromEntries(lines.map((line) => [line.id, savedText(line)]));
}

// "" when the text is fine (empty = not counted), else the Arabic error of the row.
export function validateCount(text) {
  return validateMoney(text, COUNT_RULES);
}

// The typed text differs from the saved value ("98.0" and "98" are the same number: not a change).
export function isLineDirty(line, text) {
  const typed = String(text ?? "").trim();
  const saved = savedText(line);
  if (typed === "" || saved === "") return typed !== saved;
  if (validateCount(typed)) return true;
  return Number(typed) !== Number(saved);
}

// The lines with an unsaved change, in the sheet's order.
export function getDirtyLines(lines, counts) {
  return lines.filter((line) => isLineDirty(line, counts[line.id]));
}

// Rounded to 4 decimals (quantities are Decimal(18,4)): 0.1 + 0.2 never shows 0.30000000000000004.
function round4(value) {
  return Math.round(value * 10000) / 10000;
}

// الفرق المبدئي of a typed text: counted − systemQuantity (the balance when the count was opened). null when the
// text is empty or not a valid count. The FINAL difference is computed by the server on post (against the balance
// at that moment).
export function previewDifference(line, text) {
  const typed = String(text ?? "").trim();
  if (typed === "" || validateCount(typed)) return null;
  return round4(Number(typed) - Number(line.systemQuantity));
}

// The difference of a SAVED line (preview while DRAFT): null when not counted.
function savedDifference(line) {
  if (line.countedQuantity === null || line.countedQuantity === undefined) return null;
  return round4(Number(line.countedQuantity) - Number(line.systemQuantity));
}

// ─── Summaries (plain counts, no money) ───────────────────────────────────────────────────────────────────────

// DRAFT: what is on the screen now (typed counts included). → { total, counted, remaining, withDifference }
export function getDraftSummary(lines, counts) {
  let counted = 0;
  let withDifference = 0;
  for (const line of lines) {
    const difference = previewDifference(line, counts[line.id]);
    if (difference === null) continue;
    counted += 1;
    if (difference !== 0) withDifference += 1;
  }
  return { total: lines.length, counted, remaining: lines.length - counted, withDifference };
}

// POSTED: the server's difference. → { total, short, over, equal, uncounted }
export function getPostedSummary(lines) {
  const result = { total: lines.length, short: 0, over: 0, equal: 0, uncounted: 0 };
  for (const line of lines) {
    if (line.countedQuantity === null || line.difference === null) result.uncounted += 1;
    else if (Number(line.difference) < 0) result.short += 1;
    else if (Number(line.difference) > 0) result.over += 1;
    else result.equal += 1;
  }
  return result;
}

// How many SAVED lines have a counted quantity (ترحيل needs at least one).
export function countSavedLines(lines) {
  return lines.filter((line) => line.countedQuantity !== null && line.countedQuantity !== undefined).length;
}

// ─── The sheet's search + filter ──────────────────────────────────────────────────────────────────────────────

// DRAFT filters follow the SAVED values, so a row never disappears while its quantity is being typed.
export const DRAFT_FILTERS = [
  { value: "", label: "الكل" },
  { value: "uncounted", label: "غير المعدود" },
  { value: "counted", label: "المعدود" },
  { value: "difference", label: "به فرق مبدئي" },
];

export const POSTED_FILTERS = [
  { value: "", label: "الكل" },
  { value: "difference", label: "بها فرق" },
  { value: "equal", label: "مطابقة" },
  { value: "uncounted", label: "لم تُعد" },
];

function matchesFilter(line, filter, posted) {
  const difference = posted ? (line.difference === null ? null : Number(line.difference)) : savedDifference(line);
  if (filter === "uncounted") return difference === null;
  if (filter === "counted") return difference !== null;
  if (filter === "difference") return difference !== null && difference !== 0;
  if (filter === "equal") return difference === 0;
  return true;
}

// The rows to show: { line, index } (index = the line's place in the whole sheet, for "#" and errors).
export function filterLines(lines, search, filter, posted) {
  const text = search.trim().toLowerCase();
  return lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => {
      const matchesText =
        !text || [line.product?.name, line.product?.code].some((value) => (value || "").toLowerCase().includes(text));
      return matchesText && matchesFilter(line, filter, posted);
    });
}

// ─── Server errors ────────────────────────────────────────────────────────────────────────────────────────────

// The Arabic message of a line error ("lines.N.<field>", N = the N-th SENT line) told with the row's number in the
// sheet (rowIndex from 0) instead of N: "البند رقم 7: هذا البند ليس من بنود هذا الجرد".
export function lineErrorMessage(err, rowIndex, field) {
  const data = { ...err.response.data, field: `lines.${rowIndex}.${field}` };
  return getErrorMessage({ ...err, response: { ...err.response, data } });
}
