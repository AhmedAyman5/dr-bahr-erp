// Plain helpers of the product units form (components/ProductUnitsModal): the starting values, the factor check and
// the server field errors that have their own text. No React, no API calls (productsApi.js builds the body).
import { validateMoney } from "../../utils/money";

// Factors and prices are Decimal(18,4).
export const DECIMALS = { maxDecimals: 4 };

// Field errors from the server that have their own text on this form (the rest: utils/errors.js).
export const FIELD_MESSAGES = {
  "ALREADY_EXISTS:barcode": "الباركود مستخدم بالفعل",
  "BELONGS_TO_DELETED:barcode": "هذا الباركود مرتبط بوحدة محذوفة",
  "VALIDATION_FAILED:factor": "العدد يجب أن يكون أكبر من صفر، وبحد أقصى 4 أرقام بعد العلامة العشرية",
  "VALIDATION_FAILED:retailPrice": "السعر يجب ألا يقل عن 0، وبحد أقصى 4 أرقام بعد العلامة العشرية",
};
// Fields of this form: a server error about one of them is shown under it.
export const FORM_FIELDS = ["itemUnitId", "factor", "barcode", "retailPrice"];

// "" when valid. Required, a number > 0 with at most 4 decimals.
export function getFactorError(text) {
  if (text.trim() === "") return "العدد مطلوب";
  const error = validateMoney(text, DECIMALS);
  if (error) return error;
  if (Number(text) <= 0) return "العدد يجب أن يكون أكبر من صفر";
  return "";
}

// Starting values: the row's data on edit, empty on add. Numbers are kept as typed text.
export function getInitialForm(unit) {
  return {
    itemUnitId: unit?.itemUnitId ?? "",
    factor: unit ? String(unit.factor) : "",
    barcode: unit?.barcode ?? "",
    retailPrice: unit?.retailPrice == null ? "" : String(unit.retailPrice),
  };
}
