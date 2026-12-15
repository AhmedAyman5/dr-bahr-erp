// Plain helpers of «تعديل الضريبة» (components/BulkTaxModal, Week 9: FRONTEND_WEEK9_READ_FIRST PART 1 B,
// products.txt 7): the texts, the client checks, the confirm sentence and the server errors. No React, no API.
import { getErrorMessage } from "../../utils/errors";
import { formatCount, formatNumber } from "../../utils/format";
import { taxServerError, validateTaxPercent } from "./productForm";

export const MAX_PRODUCTS = 500;
export const ALL_OR_NOTHING =
  "التعديل بيحصل على كل الأصناف مرة واحدة: لو فيه غلطة في أي صنف، مفيش ولا صنف بيتغير. والمستندات القديمة بتفضل بنسبها.";
export const CATEGORY_HINT = "الأصناف النشطة في التصنيف ده بس";

export const MODES = [
  { value: "products", label: "أصناف مختارة", hint: `اختار من 1 لـ ${MAX_PRODUCTS} صنف من القائمة` },
  { value: "category", label: "تصنيف كامل", hint: CATEGORY_HINT },
];

// "14%" · "0% (معفي)".
export function rateLabel(rate) {
  return Number(rate) === 0 ? "0% (معفي)" : `${formatNumber(rate)}%`;
}

// The client checks → { products?, categoryId?, taxPercent? } (empty = may go on to the confirm step).
// count = the chosen products, or the category's products.
export function validateBulkTax({ mode, count, categoryId, rate }) {
  const errors = {};
  if (mode === "products") {
    if (count === 0) errors.products = "اختار صنف واحد على الأقل";
    else if (count > MAX_PRODUCTS) errors.products = `${MAX_PRODUCTS} صنف بالكتير في المرة الواحدة`;
  } else if (!categoryId) {
    errors.categoryId = "التصنيف مطلوب";
  } else if (count === 0) {
    errors.categoryId = "مفيش أصناف في التصنيف ده";
  }
  const taxError = validateTaxPercent(rate);
  if (taxError) errors.taxPercent = taxError;
  return errors;
}

// The confirm step: what changes, how many, to which rate.
export function confirmText({ mode, count, categoryName, rate }) {
  const target =
    mode === "products"
      ? formatCount(count, "صنف مختار", "أصناف مختارة")
      : `كل الأصناف النشطة في التصنيف «${categoryName}» (${formatCount(count, "صنف", "أصناف")})`;
  return `«نسبة الضريبة» هتبقى ${rateLabel(rate)} في ${target}.`;
}

// The answer { updated } → the success message (0: every product already had this rate).
export function successText(updated) {
  if (Number(updated) === 0) return "كل الأصناف دي نسبتها كده أصلًا";
  return `اتعدّلت نسبة ${formatCount(updated, "صنف", "أصناف")}`;
}

// A refused PATCH → { field: "products" | "categoryId" | "taxPercent" | null, message, refresh }. refresh = a chosen
// product / the category no longer exists: the page reloads its lists (it leaves the list / the Select).
export function bulkTaxError(err, rateText) {
  const { code, field } = err.response?.data || {};
  if (code === "DOES_NOT_EXIST" && field === "productIds") {
    return { field: "products", message: "صنف من المختارين مش موجود أو اتمسح", refresh: true };
  }
  if (code === "DOES_NOT_EXIST" && field === "categoryId") {
    return { field: "categoryId", message: "التصنيف مش موجود أو اتمسح", refresh: true };
  }
  // Neither / both keys, an empty list, more than 500 or an id twice (the client sends none of those).
  if (code === "VALIDATION_FAILED" && field === "productIds") {
    return {
      field: "products",
      message: `اختار أصناف (من 1 لـ ${MAX_PRODUCTS}، من غير تكرار) أو تصنيف، واحد بس منهم`,
      refresh: false,
    };
  }
  if (code === "VALIDATION_FAILED" && field === "taxPercent") {
    return { field: "taxPercent", message: taxServerError(rateText), refresh: false };
  }
  return { field: null, message: getErrorMessage(err), refresh: false };
}
