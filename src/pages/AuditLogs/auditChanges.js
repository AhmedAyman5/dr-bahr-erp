// Turns the "changes" of an audit line into what the details modal shows (plain: no React, no API).
// Source: ../backend/doc/week5/audit.txt ("changes of an UPDATE") + FRONTEND_WEEK5_READ_FIRST.txt PART 6 §3.
//
// formatAuditChanges(changes, { permissionLabels }) →
//   {
//     empty:       true when there is nothing to show (changes null / {}) → "لا توجد تفاصيل إضافية"
//     rows:        [{ key, label, labelLtr, from, to }]   one row per changed field (الحقل | قبل | بعد)
//     notes:       ["عدد البنود: 1 ← 1 (البنود اتبدلت)", "تم تغيير كلمة المرور", "تمت إضافة صورة الصنف", ...]
//     permissions: null | { added: [{ key, text, ltr }], removed: [...] }   (a role's permissions)
//   }
// permissionLabels = { "<key>": "<Arabic label>" } from GET /permissions, or null (the user lacks roles.manage):
// then the keys themselves are shown (ltr).
import { FIELD_AR } from "../../utils/errorTexts";
import { formatCount, formatDateTime, formatDay, formatFileSize } from "../../utils/format";
import {
  ADJUSTMENT_TYPES,
  ATTENDANCE_STATUSES,
  DOCUMENT_STATUSES,
  ITEM_TYPES,
  PAYMENT_TYPES,
  QUOTATION_STATUSES,
  RETURN_CONDITIONS,
  getLabel,
} from "../../utils/labels";

export const EMPTY_VALUE = "—";

// Enum fields shown with their Arabic label (the value itself when unknown).
const ENUM_FIELDS = {
  status: [...QUOTATION_STATUSES, ...DOCUMENT_STATUSES, ...ATTENDANCE_STATUSES], // Week 11: an attendance record
  type: ADJUSTMENT_TYPES, // Week 11: a bonus / penalty (any other type value is shown as it is)
  paymentType: PAYMENT_TYPES,
  itemType: ITEM_TYPES,
  condition: RETURN_CONDITIONS, // Week 8: a sales return's «حالة البضاعة»
};

// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.5): a product's image line has PLAIN values (not { from, to }):
// { image: "added" | "removed", mimeType: "image/jpeg", sizeBytes: 48213 }.
const IMAGE_TYPES = { "image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WebP" };

function imageNote(key, change) {
  if (key === "image") return change === "removed" ? "تم مسح صورة الصنف" : "تمت إضافة صورة الصنف";
  if (key === "mimeType") return `نوع الصورة: ${IMAGE_TYPES[change] ?? change}`;
  return `حجم الصورة: ${formatFileSize(change)}`;
}

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
// A date-only column comes back as midnight UTC: shown as a day (never shifted by the time zone).
const MIDNIGHT_UTC = /T00:00:00(\.0+)?Z$/;

// One value of a { from, to } pair, as text.
export function formatAuditValue(key, value) {
  if (value === null || value === undefined || value === "") return EMPTY_VALUE;
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (ENUM_FIELDS[key]) {
    const label = getLabel(ENUM_FIELDS[key], value);
    return label === "-" ? String(value) : label;
  }
  if (typeof value === "string" && ISO_DATE_TIME.test(value)) {
    return MIDNIGHT_UTC.test(value) ? formatDay(value) : formatDateTime(value);
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function isFromTo(change) {
  return change !== null && typeof change === "object" && "from" in change && "to" in change;
}

function permissionItems(keys, permissionLabels) {
  return (keys ?? []).map((key) => {
    const label = permissionLabels?.[key];
    return label ? { key, text: label, ltr: false } : { key, text: key, ltr: true };
  });
}

export function formatAuditChanges(changes, { permissionLabels = null } = {}) {
  const result = { empty: true, rows: [], notes: [], permissions: null };
  if (!changes || typeof changes !== "object") return result;

  for (const [key, change] of Object.entries(changes)) {
    if (key === "lines" && isFromTo(change)) {
      result.notes.push(`عدد البنود: ${change.from} ← ${change.to} (البنود اتبدلت)`);
    } else if (key === "password") {
      result.notes.push("تم تغيير كلمة المرور");
    } else if (key === "logo") {
      result.notes.push("تم تغيير الشعار");
    } else if (key === "permissions" && change && typeof change === "object" && !isFromTo(change)) {
      result.permissions = {
        added: permissionItems(change.added, permissionLabels),
        removed: permissionItems(change.removed, permissionLabels),
      };
    } else if (key === "countedLines") {
      result.notes.push(`تم إدخال ${formatCount(change, "بند", "بنود")}`);
    } else if (["image", "mimeType", "sizeBytes"].includes(key) && !isFromTo(change)) {
      result.notes.push(imageNote(key, change));
    } else if (key === "reason") {
      result.notes.push(`السبب: ${change}`);
    } else if (key === "rows") {
      result.notes.push(`عدد الصفوف: ${change}`);
    } else if (isFromTo(change)) {
      const label = FIELD_AR[key];
      result.rows.push({
        key,
        label: label ?? key,
        labelLtr: !label,
        from: formatAuditValue(key, change.from),
        to: formatAuditValue(key, change.to),
      });
    } else {
      // Any other plain value the backend may add later: "<label>: <value>".
      result.notes.push(`${FIELD_AR[key] ?? key}: ${formatAuditValue(key, change)}`);
    }
  }

  result.empty = result.rows.length === 0 && result.notes.length === 0 && !result.permissions;
  return result;
}
