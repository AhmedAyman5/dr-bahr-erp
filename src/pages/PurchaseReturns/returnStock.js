// The stock checks of the return pages ("المتاح في المخزن"): the warehouse stock as a Map, the pieces a return needs
// per product, the products / lines that need more than the warehouse has. A warning only: posting refuses it
// (INSUFFICIENT_STOCK). Plain functions, no React, no API calls (ReturnEditor's useReturnFormData, the details page).
import { roundHalfUp, toNumber } from "../../utils/documentTotals";
import { rowQuantity } from "./returnForm";

// The stock rows of a warehouse (GET /product-inventory/inventory/:id) → Map productId → { quantity, costPrice }
// (pieces, the average cost). A product that is not in the warehouse has no entry (= 0 available).
export function toStockMap(stockRows) {
  return new Map(
    (stockRows ?? []).map((row) => [row.productId, { quantity: Number(row.quantity), costPrice: row.costPrice }]),
  );
}

// The pieces this return needs per STOCK product: Map productId → pieces (lines of the same product added up).
// items = [{ productId, itemType, quantity (number), factor (number) }] — one per line with a valid quantity.
export function piecesByProduct(items) {
  const needed = new Map();
  for (const item of items) {
    if (item.itemType !== "STOCK" || !(item.quantity > 0) || !(item.factor > 0)) continue;
    needed.set(item.productId, roundHalfUp((needed.get(item.productId) ?? 0) + item.quantity * item.factor, 4));
  }
  return needed;
}

// The products whose needed pieces are more than the warehouse has → Set of productIds.
export function getShortProducts(needed, stockMap) {
  const short = new Set();
  for (const [productId, pieces] of needed) {
    if (pieces > (stockMap.get(productId)?.quantity ?? 0)) short.add(productId);
  }
  return short;
}

// Linked form rows → piecesByProduct items (product / factor from the invoice line).
export function linkedStockItems(form, invoice) {
  return (invoice?.lines ?? []).flatMap((line) => {
    const quantity = rowQuantity(form, line.id);
    if (quantity === null) return [];
    return [
      { productId: line.productId, itemType: line.product?.itemType, quantity, factor: Number(line.unitFactor) },
    ];
  });
}

// Not-linked form lines → piecesByProduct items. The factor comes from the loaded units of the product (the primary
// unit is 1 even before they load); a line whose factor is not known yet is skipped.
export function freeStockItems(form, productById, unitsByProduct) {
  return form.lines.flatMap((line) => {
    const quantity = toNumber(line.quantity);
    const product = productById.get(line.productId);
    if (!product || !line.itemUnitId || quantity === null || quantity <= 0) return [];
    const unit = unitsByProduct[line.productId]?.units?.find((item) => item.itemUnitId === line.itemUnitId);
    const factor = unit ? Number(unit.factor) : line.itemUnitId === product.primaryItemUnitId ? 1 : null;
    if (factor === null) return [];
    return [{ productId: line.productId, itemType: product.itemType, quantity, factor }];
  });
}

// Details page (a DRAFT): the numbers (from 1) of the STOCK lines whose product needs more pieces (all its lines
// added up) than the warehouse has now. Posting would refuse them (INSUFFICIENT_STOCK).
export function getShortLines(ret, stockRows) {
  const needed = piecesByProduct(
    ret.lines.map((line) => ({
      productId: line.productId,
      itemType: line.product?.itemType,
      quantity: Number(line.baseQuantity),
      factor: 1,
    })),
  );
  const short = getShortProducts(needed, toStockMap(stockRows));
  return ret.lines.flatMap((line, index) => (short.has(line.productId) ? [index + 1] : []));
}
