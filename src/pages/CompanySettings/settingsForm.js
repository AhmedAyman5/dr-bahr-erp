// Plain helpers of the company settings screen (components/SettingsEditor): starting values, what changed, the client
// checks and the server errors that have their own text. No React, no API calls (companySettingsApi.js builds the
// body). Docs: ../backend/doc/week5/settings.txt, FRONTEND_WEEK5_READ_FIRST PART 7.
//
// The form (every value is the typed TEXT; logo = the data URL or "" for none):
//   { companyName, companyNameEn, address, phone, email, taxNumber, commercialRecord, defaultTaxPercent,
//     etaActivityCode, invoiceFooter, logo }

// The text fields and their maximum length (the backend DTO). companyName is also required.
export const MAX_LENGTHS = {
  companyName: 150,
  companyNameEn: 150,
  address: 250,
  phone: 50,
  email: 150,
  taxNumber: 50,
  commercialRecord: 50,
  etaActivityCode: 20,
  invoiceFooter: 500,
};
export const FIELDS = [...Object.keys(MAX_LENGTHS), "defaultTaxPercent", "logo"];

// The logo: PNG / JPEG, at most 500KB (the picture itself: file.size ≤ 512000).
export const LOGO_TYPES = ["image/png", "image/jpeg"];
export const LOGO_MAX_BYTES = 512000;
export const LOGO_ERROR = "اللوجو لازم يكون صورة PNG أو JPEG حجمها أقل من 500 كيلوبايت";

export const NAME_REQUIRED = "اسم الشركة مطلوب";
export const TAX_REQUIRED = "الضريبة مطلوبة";
export const TAX_RANGE = "الضريبة من 0 لـ 100 وبحد أقصى رقمين عشريين";
export const EMAIL_INVALID = "الإيميل غير صحيح";

// Server errors shown under a field ("<code>:<field>"); any other error → the Alert (getErrorMessage).
export const SERVER_FIELD_ERRORS = {
  "BAD_REQUEST:logo": LOGO_ERROR,
  "VALIDATION_FAILED:defaultTaxPercent": TAX_RANGE,
  "VALIDATION_FAILED:email": EMAIL_INVALID,
  "VALIDATION_FAILED:companyName": "اسم الشركة مطلوب (حد أقصى 150 حرف)",
};

// The saved row (GET / PATCH /settings data) → the form. defaultTaxPercent "14" stays "14" ("14.50" → "14.5").
export function getInitialForm(settings) {
  const form = {};
  for (const field of Object.keys(MAX_LENGTHS)) form[field] = settings[field] ?? "";
  const tax = Number(settings.defaultTaxPercent);
  form.defaultTaxPercent = Number.isFinite(tax) ? String(tax) : "0";
  form.logo = settings.logo ?? "";
  return form;
}

// A field's value as it would be saved: trimmed text (the logo as it is).
function normalized(form, field) {
  const value = form[field] ?? "";
  return field === "logo" ? value : String(value).trim();
}

// The fields whose value differs from the saved one (trimmed: spaces alone are no change). The PATCH sends only
// these; nothing changed → حفظ is disabled and the page has no unsaved changes.
export function getChangedFields(form, savedForm) {
  return FIELDS.filter((field) => normalized(form, field) !== normalized(savedForm, field));
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TAX_PATTERN = /^\d+(\.\d{1,2})?$/;

// The client checks → { [field]: message } (empty = valid).
export function validateForm(form) {
  const errors = {};
  for (const [field, max] of Object.entries(MAX_LENGTHS)) {
    if (String(form[field]).trim().length > max) errors[field] = `الحد الأقصى ${max} حرف`;
  }
  if (!form.companyName.trim()) errors.companyName = NAME_REQUIRED;

  const email = form.email.trim();
  if (email && !errors.email && !EMAIL_PATTERN.test(email)) errors.email = EMAIL_INVALID;

  const tax = form.defaultTaxPercent.trim();
  if (tax === "") errors.defaultTaxPercent = TAX_REQUIRED;
  else if (!TAX_PATTERN.test(tax) || Number(tax) > 100) errors.defaultTaxPercent = TAX_RANGE;
  return errors;
}

// A chosen logo file: "" when it may be read, else LOGO_ERROR (checked BEFORE reading it).
export function getLogoFileError(file) {
  return LOGO_TYPES.includes(file.type) && file.size <= LOGO_MAX_BYTES ? "" : LOGO_ERROR;
}
