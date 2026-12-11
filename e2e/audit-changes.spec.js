// Node-only checks of src/pages/AuditLogs/auditChanges.js (no page): every kind of "changes" of an audit line
// (../backend/doc/week5/audit.txt "changes of an UPDATE" + its real examples). Dates are checked in ANY time zone:
// a date-only value (midnight UTC) must stay its own day; a date-time is shown with formatDateTime.
// + formatIp (auditLabels.js): the device address of the details modal.
import { test, expect } from "@playwright/test";
import { EMPTY_VALUE, formatAuditChanges, formatAuditValue } from "../src/pages/AuditLogs/auditChanges.js";
import { formatIp } from "../src/pages/AuditLogs/auditLabels.js";
import { formatDateTime } from "../src/utils/format.js";

test("null / {} → empty (\"لا توجد تفاصيل إضافية\")", () => {
  for (const changes of [null, undefined, {}]) {
    expect(formatAuditChanges(changes)).toEqual({ empty: true, rows: [], notes: [], permissions: null });
  }
});

test("{ from, to } → one row per field: Arabic label, unknown key kept as is (ltr), null / \"\" → —", () => {
  const result = formatAuditChanges({
    netTotal: { from: "974.7", to: "779.76" },
    email: { from: null, to: "audit@test.local" },
    notes: { from: "", to: "ملاحظة" },
    someNewColumn: { from: 1, to: 2 },
  });
  expect(result.empty).toBe(false);
  expect(result.rows).toEqual([
    { key: "netTotal", label: "netTotal", labelLtr: true, from: "974.7", to: "779.76" },
    { key: "email", label: "البريد الإلكتروني", labelLtr: false, from: EMPTY_VALUE, to: "audit@test.local" },
    { key: "notes", label: "الملاحظات", labelLtr: false, from: EMPTY_VALUE, to: "ملاحظة" },
    { key: "someNewColumn", label: "someNewColumn", labelLtr: true, from: "1", to: "2" },
  ]);
  expect(result.notes).toEqual([]);
});

test("status / enums → their Arabic labels; booleans → نعم / لا", () => {
  const { rows } = formatAuditChanges({
    status: { from: "ACCEPTED", to: "CONVERTED" },
    paymentType: { from: "CASH", to: "CREDIT" },
    isCash: { from: false, to: true },
  });
  expect(rows.map(({ from, to }) => [from, to])).toEqual([
    ["مقبول", "تم التحويل لفاتورة"],
    ["نقدي", "آجل"],
    ["لا", "نعم"],
  ]);
  // An unknown status stays readable.
  expect(formatAuditValue("status", "ARCHIVED")).toBe("ARCHIVED");
});

test("ISO dates: a date-only column keeps its day, a date-time uses formatDateTime", () => {
  expect(formatAuditValue("invoiceDate", "2026-12-01T00:00:00.000Z")).toBe("1 ديسمبر 2026");
  expect(formatAuditValue("lastLoginDate", "2026-12-06T22:10:00.675Z")).toBe(
    formatDateTime("2026-12-06T22:10:00.675Z"),
  );
});

test('"lines", "password", "logo", "countedLines", "reason", "rows" → their sentences', () => {
  const result = formatAuditChanges({
    lines: { from: 1, to: 2 },
    password: { from: "***", to: "***" },
    logo: { changed: true },
    countedLines: 3,
    reason: "جرد",
    rows: 12,
  });
  expect(result.rows).toEqual([]);
  expect(result.notes).toEqual([
    "عدد البنود: 1 ← 2 (البنود اتبدلت)",
    "تم تغيير كلمة المرور",
    "تم تغيير الشعار",
    "تم إدخال 3 بنود",
    "السبب: جرد",
    "عدد الصفوف: 12",
  ]);
  expect(result.empty).toBe(false);
});

test('a stock edit: quantity / costPrice rows + "السبب: …"', () => {
  const result = formatAuditChanges({
    quantity: { from: "220", to: "218" },
    costPrice: { from: "10.6818", to: "10.6818" },
    reason: "جرد",
  });
  expect(result.rows.map((row) => row.label)).toEqual(["الكمية", "متوسط التكلفة"]);
  expect(result.notes).toEqual(["السبب: جرد"]);
});

test('"permissions" { added, removed } → Arabic labels when known, else the keys (ltr)', () => {
  const changes = {
    name: { from: "تجربة سجل", to: "تجربة سجل 2" },
    permissions: { added: ["customers.view"], removed: ["sales-invoices.view"] },
  };

  const withLabels = formatAuditChanges(changes, { permissionLabels: { "customers.view": "عرض العملاء" } });
  expect(withLabels.rows).toEqual([
    { key: "name", label: "الاسم", labelLtr: false, from: "تجربة سجل", to: "تجربة سجل 2" },
  ]);
  expect(withLabels.permissions).toEqual({
    added: [{ key: "customers.view", text: "عرض العملاء", ltr: false }],
    // A key missing from the labels stays the key.
    removed: [{ key: "sales-invoices.view", text: "sales-invoices.view", ltr: true }],
  });

  // Without roles.manage (no GET /permissions): the keys.
  const withoutLabels = formatAuditChanges(changes);
  expect(withoutLabels.permissions.added).toEqual([{ key: "customers.view", text: "customers.view", ltr: true }]);
});

test("an unknown plain value the backend may add later → \"<label>: <value>\"", () => {
  expect(formatAuditChanges({ quantity: 5 }).notes).toEqual(["الكمية: 5"]);
});

// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.5 / 0.11): PLAIN values, not { from, to }.
test("Week 8: a product image line, a cancel reason, a return's condition, the warranty months", () => {
  expect(formatAuditChanges({ image: "added", mimeType: "image/jpeg", sizeBytes: 48213 }).notes).toEqual([
    "تمت إضافة صورة الصنف",
    "نوع الصورة: JPEG",
    "حجم الصورة: 47 KB",
  ]);
  expect(formatAuditChanges({ image: "removed", mimeType: "image/webp", sizeBytes: 900 }).notes).toEqual([
    "تم مسح صورة الصنف",
    "نوع الصورة: WebP",
    "حجم الصورة: 900 B",
  ]);
  expect(formatAuditChanges({ reason: "العميل لغى" }).notes).toEqual(["السبب: العميل لغى"]);
  const edit = formatAuditChanges({ condition: { from: "SOUND", to: "DAMAGED" }, warrantyMonths: { from: null, to: 12 } });
  expect(edit.rows).toEqual([
    { key: "condition", label: "حالة البضاعة", labelLtr: false, from: "سليم", to: "تالف" },
    { key: "warrantyMonths", label: "مدة الضمان (شهور)", labelLtr: false, from: EMPTY_VALUE, to: "12" },
  ]);
});

test('formatIp: null / "" → "-", "::ffff:" stripped (IPv4-mapped), any other value as is', () => {
  expect(formatIp(null)).toBe("-");
  expect(formatIp("")).toBe("-");
  expect(formatIp("::ffff:172.18.0.1")).toBe("172.18.0.1");
  expect(formatIp("::1")).toBe("::1");
  expect(formatIp("10.0.0.5")).toBe("10.0.0.5");
});
