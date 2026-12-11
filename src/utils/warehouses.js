// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.6, week8flow §4 decision 6): a branch may have ONE damaged-goods warehouse
// (مخزن التالف, "isDamaged": true, e.g. «تالف - فرع المعادي»), made by the server on the first damaged sales return.
// Sales / purchase invoices and quotations, converting a quotation, the opening stock (screen + Excel import) refuse
// it (400 BAD_REQUEST warehouseId, DAMAGED_WAREHOUSE_AR in utils/errorTexts.js): their warehouse dropdowns leave it
// out. Sales / purchase returns, stock transfers, stock counts and the stock reports keep it (no filter there).
//
// Usage: withoutDamaged(inventories) → the same list without the damaged-goods warehouses.
export function withoutDamaged(warehouses) {
  return warehouses.filter((warehouse) => !warehouse.isDamaged);
}
