// The optional ETA fields (الفاتورة الإلكترونية) of the branch, item unit, customer and product forms.
// Docs: ../backend/doc/FRONTEND_WEEK5_READ_FIRST.txt PART 0 entry 0.14. They are only stored (nothing is sent to the
// Tax Authority): all optional, left out on create when empty, null on edit when emptied (utils/body optionalField).
//
// Usage (in a form modal):
//   <CollapsibleSection title={ETA_SECTION_TITLE} note={ETA_SECTION_NOTE} defaultOpen={hasAnyValue(initialForm, KEYS)}>
//   ETA_ADDRESS_FIELDS.map((field) => <Input key={field.name} label={field.label} maxLength={ETA_TEXT_MAX} ... />)
//   validateNationalId(form.nationalId)  → "" or the Arabic text (customer)
//   getEtaFieldError(err)                → { field, message } of a server error on one of these keys, or null
export const ETA_SECTION_TITLE = "بيانات الفاتورة الإلكترونية";
export const ETA_SECTION_NOTE = "اختياري: للفاتورة الإلكترونية بتاعة مصلحة الضرائب";

// Most ETA texts are max 100 (etaBranchCode 20, etaUnitCode 10: their forms pass their own maxLength).
export const ETA_TEXT_MAX = 100;

// The address of a branch / a customer.
export const ETA_ADDRESS_FIELDS = [
  { name: "governorate", label: "المحافظة" },
  { name: "city", label: "المدينة" },
  { name: "street", label: "الشارع" },
  { name: "buildingNumber", label: "رقم المبنى" },
];
export const ETA_ADDRESS_KEYS = ETA_ADDRESS_FIELDS.map((field) => field.name);

// Every ETA key of the 4 forms (a server error on one of them goes under its field).
const ETA_KEYS = ["etaBranchCode", "etaUnitCode", "etaCodeType", "etaItemCode", "customerType", "nationalId"].concat(
  ETA_ADDRESS_KEYS,
);

const NATIONAL_ID_TEXT = "الرقم القومي لازم يكون 14 رقم";
const CHOOSE_FROM_LIST_TEXT = "اختار قيمة من القائمة";
const TOO_LONG_TEXT = "النص أطول من المسموح";

// VALIDATION_FAILED on a key: the enums → not in the list; nationalId → not 14 digits; the texts → too long.
const SERVER_TEXTS = {
  nationalId: NATIONAL_ID_TEXT,
  customerType: CHOOSE_FROM_LIST_TEXT,
  etaCodeType: CHOOSE_FROM_LIST_TEXT,
};

// The starting text of each key: the saved value in edit mode ("" for null / add mode).
export function etaInitialValues(record, keys) {
  return Object.fromEntries(keys.map((key) => [key, record?.[key] ?? ""]));
}

// True when one of the keys has a value (the section starts open).
export function hasAnyValue(form, keys) {
  return keys.some((key) => String(form[key] ?? "").trim() !== "");
}

// The customer's national ID: empty, or exactly 14 digits (like the backend).
export function validateNationalId(text) {
  const value = String(text ?? "").trim();
  return value && !/^\d{14}$/.test(value) ? NATIONAL_ID_TEXT : "";
}

export function getEtaFieldError(error) {
  const { code, field } = error?.response?.data || {};
  if (code !== "VALIDATION_FAILED" || !ETA_KEYS.includes(field)) return null;
  return { field, message: SERVER_TEXTS[field] || TOO_LONG_TEXT };
}
