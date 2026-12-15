// The editable LINES of a document form (quotations, invoices, not-linked returns): plain helpers for the
// line objects that components/documents/LinesTable edits. No React, no API calls.
//
// One line in the form (every number is the typed TEXT, like every money input):
//   {
//     key,                    // React key (never sent)
//     productId, itemUnitId,  // "" = not chosen
//     quantity, price,        // price = unitPrice (quotation) / unitCost (invoice): the API file names it
//     discountType,           // "percent" | "amount" (the small toggle of the row)
//     discount,               // "" = no line discount
//     taxPercent,             // Week 9: the line's tax rate «الضريبة %» ("14", "0" = معفي; filled from the product,
//                             // editable: quotations, invoices, a not-linked purchase return; "" until a product)
//     notes, notesOpen,       // line notes (max 250) + is the notes input shown
//     batchNumber, batchOpen, // invoices: رقم التشغيلة (max 50) + is its input shown (quotations never send it)
//     expiryDate,             // invoices: تاريخ الصلاحية "YYYY-MM-DD" or "" (quotations never send it)
//     expiryInvalid,          // DateInput's flag: the typed expiry date is not a real date yet (blocks saving)
//     savedProductName, savedProductCode, savedUnitName, // edit: names from the saved document (shown as "(محذوف)")
//   }
//
// Usage:
//   const [lines, setLines] = useState([newLine()]);
//   const { errors, filledCount, hasErrors } = validateLines(lines);
//   const sentIndexes = filledLineIndexes(lines); // server "lines.N" → form row sentIndexes[N]
//   const marks = clearChangedLineMarks(form.lines, lines, lineErrors, highlightIndex); // the user changed the lines
//   const { lines, increased } = addScannedLine(form.lines, productId, itemUnitId, { taxPercent: "14" }); // a scan
//   validateLines(lines, { requireTax: true }); // Week 9: the documents with a «الضريبة %» column
import { toDay } from "./dates";
import { roundHalfUp } from "./documentTotals";
import { LINE_TAX_ERROR } from "./errorTexts";
import { formatNumber, formatQuantity } from "./format";
import { validateMoney } from "./money";
import { rateInputText } from "./taxRates";

export const LINE_NOTES_MAX = 250;
const PERCENT_RANGE_ERROR = "النسبة يجب أن تكون بين 0 و 100";
// Week 9 (FRONTEND_WEEK9_READ_FIRST PART 2 A): a line's rate is 0 – 100 with at most 2 decimals: LINE_TAX_ERROR is
// the text of the server's VALIDATION_FAILED lines.N.taxPercent too (utils/errorTexts.js): the browser checks first.
const LINE_TAX_REQUIRED = "نسبة الضريبة مطلوبة";

// Quantities, prices and line discount amounts: Decimal(18,4). Percents: max 2 decimals.
const DECIMALS_4 = { maxDecimals: 4 };

let lastKey = 0;
function nextKey() {
  lastKey += 1;
  return `line-${lastKey}`;
}

// A new empty line.
export function newLine() {
  return {
    key: nextKey(),
    productId: "",
    itemUnitId: "",
    quantity: "",
    price: "",
    discountType: "percent",
    discount: "",
    taxPercent: "",
    notes: "",
    notesOpen: false,
    batchNumber: "",
    batchOpen: false,
    expiryDate: "",
    expiryInvalid: false,
    savedProductName: "",
    savedProductCode: "",
    savedUnitName: "",
  };
}

// A saved line from the API → a form line. price = the line's price field (quotation: line.unitPrice,
// invoice: line.unitCost). An API day "2027-06-30T00:00:00.000Z" → "2027-06-30" (never through a Date).
// A price the server left out (a purchase unitCost for a user without cost.view) → an empty input, never prefilled.
// Week 9: the line keeps the rate it was saved with (an old draft: its document's rate, given by the migration);
// a line without a rate (a stock transfer) → "".
export function lineFromServer(line, price) {
  const hasPercent = line.discountPercent !== null && line.discountPercent !== undefined;
  const hasAmount = line.discountValue !== null && line.discountValue !== undefined;
  return {
    ...newLine(),
    productId: line.productId,
    itemUnitId: line.itemUnitId,
    quantity: String(line.quantity),
    price: price === undefined || price === null ? "" : String(price),
    discountType: !hasPercent && hasAmount ? "amount" : "percent",
    discount: hasPercent ? String(line.discountPercent) : hasAmount ? String(line.discountValue) : "",
    taxPercent: rateInputText(line.taxPercent),
    notes: line.notes ?? "",
    notesOpen: Boolean(line.notes),
    batchNumber: line.batchNumber ?? "",
    batchOpen: Boolean(line.batchNumber),
    expiryDate: toDay(line.expiryDate),
    savedProductName: line.product?.name ?? "",
    savedProductCode: line.product?.code ?? "",
    savedUnitName: line.itemUnit?.name ?? "",
  };
}

function isBlank(text) {
  return String(text ?? "").trim() === "";
}

// A completely empty row: ignored on save (not validated, not sent).
export function isEmptyLine(line) {
  return (
    !line.productId &&
    !line.itemUnitId &&
    isBlank(line.quantity) &&
    isBlank(line.price) &&
    isBlank(line.discount) &&
    isBlank(line.taxPercent) &&
    isBlank(line.notes) &&
    isBlank(line.batchNumber) &&
    !line.expiryDate &&
    !line.expiryInvalid
  );
}

// The form indexes of the rows that are sent (empty rows dropped), in order.
// The server's "lines.N" is the N-th SENT line → form row filledLineIndexes(lines)[N].
export function filledLineIndexes(lines) {
  return lines.flatMap((line, index) => (isEmptyLine(line) ? [] : [index]));
}

// The error marks of the rows after the user changed the lines (LinesTable's onChange): a changed row loses its
// errors and the red highlight; adding / removing a row moves the rows, so every mark goes.
// → { lineErrors, highlightIndex } (the same objects when nothing had to change).
export function clearChangedLineMarks(oldLines, newLines, lineErrors, highlightIndex) {
  if (newLines.length !== oldLines.length) return { lineErrors: [], highlightIndex: null };
  const changedIndex = newLines.findIndex((line, index) => line !== oldLines[index]);
  let nextErrors = lineErrors;
  if (changedIndex !== -1 && lineErrors[changedIndex]) {
    nextErrors = [...lineErrors];
    nextErrors[changedIndex] = {};
  }
  return { lineErrors: nextErrors, highlightIndex: changedIndex === highlightIndex ? null : highlightIndex };
}

// A scanned barcode (components/documents/BarcodeScanInput) → the lines with that product + unit, quantity 1:
// - a row with the same product + unit already → its quantity + 1 (an unreadable quantity becomes 1);
// - else the first completely empty row is filled, or a new row is added at the end.
// The row is built like a manual pick (LinesTable's chooseProduct): the page's onChange then adds the price
// suggestion (sales) and loads the units. extra = more fields of a NEW / filled row only (Week 9: { taxPercent }, the
// product's rate); an increased row keeps its own. → { lines, increased }
export function addScannedLine(lines, productId, itemUnitId, extra = {}) {
  const sameIndex = lines.findIndex((line) => line.productId === productId && line.itemUnitId === itemUnitId);
  if (sameIndex !== -1) {
    const current = lines[sameIndex].quantity;
    const value = Number(current);
    const quantity = isBlank(current) || !Number.isFinite(value) ? "1" : String(roundHalfUp(value + 1, 4));
    const next = lines.map((line, index) => (index === sameIndex ? { ...line, quantity } : line));
    return { lines: next, increased: true };
  }

  const scanned = {
    productId,
    itemUnitId,
    quantity: "1",
    savedProductName: "",
    savedProductCode: "",
    savedUnitName: "",
    ...extra,
  };
  const emptyIndex = lines.findIndex((line) => isEmptyLine(line));
  if (emptyIndex !== -1) {
    const next = lines.map((line, index) => (index === emptyIndex ? { ...line, ...scanned } : line));
    return { lines: next, increased: false };
  }
  return { lines: [...lines, { ...newLine(), ...scanned }], increased: false };
}

// The unit dropdown of a line (LinesTable): the primary unit first ("قطعة"), then "كرتونة (12 قطعة)".
// entry = unitsByProduct[line.productId] (hooks/useProductUnits), product = the line's product: its primary unit is
// known from the product list before the units load. A chosen unit that is not in the list shows its saved name while
// the units load, and "<name> (محذوف)" once they are loaded (it was removed). → { options, unitMissing }
export function getUnitOptions(line, entry, product) {
  let options = [];
  if (entry?.status === "ready") {
    const primaryName = entry.units.find((unit) => unit.isPrimary)?.itemUnit?.name ?? "";
    options = entry.units.map((unit) => ({
      value: unit.itemUnitId,
      label: unit.isPrimary
        ? (unit.itemUnit?.name ?? "")
        : `${unit.itemUnit?.name ?? ""} (${formatNumber(unit.factor)} ${primaryName})`,
    }));
  } else if (product) {
    options = [{ value: product.primaryItemUnitId, label: product.primaryItemUnit?.name ?? "الوحدة الأساسية" }];
  }
  let unitMissing = false;
  if (line.itemUnitId && !options.some((option) => option.value === line.itemUnitId)) {
    // Still loading → the saved name; loaded (or the product is gone) and not there → it was removed.
    const known = entry?.status === "ready" || entry?.status === "missing";
    unitMissing = known;
    const name = line.savedUnitName || "وحدة";
    options.push({ value: line.itemUnitId, label: known ? `${name} (محذوف)` : name });
  }
  return { options, unitMissing };
}

// "= 120 قطعة": the line's quantity in the primary unit (quantity × factor), or "" when there is nothing to show
// (units not loaded, factor 1, no quantity above 0). entry = unitsByProduct[line.productId].
export function getBaseQuantityText(line, entry) {
  if (entry?.status !== "ready") return "";
  const unit = entry.units.find((item) => item.itemUnitId === line.itemUnitId);
  const factor = Number(unit?.factor);
  const quantity = Number(line.quantity);
  if (!unit || factor === 1 || String(line.quantity).trim() === "" || !(quantity > 0)) return "";
  const primaryName = entry.units.find((item) => item.isPrimary)?.itemUnit?.name ?? "";
  return `= ${formatQuantity(quantity * factor)} ${primaryName}`;
}

// A percent (discount %, tax %): empty = 0, else 0 to 100 with at most 2 decimals. "" when valid.
export function validatePercent(text) {
  if (isBlank(text)) return "";
  const error = validateMoney(text, { maxDecimals: 2 });
  if (error) return error;
  const value = Number(text);
  return value < 0 || value > 100 ? PERCENT_RANGE_ERROR : "";
}

// A line's rate: required, 0 – 100, at most 2 decimals. "" when valid.
export function validateLineTax(text) {
  if (isBlank(text)) return LINE_TAX_REQUIRED;
  if (validateMoney(text, { maxDecimals: 2 })) return LINE_TAX_ERROR;
  const value = Number(text);
  return value < 0 || value > 100 ? LINE_TAX_ERROR : "";
}

// The errors of one (non-empty) line: { productId?, itemUnitId?, quantity?, price?, discount?, taxPercent?, notes? }.
// requirePrice false (a document without prices, e.g. a stock transfer): no price / discount checks.
// requireTax true (Week 9: quotations, invoices, a not-linked purchase return): the line's «الضريبة %».
function validateLine(line, requirePrice, requireTax) {
  const errors = {};
  if (!line.productId) errors.productId = "اختر الصنف";
  if (!line.itemUnitId) errors.itemUnitId = "اختر الوحدة";

  if (isBlank(line.quantity)) {
    errors.quantity = "الكمية مطلوبة";
  } else {
    const error = validateMoney(line.quantity, DECIMALS_4);
    if (error) errors.quantity = error;
    else if (Number(line.quantity) <= 0) errors.quantity = "الكمية يجب أن تكون أكبر من صفر";
  }

  if (!requirePrice) {
    // No price and no line discount on this document.
  } else if (isBlank(line.price)) {
    errors.price = "السعر مطلوب";
  } else {
    const error = validateMoney(line.price, { min: 0, ...DECIMALS_4 });
    if (error) errors.price = error;
  }

  if (requirePrice && !isBlank(line.discount)) {
    if (line.discountType === "percent") {
      const error = validatePercent(line.discount);
      if (error) errors.discount = error;
    } else {
      const error = validateMoney(line.discount, { min: 0, ...DECIMALS_4 });
      if (error) errors.discount = error;
      // The amount can't be bigger than quantity × price (only checked when both are valid).
      else if (!errors.quantity && !errors.price && Number(line.discount) > Number(line.quantity) * Number(line.price)) {
        errors.discount = "الخصم أكبر من قيمة البند";
      }
    }
  }

  if (requireTax) {
    const error = validateLineTax(line.taxPercent);
    if (error) errors.taxPercent = error;
  }

  if (String(line.notes ?? "").trim().length > LINE_NOTES_MAX) {
    errors.notes = `الحد الأقصى ${LINE_NOTES_MAX} حرفًا`;
  }
  return errors;
}

// Validates every non-empty line.
// → { errors: [ {...} per row ({} for a valid or empty row) ], filledCount, hasErrors }
// filledCount === 0 → the page shows "يجب إضافة بند واحد على الأقل".
// { requirePrice: false } → a document without prices (stock transfer): price and discount are not checked.
// { requireTax: true } → the line's «الضريبة %» is checked too (Week 9: the documents that send a rate per line).
export function validateLines(lines, { requirePrice = true, requireTax = false } = {}) {
  const errors = lines.map((line) => (isEmptyLine(line) ? {} : validateLine(line, requirePrice, requireTax)));
  return {
    errors,
    filledCount: lines.filter((line) => !isEmptyLine(line)).length,
    hasErrors: errors.some((lineErrors) => Object.keys(lineErrors).length > 0),
  };
}
