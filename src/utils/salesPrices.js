// "فئة السعر" (the price level) of a sales form: it SUGGESTS the selling price of a line from the product's prices.
// Screen only: the level and each line's `priceAuto` flag are never sent (week3flow §4 decision 4, §8).
// No React, no API calls. Two users: the sales quotation and the sales invoice editors.
//
// Usage (pages/SalesQuotations/components/QuotationEditor, pages/SalesInvoices/components/InvoiceEditor):
//   const context = { products, unitsByProduct, level };
//   lines = applyPriceSuggestions(form.lines, lines, context); // LinesTable's onChange
//   lines = refillAutoPrices(form.lines, { ...context, level: newLevel }); // the فئة السعر Select
//   unitsByProduct = withScannedUnit(unitsByProduct, scan); // a barcode scan of a unit (LinesTable onChange)
//
// The rule: a suggestion only fills an EMPTY price, or a price that was filled by a suggestion (priceAuto). A price
// the user typed is never overwritten.
import { roundHalfUp } from "./documentTotals";

export const PRICE_LEVELS = [
  { value: "retail", label: "تجزئة" },
  { value: "wholesale", label: "جملة" },
  { value: "bulkWholesale", label: "جملة الجملة" },
];
export const DEFAULT_PRICE_LEVEL = "wholesale";

// The product's price field of each level (the price of ONE piece = the primary unit).
const PRODUCT_PRICE = {
  retail: "retailPrice",
  wholesale: "wholesalePrice",
  bulkWholesale: "bulkWholesalePrice",
};

// The suggested price TEXT of one line, or "" (nothing to suggest).
// product = the line's product (GET /products), unitsEntry = unitsByProduct[productId] (hooks/useProductUnits:
// GET /products/:id/units, primary row first with id null), itemUnitId = the line's unit, level = PRICE_LEVELS value.
// - the primary unit: factor 1, the product's price;
// - another unit: its row in the loaded units (factor = pieces in it); not loaded yet → "".
// - retail: the unit row's own retailPrice when it has one (not null), else the piece's retail price × factor;
//   wholesale / bulkWholesale: the piece's price × factor (units have no such prices).
// Rounded half up to 4 decimals, without trailing zeros. Not a number or ≤ 0 → "".
export function getSuggestedPrice(product, unitsEntry, itemUnitId, level) {
  if (!product || !itemUnitId || !PRODUCT_PRICE[level]) return "";

  let factor = 1;
  let unitRow = null;
  if (itemUnitId !== product.primaryItemUnitId) {
    if (unitsEntry?.status !== "ready") return "";
    unitRow = unitsEntry.units.find((unit) => unit.itemUnitId === itemUnitId) ?? null;
    if (!unitRow) return "";
    factor = Number(unitRow.factor);
  }

  let value;
  if (level === "retail" && unitRow && unitRow.retailPrice !== null && unitRow.retailPrice !== undefined) {
    value = Number(unitRow.retailPrice);
  } else {
    value = Number(product[PRODUCT_PRICE[level]]) * factor;
  }

  const rounded = roundHalfUp(value, 4);
  if (!Number.isFinite(rounded) || rounded <= 0) return "";
  return String(Number(rounded));
}

// The suggestion of a line in a context { products, unitsByProduct, level }.
function suggestionFor(line, { products, unitsByProduct, level }) {
  const product = products.find((item) => item.id === line.productId);
  return getSuggestedPrice(product, unitsByProduct[line.productId], line.itemUnitId, level);
}

// The lines after a LinesTable change, with the suggested prices. Rows are matched by `key`.
// - a NEW row, or a row whose product / unit changed, with an empty or auto price → the suggestion
//   (priceAuto = there is one);
// - same product + unit but another price → the user typed it: priceAuto false;
// - otherwise the row is returned unchanged (the same object: clearChangedLineMarks compares rows).
export function applyPriceSuggestions(oldLines, newLines, context) {
  const oldByKey = new Map(oldLines.map((line) => [line.key, line]));
  return newLines.map((line) => {
    const old = oldByKey.get(line.key);
    const auto = Boolean(line.priceAuto);
    const choiceChanged = !old || old.productId !== line.productId || old.itemUnitId !== line.itemUnitId;

    if (choiceChanged && (line.price === "" || auto)) {
      const price = suggestionFor(line, context);
      return { ...line, price, priceAuto: price !== "" };
    }
    if (!choiceChanged && old.price !== line.price && auto) return { ...line, priceAuto: false };
    return line;
  });
}

// Another فئة السعر: every auto-filled row gets the new level's suggestion; typed prices stay.
export function refillAutoPrices(lines, context) {
  return lines.map((line) => {
    if (!line.priceAuto) return line;
    const price = suggestionFor(line, context);
    return { ...line, price, priceAuto: price !== "" };
  });
}

// A barcode scan (GET /products/barcode/:barcode data) of a unit (carton…) whose units are not loaded yet: the
// units with that one unit row taken from the scan (factor + its own retailPrice), so the suggestion of the scanned
// line is known at once (retail: the unit's retailPrice, else the piece's price × factor). Loaded units, a scan of
// the primary unit (unit null) or no scan → unitsByProduct unchanged. Never stored: only for that one change.
export function withScannedUnit(unitsByProduct, scan) {
  const productId = scan?.product?.id;
  if (!scan?.unit || unitsByProduct[productId]?.status === "ready") return unitsByProduct;
  const { itemUnitId, factor, retailPrice } = scan.unit;
  return { ...unitsByProduct, [productId]: { status: "ready", units: [{ itemUnitId, factor, retailPrice }] } };
}
