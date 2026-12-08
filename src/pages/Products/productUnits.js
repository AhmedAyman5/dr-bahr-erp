// Plain helpers of the product units form (components/ProductUnitsModal): the starting values, the client checks and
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

// The client checks before saving → { field: "Arabic error" } (empty = valid). On edit the unit can't change.
export function validateUnitForm(form, isEdit) {
  const errors = {};
  if (!isEdit && !form.itemUnitId) errors.itemUnitId = "الوحدة مطلوبة";
  const factorError = getFactorError(form.factor);
  if (factorError) errors.factor = factorError;
  const priceError = validateMoney(form.retailPrice, { min: 0, ...DECIMALS });
  if (priceError) errors.retailPrice = priceError;
  return errors;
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

// The barcode 409 of the product form AND this form (Week 5, FRONTEND_WEEK5_READ_FIRST 0.16): a barcode already used
// in the OTHER table (a product's own barcode vs a unit's barcode, deleted rows too). Its message is STABLE (Mazen,
// like the "in use" delete messages: CLAUDE.md §3 rule 9): "barcode is already used by PRD-915885 فرشة (كرتونة)".
// The old 409s inside the same table ("barcode already exists", …) keep their own texts (FIELD_MESSAGES).
// Usage: const place = getBarcodeConflictPlace(err); // "PRD-915885 فرشة (كرتونة)" or null
//        if (place) → under the barcode field: <>{BARCODE_USED_TEXT} <bdi>{place}</bdi></>
const PREFIX = "barcode is already used by ";

export const BARCODE_USED_TEXT = "الباركود ده مستخدم قبل كده في:";

export function getBarcodeConflictPlace(err) {
  const { code, field, message } = err?.response?.data || {};
  if (code !== "ALREADY_EXISTS" || field !== "barcode" || typeof message !== "string") return null;
  if (!message.startsWith(PREFIX)) return null;
  return message.slice(PREFIX.length);
}
