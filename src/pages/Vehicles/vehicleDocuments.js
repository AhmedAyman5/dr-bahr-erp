// Plain functions of a vehicle's documents (مستندات العربية: رخصة / تأمين / فحص, vehicles.txt 6 – 9): how soon a
// document ends (the color of its expiry date), the add form and its errors. No React, no API.
import { toDay } from "../../utils/dates";
import { getErrorMessage } from "../../utils/errors";
import { formatCount } from "../../utils/format";

export const DOCUMENT_NUMBER_MAX = 50;
export const DOCUMENT_NOTES_MAX = 250;
// Within this many days a document is "about to end" (amber), like the fleet alerts' default.
export const SOON_DAYS = 30;

// Whole days from `fromDay` to `toDay` ("YYYY-MM-DD", UTC math: no time zone shifts the day).
export function daysBetween(fromDay, untilDay) {
  const toUtc = (day) => {
    const [year, month, date] = day.split("-").map(Number);
    return Date.UTC(year, month - 1, date);
  };
  return Math.round((toUtc(untilDay) - toUtc(fromDay)) / 86400000);
}

// The expiry state of a document on `today`:
//   ended  → { tone: "red",   text: "خلص" }                       (the expiry day has passed)
//   ≤ 30   → { tone: "amber", text: "باقي 12 يوم" / "بيخلص النهارده" }
//   later  → null (a normal date)
export function getExpiryState(expiryDate, today) {
  const days = daysBetween(today, toDay(expiryDate));
  if (days < 0) return { tone: "red", text: "خلص" };
  if (days === 0) return { tone: "amber", text: "بيخلص النهارده" };
  if (days <= SOON_DAYS) return { tone: "amber", text: `باقي ${formatCount(days, "يوم", "أيام")}` };
  return null;
}

// ---- The add form: { type, number, issueDate, expiryDate, notes } (typed text) ----

const EXPIRY_BEFORE_ISSUE = "تاريخ الانتهاء لازم يكون بعد تاريخ الإصدار أو في نفس اليوم";

export const EMPTY_DOCUMENT = { type: "", number: "", issueDate: "", expiryDate: "", notes: "" };

// invalid = DateInput's flags { issueDate, expiryDate }. → { ok, errors }
export function validateDocument(form, invalid) {
  const errors = {};
  if (!form.type) errors.type = "اختر نوع المستند";
  if (form.number.trim().length > DOCUMENT_NUMBER_MAX) errors.number = `الحد الأقصى ${DOCUMENT_NUMBER_MAX} حرف`;
  if (invalid.issueDate) errors.issueDate = "تاريخ غير صحيح";
  if (invalid.expiryDate) errors.expiryDate = "تاريخ غير صحيح";
  else if (!form.expiryDate) errors.expiryDate = "اكتب تاريخ الانتهاء";
  else if (form.issueDate && form.expiryDate < form.issueDate) errors.expiryDate = EXPIRY_BEFORE_ISSUE;
  if (form.notes.trim().length > DOCUMENT_NOTES_MAX) errors.notes = `الحد الأقصى ${DOCUMENT_NOTES_MAX} حرف`;
  return { ok: Object.keys(errors).length === 0, errors };
}

// POST /vehicles/:id/documents: the filled fields only.
export function toDocumentBody(form) {
  const body = { type: form.type, expiryDate: form.expiryDate };
  if (form.number.trim()) body.number = form.number.trim();
  if (form.issueDate) body.issueDate = form.issueDate;
  if (form.notes.trim()) body.notes = form.notes.trim();
  return body;
}

const DOCUMENT_ERRORS = {
  "BAD_REQUEST:expiryDate": EXPIRY_BEFORE_ISSUE,
  "VALIDATION_FAILED:type": "اختر نوع المستند",
  "VALIDATION_FAILED:expiryDate": "اكتب تاريخ الانتهاء",
  "VALIDATION_FAILED:number": `رقم المستند بحد أقصى ${DOCUMENT_NUMBER_MAX} حرف`,
};

export const DOCUMENT_FIELDS = ["type", "number", "issueDate", "expiryDate", "notes"];

// A save / renew / delete error of a document. 404 = the document (or its vehicle) is gone.
export function getDocumentErrorMessage(err) {
  const { code, field } = err?.response?.data || {};
  if (code === "NOT_FOUND") return "المستند غير موجود (اتمسح من شوية؟)";
  return DOCUMENT_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}
