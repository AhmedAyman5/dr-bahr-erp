// The Arabic labels of the audit log (سجل العمليات): the operation (action) and the kind of record (entityType).
// Source: ../backend/doc/FRONTEND_WEEK5_READ_FIRST.txt PART 6 §4 (+ PART 1 "AuditAction"). Sent / compared as the
// English value, shown with the label; the arrays work directly as Select options.

export const AUDIT_ACTIONS = [
  { value: "CREATE", label: "إنشاء" },
  { value: "UPDATE", label: "تعديل" },
  { value: "DELETE", label: "حذف" },
  { value: "POST", label: "ترحيل" },
  { value: "CANCEL", label: "إلغاء" },
  { value: "STATUS", label: "تغيير الحالة" },
  { value: "LOGIN", label: "تسجيل دخول" },
  { value: "LOGIN_FAILED", label: "محاولة دخول فاشلة" },
  { value: "PASSWORD_CHANGE", label: "تغيير كلمة المرور" },
  { value: "IMPORT", label: "استيراد" },
];

export const AUDIT_ENTITY_TYPES = [
  { value: "Branch", label: "فرع" },
  { value: "Inventory", label: "مخزن" },
  { value: "Categories", label: "تصنيف" },
  { value: "ItemUnit", label: "وحدة" },
  { value: "Currency", label: "عملة" },
  { value: "Product", label: "صنف" },
  { value: "ProductUnit", label: "وحدة صنف" },
  { value: "ProductInventory", label: "رصيد صنف في مخزن" },
  { value: "Customer", label: "عميل" },
  { value: "Supplier", label: "مورد" },
  { value: "Employee", label: "موظف" },
  { value: "User", label: "مستخدم" },
  { value: "AppRole", label: "دور" },
  { value: "Account", label: "حساب" },
  { value: "PurchaseQuotation", label: "عرض سعر شراء" },
  { value: "SalesQuotation", label: "عرض سعر بيع" },
  { value: "PurchaseInvoice", label: "فاتورة شراء" },
  { value: "SalesInvoice", label: "فاتورة بيع" },
  { value: "PurchaseReturn", label: "مرتجع شراء" },
  { value: "SalesReturn", label: "مرتجع بيع" },
  { value: "StockTransfer", label: "تحويل مخزني" },
  { value: "StockCount", label: "جرد" },
  { value: "JournalEntry", label: "قيد يومية" },
  { value: "Voucher", label: "سند" },
  // Week 7 (vehicles.txt / vehicle-expenses.txt "Audit log").
  { value: "Vehicle", label: "عربية" },
  { value: "VehicleDocument", label: "مستند عربية" },
  { value: "VehicleExpense", label: "مصروف عربية" },
  // Week 8 (FRONTEND_WEEK8_READ_FIRST 0.5 / 0.9 / 0.11).
  { value: "CashTransfer", label: "تحويل نقدية" },
  { value: "ScrapNote", label: "إذن هالك" },
  { value: "MaintenanceOrder", label: "أمر صيانة" },
  // Week 10 (purchase-costs.txt "Audit").
  { value: "PurchaseCost", label: "مصاريف شراء" },
  // Week 11 (FRONTEND_WEEK11_READ_FIRST 0.5): attendance, a bonus / penalty, an advance, a payroll. A salary change is
  // an UPDATE of "Employee"; without payroll.view its numbers come as "***" (0.8: shown as they are).
  { value: "Attendance", label: "حضور" },
  { value: "EmployeeAdjustment", label: "مكافأة / جزاء" },
  { value: "EmployeeAdvance", label: "سلفة موظف" },
  { value: "Payroll", label: "مسير رواتب" },
  { value: "CompanySetting", label: "إعدادات الشركة" },
];

// The label, or the English value itself when it is unknown (a new kind the backend adds later).
export function auditActionLabel(action) {
  return AUDIT_ACTIONS.find((item) => item.value === action)?.label ?? action ?? "-";
}

export function entityTypeLabel(entityType) {
  return AUDIT_ENTITY_TYPES.find((item) => item.value === entityType)?.label ?? entityType ?? "-";
}

// A failed login with a username that does not exist (userId null): the line points to no record.
export function isUnknownLogin(line) {
  return line.action === "LOGIN_FAILED" && !line.userId;
}

// The soft badge of an operation: removing / reversing = red, a failed login = amber, the rest neutral.
const ACTION_COLORS = {
  DELETE: "border-red-200 bg-red-50 text-red-700",
  CANCEL: "border-red-200 bg-red-50 text-red-700",
  LOGIN_FAILED: "border-amber-200 bg-amber-50 text-amber-700",
};
const NEUTRAL_COLOR = "border-slate-200 bg-slate-100 text-slate-700";

export function auditActionColor(action) {
  return ACTION_COLORS[action] ?? NEUTRAL_COLOR;
}

// The device address of a line, for the details only (no table column: behind Docker every line has the bridge
// gateway). null / "" → "-"; an IPv4-mapped IPv6 "::ffff:172.18.0.1" → "172.18.0.1"; anything else as is.
export function formatIp(ip) {
  if (!ip) return "-";
  return ip.startsWith("::ffff:") ? ip.slice("::ffff:".length) : ip;
}
