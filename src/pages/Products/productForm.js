// Plain helpers of the product form (no React, no API): starting values, the client checks and the price-order
// warning. Used by components/ProductFormModal.jsx (+ the tax rate rules by components/BulkTaxModal.jsx).
import { getEtaFieldError } from "../../utils/eta";
import { validateMoney } from "../../utils/money";

// Week 5: the optional ETA fields (FRONTEND_WEEK5_READ_FIRST 0.14).
export const PRODUCT_ETA_KEYS = ["etaCodeType", "etaItemCode"];

// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.4): «مدة الضمان (شهور)», optional, a whole number 0 – 120 (empty = no warranty;
// counted by the server from the sales invoice's date).
export const WARRANTY_MAX = 120;
export const WARRANTY_ERROR = "مدة الضمان لازم تكون من 0 لـ 120 شهر";

// Week 9 (FRONTEND_WEEK9_READ_FIRST 0.1 + PART 1): «نسبة الضريبة %» = taxPercent, required, 0 – 100, at most 2
// decimals ("0" = معفي). The server's VALIDATION_FAILED taxPercent has the same rules: the client checks first.
export const TAX_RANGE_ERROR = "النسبة لازم تكون من 0 لـ 100";
export const TAX_DECIMALS_ERROR = "رقمين عشريين بالكتير";
const TAX_REQUIRED = "نسبة الضريبة مطلوبة";
const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;

// "" when the typed rate may be sent, else the Arabic error.
export function validateTaxPercent(text) {
  const value = String(text ?? "").trim();
  if (value === "") return TAX_REQUIRED;
  if (!NUMBER_PATTERN.test(value) || Number(value) < 0 || Number(value) > 100) return TAX_RANGE_ERROR;
  if ((value.split(".")[1] ?? "").length > 2) return TAX_DECIMALS_ERROR;
  return "";
}

// A 400 VALIDATION_FAILED taxPercent for the rate that was sent: the same rule checked again on that value tells
// which one (never the server's English message); else both rules.
export function taxServerError(sentText) {
  return validateTaxPercent(sentText) || `${TAX_RANGE_ERROR}، ${TAX_DECIMALS_ERROR}`;
}

// A saved rate as the text of the input: "14" stays "14", "12.50" → "12.5"; missing → "0".
export function taxText(value) {
  const number = Number(value);
  return value !== null && value !== undefined && value !== "" && Number.isFinite(number) ? String(number) : "0";
}

// Prices and reorderLimit are Decimal(18,4) and may not be negative.
export const DECIMAL_RULES = { min: 0, maxDecimals: 4 };
const PRICE_FIELDS = ["retailPrice", "wholesalePrice", "bulkWholesalePrice"];

// Starting values: the current data in edit mode, empty in add mode.
// Prices are required, so in add mode they start empty (not 0); reorderLimit starts at 0.
// Week 9: taxPercent = the product's rate in edit mode; a NEW product starts with the settings' defaultTaxPercent
// (defaultTax, "14": FRONTEND_WEEK9_READ_FIRST 0.4).
// Numbers are kept as text while typing ("12.5"); productsApi turns them into numbers.
export function getInitialForm(product, defaultTax = "0") {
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
    taxPercent: product ? taxText(product.taxPercent) : taxText(defaultTax),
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

  const taxError = validateTaxPercent(form.taxPercent);
  if (taxError) errors.taxPercent = taxError;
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

// A save's 400 on a field shown UNDER it (not the barcode: the modal builds that text) → { field, message } or null.
export function getFieldServerError(err, form) {
  const field = err.response?.data?.field;
  // Week 8: the warranty months out of 0 – 120 (VALIDATION_FAILED warrantyMonths).
  if (field === "warrantyMonths") return { field, message: WARRANTY_ERROR };
  // Week 9: the rate out of 0 – 100 or with 3 decimals (VALIDATION_FAILED taxPercent).
  if (field === "taxPercent") return { field, message: taxServerError(form.taxPercent) };
  return getEtaFieldError(err);
}
