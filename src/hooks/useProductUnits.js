// The units of each product used on the lines of a document form (quotation, invoice, not-linked return), cached
// per product: { [productId]: { status: "loading" | "ready" | "missing" | "error", units } }. LinesTable shows them
// in الوحدة ("كرتونة (12 قطعة)"). "missing" = the product was deleted (404).
// The page passes ITS OWN API function (getProductUnits from <page>Api.js): a hook never imports the API.
//
// Usage:
//   // <Page>Form.jsx (the loader): the units of every product already on a saved document's lines.
//   const units = await loadLinesUnits(document.lines, getProductUnits);
//
//   // <X>Editor.jsx: starts from those units, loads the others when a product is chosen.
//   const [unitsByProduct, loadUnits] = useProductUnits(initialUnits, getProductUnits);
//   <LinesTable unitsByProduct={unitsByProduct} onLoadUnits={loadUnits} ... />
//   loadUnits(productId);                  // nothing when already loaded / loading
//   loadUnits(productId, { retry: true }); // "تعذر تحميل الوحدات، إعادة المحاولة"
import { useState } from "react";
import { isNotFoundError } from "../utils/errors";

// One product's entry. Never throws: a failed load is the "error" status (LinesTable offers a retry).
async function loadUnitsEntry(productId, getProductUnits) {
  try {
    return { status: "ready", units: await getProductUnits(productId) };
  } catch (err) {
    return { status: isNotFoundError(err) ? "missing" : "error", units: [] };
  }
}

// The units of every product on these lines (each product once) → { [productId]: entry }.
export async function loadLinesUnits(lines, getProductUnits) {
  const productIds = [...new Set(lines.map((line) => line.productId))];
  const entries = await Promise.all(productIds.map((productId) => loadUnitsEntry(productId, getProductUnits)));
  const units = {};
  productIds.forEach((productId, index) => {
    units[productId] = entries[index];
  });
  return units;
}

function useProductUnits(initialUnits, getProductUnits) {
  const [unitsByProduct, setUnitsByProduct] = useState(initialUnits);

  async function loadUnits(productId, { retry = false } = {}) {
    const cached = unitsByProduct[productId];
    if (cached && !retry && cached.status !== "error") return;
    setUnitsByProduct((old) => ({ ...old, [productId]: { status: "loading", units: [] } }));
    const entry = await loadUnitsEntry(productId, getProductUnits);
    setUnitsByProduct((old) => ({ ...old, [productId]: entry }));
  }

  return [unitsByProduct, loadUnits];
}

export default useProductUnits;
