// The Arabic error texts of the maintenance order pages (form, details, actions, parts), by code + field — never by
// the English message (CLAUDE.md §3 rule 9). Where one code + field has several meanings, the text is true for all
// of them (BAD_REQUEST salesInvoiceId = not POSTED / another customer / the device is not on it).
// Docs: ../backend/doc/week8/maintenance-orders.txt + FRONTEND_WEEK8_READ_FIRST PART 3 "Errors to show".
// Plain functions, no React. The rest falls back on utils/errors.js getErrorMessage.
import { getErrorMessage, getLineError } from "../../utils/errors";
import { FUTURE_DATE_TEXT } from "./maintenanceHelpers";

const STATUS_CHANGED_TEXT = "العملية دي مش متاحة في حالة الأمر دلوقتي: الصفحة بتتحدث بالحالة الحقيقية";
export const OUT_OF_WARRANTY_TEXT = "الجهاز برا الضمان: القطع تتباع في فاتورة الأجرة";

// "<code>:<field>" of a header field.
const FIELD_TEXTS = {
  "BAD_REQUEST:salesInvoiceId": "الفاتورة دي مينفعش تتربط بالأمر: لازم تكون مرحّلة، ولنفس العميل، وفيها الصنف ده",
  "DOES_NOT_EXIST:salesInvoiceId": "فاتورة البيع مش موجودة أو اتمسحت",
  "FORBIDDEN:salesInvoiceId": "الفاتورة دي من فرع تاني: المدير بس اللي يقدر يفتح الأمر ده",
  "BAD_REQUEST:chargeInvoiceId": "فاتورة الأجرة لازم تكون مرحّلة ولنفس العميل",
  "ALREADY_EXISTS:chargeInvoiceId": "الفاتورة دي مربوطة بأمر صيانة تاني",
  "DOES_NOT_EXIST:chargeInvoiceId": "فاتورة الأجرة مش موجودة أو اتمسحت",
  "FORBIDDEN:chargeInvoiceId": "الفاتورة دي من فرع تاني",
  "BAD_REQUEST:receivedDate": FUTURE_DATE_TEXT,
  "BAD_REQUEST:deliveredDate": "تاريخ التسليم مينفعش يكون قبل الاستلام",
  "VALIDATION_FAILED:result": "اختار النتيجة الأول",
  "DOES_NOT_EXIST:branchId": "الفرع مش موجود أو اتمسح",
  "DOES_NOT_EXIST:customerId": "العميل مش موجود أو اتمسح",
  "DOES_NOT_EXIST:productId": "الصنف مش موجود أو اتمسح",
  "DOES_NOT_EXIST:technicianId": "الفني مش موجود أو اتمسح",
};

// "<code>:<field>" of a part ("lines.N.<field>"). BAD_REQUEST warehouseId = another branch's warehouse OR the
// damaged-goods one (the form offers neither: a change meanwhile).
const PART_TEXTS = {
  "INSUFFICIENT_STOCK:quantity": "القطعة مش موجودة في المخزن بالكمية دي",
  "BAD_REQUEST:warehouseId": "المخزن لازم يكون من فرع الأمر، ومش مخزن التالف",
  "BAD_REQUEST:productId": "الخدمة ملهاش مخزون",
  "BAD_REQUEST:itemUnitId": "الوحدة دي مش متعرّفة للصنف ده",
  "DOES_NOT_EXIST:productId": "الصنف مش موجود أو اتمسح",
  "DOES_NOT_EXIST:warehouseId": "المخزن مش موجود أو اتمسح",
};

// The Arabic message of a save / action error. action = "save" (the form) | "parts" | "status" | "deliver" |
// "cancel" | "delete" | "link".
export function getMaintenanceErrorMessage(err, { action = "save" } = {}) {
  const { code, field } = err?.response?.data || {};
  if (code === "INVALID_STATUS") return STATUS_CHANGED_TEXT;

  const part = getLineError(err);
  if (part?.field) {
    const text = PART_TEXTS[`${code}:${part.field}`];
    if (text) return `القطعة رقم ${part.lineIndex + 1}: ${text}`;
    return getErrorMessage(err, { lineLabel: "القطعة" });
  }
  // BAD_REQUEST lines: out of warranty with parts (saving parts / a form change that ends the warranty).
  if (code === "BAD_REQUEST" && field === "lines") {
    return action === "save" ? `${OUT_OF_WARRANTY_TEXT}. امسح قطع الغيار الأول، وبعدين احفظ التعديل` : OUT_OF_WARRANTY_TEXT;
  }
  const text = FIELD_TEXTS[`${code}:${field}`];
  if (text) return text;
  return getErrorMessage(err);
}

// The message without "القطعة رقم N: " (shown under the field of that row).
export function withoutPartPrefix(message) {
  return message.replace(/^القطعة رقم \d+: /, "");
}
