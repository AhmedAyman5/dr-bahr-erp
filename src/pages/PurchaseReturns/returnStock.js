// The stock check of a LINKED return's rows ("المتاح في المخزن"). The generic stock functions (toStockMap,
// piecesByProduct, getShortProducts, freeStockItems, getShortLines) are shared: utils/documentStock.js.
// Plain function, no React, no API calls (used by ../useReturnFormData).
import { rowQuantity } from "../../utils/documentReturns";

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
