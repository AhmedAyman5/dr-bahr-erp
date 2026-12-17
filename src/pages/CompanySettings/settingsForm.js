// Plain helpers of the company settings screen (components/SettingsEditor): starting values, what changed, the client
// checks and the server errors that have their own text. No React, no API calls (companySettingsApi.js builds the
// body). Docs: ../backend/doc/week5/settings.txt, FRONTEND_WEEK5_READ_FIRST PART 7.
//
// The form (every value is the typed TEXT; logo = the data URL or "" for none):
//   { companyName, companyNameEn, address, phone, email, taxNumber, commercialRecord, defaultTaxPercent,
//     etaActivityCode, invoiceFooter, logo, payrollDayDivisor, workHoursPerDay, overtimeMultiplier }
// Week 11 (FRONTEND_WEEK11_READ_FIRST 0.2): «إعدادات الرواتب» = the 3 numbers of the payroll formula (30 / 8 / 1.5 by
// default); never null (the server answers 400), each sent as a number when it changed.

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
// Week 11: the payroll settings (numbers kept as the typed text, like the tax).
export const PAYROLL_FIELDS = ["payrollDayDivisor", "workHoursPerDay", "overtimeMultiplier"];
const FIELDS = [...Object.keys(MAX_LENGTHS), "defaultTaxPercent", "logo", ...PAYROLL_FIELDS];

// The logo: PNG / JPEG, at most 500KB (the picture itself: file.size ≤ 512000).
export const LOGO_TYPES = ["image/png", "image/jpeg"];
const LOGO_MAX_BYTES = 512000;
const LOGO_ERROR = "الشعار لازم يكون صورة PNG أو JPEG حجمها أقل من 500 كيلوبايت";

const NAME_REQUIRED = "اسم الشركة مطلوب";
const TAX_REQUIRED = "الضريبة مطلوبة";
const TAX_RANGE = "الضريبة من 0 لـ 100 وبحد أقصى رقمين عشريين";
const EMAIL_INVALID = "البريد الإلكتروني غير صحيح";
// The doc's texts (0.2), + the decimals rule (each text is true for every refusal of its field).
const PAYROLL_ERRORS = {
  payrollDayDivisor: "عدد أيام الشهر رقم صحيح من 1 إلى 31",
  workHoursPerDay: "ساعات العمل من 1 إلى 24 (رقمين عشريين بالكتير)",
  overtimeMultiplier: "معامل الساعة الإضافية من 1 إلى 5 (رقمين عشريين بالكتير)",
};
// [min, max, the pattern of the typed text]
const PAYROLL_RULES = {
  payrollDayDivisor: [1, 31, /^\d+$/],
  workHoursPerDay: [1, 24, /^\d+(\.\d{1,2})?$/],
  overtimeMultiplier: [1, 5, /^\d+(\.\d{1,2})?$/],
};

// Server errors shown under a field ("<code>:<field>"); any other error → the Alert (getErrorMessage).
export const SERVER_FIELD_ERRORS = {
  "BAD_REQUEST:logo": LOGO_ERROR,
  "VALIDATION_FAILED:defaultTaxPercent": TAX_RANGE,
  "VALIDATION_FAILED:email": EMAIL_INVALID,
  "VALIDATION_FAILED:companyName": "اسم الشركة مطلوب (حد أقصى 150 حرف)",
  "VALIDATION_FAILED:payrollDayDivisor": PAYROLL_ERRORS.payrollDayDivisor,
  "VALIDATION_FAILED:workHoursPerDay": PAYROLL_ERRORS.workHoursPerDay,
  "VALIDATION_FAILED:overtimeMultiplier": PAYROLL_ERRORS.overtimeMultiplier,
};

// The saved row (GET / PATCH /settings data) → the form. defaultTaxPercent "14" stays "14" ("14.50" → "14.5").
export function getInitialForm(settings) {
  const form = {};
  for (const field of Object.keys(MAX_LENGTHS)) form[field] = settings[field] ?? "";
  const tax = Number(settings.defaultTaxPercent);
  form.defaultTaxPercent = Number.isFinite(tax) ? String(tax) : "0";
  form.logo = settings.logo ?? "";
  // "8" stays "8", "1.50" → "1.5"; missing → "" (the check below then asks for it).
  for (const field of PAYROLL_FIELDS) {
    const number = Number(settings[field]);
    form[field] = settings[field] !== null && settings[field] !== undefined && Number.isFinite(number) ? String(number) : "";
  }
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

  for (const [field, [min, max, pattern]] of Object.entries(PAYROLL_RULES)) {
    const text = String(form[field] ?? "").trim();
    const number = Number(text);
    if (!pattern.test(text) || number < min || number > max) errors[field] = PAYROLL_ERRORS[field];
  }
  return errors;
}

// A chosen logo file: "" when it may be read, else LOGO_ERROR (checked BEFORE reading it).
export function getLogoFileError(file) {
  return LOGO_TYPES.includes(file.type) && file.size <= LOGO_MAX_BYTES ? "" : LOGO_ERROR;
}
