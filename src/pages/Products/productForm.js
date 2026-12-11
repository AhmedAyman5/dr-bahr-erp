// Plain helpers of the product form (no React, no API): starting values, the client checks and the price-order
// warning. Used by components/ProductFormModal.jsx.
import { validateMoney } from "../../utils/money";

// Week 5: the optional ETA fields (FRONTEND_WEEK5_READ_FIRST 0.14).
export const PRODUCT_ETA_KEYS = ["etaCodeType", "etaItemCode"];

// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.4): «مدة الضمان (شهور)», optional, a whole number 0 – 120 (empty = no warranty;
// counted by the server from the sales invoice's date).
export const WARRANTY_MAX = 120;
export const WARRANTY_ERROR = "مدة الضمان لازم تكون من 0 لـ 120 شهر";

// Prices and reorderLimit are Decimal(18,4) and may not be negative.
export const DECIMAL_RULES = { min: 0, maxDecimals: 4 };
const PRICE_FIELDS = ["retailPrice", "wholesalePrice", "bulkWholesalePrice"];

// Starting values: the current data in edit mode, empty in add mode.
// Prices are required, so in add mode they start empty (not 0); reorderLimit starts at 0.
// Numbers are kept as text while typing ("12.5"); productsApi turns them into numbers.
export function getInitialForm(product) {
  return {
    name: product?.name ?? "",
    barcode: product?.barcode ?? "",
    categoryId: product?.categoryId ?? "",
    primaryItemUnitId: product?.primaryItemUnitId ?? "",
    itemType: product?.itemType ?? "STOCK",
    retailPrice: String(product?.retailPrice ?? ""),
    wholesalePrice: String(product?.wholesalePrice ?? ""),
    bulkWholesalePrice: String(product?.bulkWholesalePrice ?? ""),
    reorderLimit: String(product?.reorderLimit ?? "0"),
    // A SERVICE product has no stock, so no expiry date: always unchecked (also fixes old data saved with true).
    hasExpiryDate: product?.itemType === "SERVICE" ? false : (product?.hasExpiryDate ?? false),
    warrantyMonths: product?.warrantyMonths == null ? "" : String(product.warrantyMonths),
    etaCodeType: product?.etaCodeType ?? "",
    etaItemCode: product?.etaItemCode ?? "",
  };
}

// The client checks before saving → { field: "Arabic error" } (empty = valid).
export function validateProductForm(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = "الاسم مطلوب";
  if (!form.categoryId) errors.categoryId = "التصنيف مطلوب";
  if (!form.primaryItemUnitId) errors.primaryItemUnitId = "الوحدة الأساسية مطلوبة";

  for (const field of PRICE_FIELDS) {
    const priceError = form[field].trim() === "" ? "السعر مطلوب" : validateMoney(form[field], DECIMAL_RULES);
    if (priceError) errors[field] = priceError;
  }

  // Optional: empty = 0.
  const reorderLimitError = validateMoney(form.reorderLimit, DECIMAL_RULES);
  if (reorderLimitError) errors.reorderLimit = reorderLimitError;

  // Optional: empty = no warranty; else a whole number 0 – 120 (Western digits).
  const warranty = form.warrantyMonths.trim();
  if (warranty && !(/^\d+$/.test(warranty) && Number(warranty) <= WARRANTY_MAX)) errors.warrantyMonths = WARRANTY_ERROR;
  return errors;
}

// True when all 3 prices are valid numbers but NOT retail ≥ wholesale ≥ bulk wholesale.
// Only a warning: the backend accepts any order.
export function hasUnusualPriceOrder(form) {
  const allValid = PRICE_FIELDS.every(
    (field) => form[field].trim() !== "" && validateMoney(form[field], DECIMAL_RULES) === "",
  );
  if (!allValid) return false;

  const retail = Number(form.retailPrice);
  const wholesale = Number(form.wholesalePrice);
  const bulkWholesale = Number(form.bulkWholesalePrice);
  return !(retail >= wholesale && wholesale >= bulkWholesale);
}
