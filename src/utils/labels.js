// Enum values the API sends / accepts (English) + their Arabic labels for the UI.
// Send and compare the `value`, show the `label`. The arrays work directly as Select options.
// Sources: ../backend/doc/week1/ (item types), ../backend/doc/week2/numbering.txt (Week 2 enums) and
// ../backend/doc/week3/week3flow.txt §8 (the Week 3 movement types),
// ../backend/doc/week4/accounts.txt (account types), journal-entries.txt (journal sources).
//
// Usage:
//   <Select options={ITEM_TYPES} ... />
//   getLabel(ITEM_TYPES, product.itemType)  // "STOCK" → "مخزني"
//   getLabel(MOVEMENT_TYPES, movement.type) // "ADJUSTMENT" → "تسوية"

// Product itemType. STOCK is the default.
export const ITEM_TYPES = [
  { value: "STOCK", label: "مخزني" },
  { value: "SERVICE", label: "خدمي" },
];

// Week 5 ETA (الفاتورة الإلكترونية, FRONTEND_WEEK5_READ_FIRST PART 1): a customer's type and a product's code type.
// Optional: "" = none (not sent on create, null on edit).
export const CUSTOMER_TYPES = [
  { value: "BUSINESS", label: "شركة" },
  { value: "PERSON", label: "فرد" },
  { value: "FOREIGNER", label: "أجنبي" },
];
export const ETA_CODE_TYPES = [
  { value: "GS1", label: "GS1" },
  { value: "EGS", label: "EGS" },
];

// Purchase quotation status (عرض سعر شراء). Changed only by the status / convert actions, never sent in a body.
export const QUOTATION_STATUSES = [
  { value: "DRAFT", label: "مسودة" },
  { value: "SENT", label: "مُرسل" },
  { value: "ACCEPTED", label: "مقبول" },
  { value: "REJECTED", label: "مرفوض" },
  { value: "CONVERTED", label: "تم التحويل لفاتورة" },
];

// Purchase invoice / purchase return status. Changed only by the post / cancel actions.
export const DOCUMENT_STATUSES = [
  { value: "DRAFT", label: "مسودة" },
  { value: "POSTED", label: "مُرحّل" },
  { value: "CANCELLED", label: "ملغي" },
];

// Purchase invoice payment type.
export const PAYMENT_TYPES = [
  { value: "CASH", label: "نقدي" },
  { value: "CREDIT", label: "آجل" },
];

// Week 8 (FRONTEND_WEEK8_READ_FIRST 0.8): the condition of a sales return's goods (حالة البضاعة), for the whole
// return. DAMAGED → the server puts the goods in the branch's damaged-goods warehouse (مخزن التالف).
export const RETURN_CONDITIONS = [
  { value: "SOUND", label: "سليم" },
  { value: "DAMAGED", label: "تالف" },
];

// Week 8 (scrap-notes.txt, week8flow §3.2): why a scrap note's line (إذن هالك) left the stock (السبب).
export const SCRAP_REASONS = [
  { value: "BROKEN", label: "كسر" },
  { value: "EXPIRED", label: "صلاحية منتهية" },
  { value: "DEFECT", label: "عيب صناعة" },
  { value: "LOST", label: "فقد" },
  { value: "OTHER", label: "أخرى" },
];

// Week 8 (maintenance-orders.txt, week8flow §3.2 / §6.2): a maintenance order's status (أمر صيانة) — changed only by
// its actions (بدء الصيانة / جاهز / رجّعه للصيانة / تسليم / إلغاء), never sent in the form — and its result (النتيجة),
// asked by «جاهز». StatusBadge `labels={MAINTENANCE_STATUSES}` (its own colors: StatusBadge.jsx).
export const MAINTENANCE_STATUSES = [
  { value: "RECEIVED", label: "تم الاستلام" },
  { value: "IN_REPAIR", label: "تحت الصيانة" },
  { value: "READY", label: "جاهز" },
  { value: "DELIVERED", label: "تم التسليم" },
  { value: "CANCELLED", label: "ملغي" },
];
export const MAINTENANCE_RESULTS = [
  { value: "REPAIRED", label: "اتصلح" },
  { value: "REPLACED", label: "اتغيّر" },
  { value: "SCRAPPED", label: "هالك" },
  { value: "RETURNED_TO_SUPPLIER", label: "رجع للمورد" },
  { value: "NO_FAULT", label: "مفيهوش عطل" },
];

// Stock movement type (the lines of the item card / كارت الصنف).
export const MOVEMENT_TYPES = [
  { value: "OPENING", label: "رصيد افتتاحي" },
  { value: "ADJUSTMENT", label: "تسوية" },
  { value: "PURCHASE", label: "شراء" },
  { value: "PURCHASE_CANCEL", label: "إلغاء فاتورة شراء" },
  { value: "PURCHASE_RETURN", label: "مرتجع شراء" },
  { value: "PURCHASE_RETURN_CANCEL", label: "إلغاء مرتجع شراء" },
  { value: "SALE", label: "بيع" },
  { value: "SALE_CANCEL", label: "إلغاء فاتورة بيع" },
  { value: "SALE_RETURN", label: "مرتجع بيع" },
  { value: "SALE_RETURN_CANCEL", label: "إلغاء مرتجع بيع" },
  { value: "TRANSFER_OUT", label: "تحويل صادر" },
  { value: "TRANSFER_IN", label: "تحويل وارد" },
  { value: "TRANSFER_OUT_CANCEL", label: "إلغاء تحويل صادر" },
  { value: "TRANSFER_IN_CANCEL", label: "إلغاء تحويل وارد" },
  // Week 8 (FRONTEND_WEEK8_READ_FIRST 0.9 / 0.11): a scrap note (إذن هالك) and the parts of a maintenance order.
  { value: "SCRAP", label: "هالك" },
  { value: "SCRAP_CANCEL", label: "إلغاء هالك" },
  { value: "MAINTENANCE", label: "صيانة" },
  { value: "MAINTENANCE_CANCEL", label: "إلغاء صيانة" },
  // Week 10 (FRONTEND_WEEK10_READ_FIRST 0.2): a purchase cost (مصاريف الشراء) posted / cancelled. Quantity 0: only the
  // AVERAGE moves (the value in totalCost, + / −; avgCostAfter = the new average). In neither IN / OUT list (gray).
  { value: "LANDED_COST", label: "مصاريف شراء" },
  { value: "LANDED_COST_CANCEL", label: "إلغاء مصاريف شراء" },
];

// The 2 movement types of quantity 0 that change the average only (Week 10): the item card / movements list show no
// quantity for them, the value (±) + the new average instead.
export const VALUE_ONLY_TYPES = ["LANDED_COST", "LANDED_COST_CANCEL"];

// Movement types that always bring stock IN (+) / take it OUT (−). ADJUSTMENT (تسوية) is in neither list:
// it can be + or − (its quantity says). Used for the badge color (components/ui/MovementTypeBadge).
export const STOCK_IN_TYPES = [
  "OPENING",
  "PURCHASE",
  "PURCHASE_RETURN_CANCEL",
  "SALE_CANCEL",
  "SALE_RETURN",
  "TRANSFER_IN",
  "TRANSFER_OUT_CANCEL",
  "SCRAP_CANCEL",
  "MAINTENANCE_CANCEL",
];
export const STOCK_OUT_TYPES = [
  "PURCHASE_RETURN",
  "PURCHASE_CANCEL",
  "SALE",
  "SALE_RETURN_CANCEL",
  "TRANSFER_OUT",
  "TRANSFER_IN_CANCEL",
  "SCRAP",
  "MAINTENANCE",
];

// Reasons the backend writes in English → Arabic. Stock from Week 1 got ONE opening movement with the
// reason "Week 1 opening balance" (../backend/doc/week2/stock.txt, "Old (Week 1) stock").
// Remove this when the backend sends the reason in Arabic (question for Mazen).
const MOVEMENT_REASONS_AR = {
  "Week 1 opening balance": "رصيد افتتاحي",
};

// Reason of a stock movement for the screen: formatReason("جرد") → "جرد" | empty → "-".
function formatReason(reason) {
  if (!reason) return "-";
  return MOVEMENT_REASONS_AR[reason] ?? reason;
}

// The reason shown under a movement's type badge, or "" for none. A stock count (sourceType "SC") writes the
// reason "جرد SC-2026-000001": the badge "تسوية جرد" + the document number already say it, so it is hidden.
export function getMovementReason(movement) {
  if (!movement.reason || movement.sourceType === "SC") return "";
  return formatReason(movement.reason);
}

// Arabic label of an enum value, or "-" when it is unknown / empty.
export function getLabel(list, value) {
  return list.find((item) => item.value === value)?.label ?? "-";
}

// Week 4: account type (نوع الحساب) of the chart of accounts. Set by the server (= the parent's type), never sent.
export const ACCOUNT_TYPES = [
  { value: "ASSET", label: "أصول" },
  { value: "LIABILITY", label: "خصوم" },
  { value: "EQUITY", label: "حقوق الملكية" },
  { value: "REVENUE", label: "إيرادات" },
  { value: "EXPENSE", label: "مصروفات" },
];

// Week 4: the source of a journal entry (sourceType, المصدر): which document / action wrote it. MANUAL = typed by
// the accountant; every other value = an automatic entry (read only). Labels use the app's own document words.
export const JOURNAL_SOURCES = [
  { value: "PI", label: "فاتورة شراء" },
  { value: "PR", label: "مرتجع شراء" },
  { value: "SI", label: "فاتورة بيع" },
  { value: "SR", label: "مرتجع بيع" },
  { value: "ST", label: "تحويل مخزني" },
  { value: "SC", label: "جرد" },
  { value: "RV", label: "سند قبض" },
  { value: "PV", label: "سند صرف" },
  // Week 7 (FRONTEND_WEEK7_READ_FIRST 0.9 / 0.14): a vehicle expense / a vehicle day (their pages: Prompts 71 / 72).
  { value: "VX", label: "مصروف عربية" },
  { value: "VD", label: "يومية عربية" },
  // Week 8 (FRONTEND_WEEK8_READ_FIRST 0.5 / 0.9 / 0.11): a cash transfer, a scrap note, a maintenance order (their
  // pages: Prompts 81 / 82).
  { value: "CT", label: "تحويل نقدية" },
  { value: "SW", label: "إذن هالك" },
  { value: "MO", label: "أمر صيانة" },
  // Week 10 (FRONTEND_WEEK10_READ_FIRST 0.2 / 0.8): a purchase cost (also the integrity check's document type LC).
  { value: "LC", label: "مصاريف شراء" },
  // Week 11 (FRONTEND_WEEK11_READ_FIRST 0.6): an employee's advance (1107 / the cash box) and a payroll (5208 / 2103 /
  // 1107 / the cash box; its page comes with Prompt 111).
  { value: "EA", label: "سلفة موظف" },
  { value: "PY", label: "مسير رواتب" },
  { value: "MANUAL", label: "قيد يدوي" },
  { value: "OPENING_STOCK", label: "رصيد افتتاحي لصنف" },
  { value: "STOCK_ADJUSTMENT", label: "تسوية مخزون يدوية" },
  { value: "CUSTOMER_OPENING", label: "رصيد افتتاحي لعميل" },
  { value: "SUPPLIER_OPENING", label: "رصيد افتتاحي لمورد" },
];

// A balance: its sign says who owes whom, with the standard accounting labels.
//   customer:  +  → مدين  "على العميل لنا"   |   −  → دائن  "للعميل علينا"
//   supplier:  +  → دائن  "علينا للمورد"     |   −  → مدين  "لنا عند المورد"
//   employee:  +  → مدين  "عليه"             |   −  → دائن  "له"             (Week 7: his balance on 1107)
//   account (by its type; the server signs the balance by type, statements.txt "The balance"), no meaning line:
//     ASSET / EXPENSE:              +  → مدين   |   −  → دائن
//     LIABILITY / EQUITY / REVENUE: +  → دائن   |   −  → مدين
const BALANCE_SIDES = {
  customer: {
    positive: { label: "مدين", meaning: "على العميل لنا" },
    negative: { label: "دائن", meaning: "للعميل علينا" },
  },
  supplier: {
    positive: { label: "دائن", meaning: "علينا للمورد" },
    negative: { label: "مدين", meaning: "لنا عند المورد" },
  },
  employee: {
    positive: { label: "مدين", meaning: "عليه" },
    negative: { label: "دائن", meaning: "له" },
  },
};

const DEBIT_SIDE = { label: "مدين", meaning: "" };
const CREDIT_SIDE = { label: "دائن", meaning: "" };
const DEBIT_ACCOUNT_TYPES = ["ASSET", "EXPENSE"];

function getAccountSides(accountType) {
  return DEBIT_ACCOUNT_TYPES.includes(accountType)
    ? { positive: DEBIT_SIDE, negative: CREDIT_SIDE }
    : { positive: CREDIT_SIDE, negative: DEBIT_SIDE };
}

// getBalanceSide("-250.5", "customer") → { label: "دائن", meaning: "للعميل علينا" }
// getBalanceSide("8911.00", "account", "ASSET") → { label: "مدين", meaning: "" }
// party: "customer" | "supplier" | "employee" | "account" (+ accountType). 0, empty or not a number → null (the amount only).
export function getBalanceSide(value, party, accountType) {
  const number = Number(value);
  if (!Number.isFinite(number) || number === 0) return null;
  const sides = party === "account" ? getAccountSides(accountType) : BALANCE_SIDES[party];
  return number > 0 ? sides.positive : sides.negative;
}

// Week 7 (FRONTEND_WEEK7_READ_FIRST PART 1, week7flow §3.2): the fleet's enums. A vehicle's status is changed by
// hand (PATCH) at any time; a document's type; an expense's type (it decides the expense account: FUEL 5202,
// MAINTENANCE 5203, LICENSE_INSURANCE 5204, the 3 others 5205).
export const VEHICLE_STATUSES = [
  { value: "ACTIVE", label: "شغالة" },
  { value: "MAINTENANCE", label: "في الصيانة" },
  { value: "INACTIVE", label: "متوقفة" },
];
export const VEHICLE_DOCUMENT_TYPES = [
  { value: "VEHICLE_LICENSE", label: "رخصة العربية" },
  { value: "INSURANCE", label: "التأمين" },
  { value: "INSPECTION", label: "الفحص الفني" },
  { value: "OTHER", label: "أخرى" },
];
// A vehicle day's status (vehicle-days.txt): the document statuses with the day's own words (StatusBadge `labels`).
export const VEHICLE_DAY_STATUSES = [
  { value: "DRAFT", label: "مفتوحة" },
  { value: "POSTED", label: "مقفولة" },
  { value: "CANCELLED", label: "ملغية" },
];
// The kind of a fleet alert row (fleet-reports.txt 2).
export const FLEET_ALERT_KINDS = [
  { value: "VEHICLE_DOCUMENT", label: "مستند عربية" },
  { value: "DRIVING_LICENSE", label: "رخصة سواق" },
  { value: "MAINTENANCE_DATE", label: "صيانة بالتاريخ" },
  { value: "MAINTENANCE_KM", label: "صيانة بالكيلو" },
];
export const VEHICLE_EXPENSE_TYPES = [
  { value: "FUEL", label: "بنزين / سولار" },
  { value: "MAINTENANCE", label: "صيانة وقطع غيار" },
  { value: "LICENSE_INSURANCE", label: "رخص وتأمين" },
  { value: "TOLLS", label: "كارتة ومواقف" },
  { value: "FINES", label: "مخالفات" },
  { value: "OTHER", label: "أخرى" },
];

// Week 10 (purchase-costs.txt, week10flow §3.2): a purchase cost's line type (النوع) and how its total is spread over
// the invoice's stock lines (طريقة التوزيع).
export const PURCHASE_COST_TYPES = [
  { value: "SHIPPING", label: "شحن" },
  { value: "CUSTOMS", label: "جمارك" },
  { value: "CLEARANCE", label: "تخليص" },
  { value: "INSURANCE", label: "تأمين" },
  { value: "LOADING", label: "تحميل وتفريغ" },
  { value: "OTHER", label: "أخرى" },
];
export const ALLOCATION_METHODS = [
  { value: "VALUE", label: "بالقيمة" },
  { value: "QUANTITY", label: "بالكمية" },
];

// Week 4: the party of a receipt / payment voucher (نوع الطرف, vouchers.txt). Decides the ONE party id that is sent:
// CUSTOMER → customerId (1103 العملاء), SUPPLIER → supplierId (2101 الموردين), ACCOUNT → accountId (any other leaf),
// EMPLOYEE → employeeId (Week 7: 1107 سلف وعهد الموظفين — an advance / its payback, never the van's custody).
export const VOUCHER_PARTY_TYPES = [
  { value: "CUSTOMER", label: "عميل" },
  { value: "SUPPLIER", label: "مورد" },
  { value: "EMPLOYEE", label: "موظف" },
  { value: "ACCOUNT", label: "حساب آخر" },
];

// Week 11 (hr.txt B, week11flow §3.2): an attendance record's status (الحالة). Only the EXCEPTIONS are saved: a day
// without a record = a normal present day. The minutes (late / overtime) are allowed on PRESENT only.
export const ATTENDANCE_STATUSES = [
  { value: "PRESENT", label: "حاضر" },
  { value: "ABSENT", label: "غياب" },
  { value: "PAID_LEAVE", label: "إجازة مدفوعة" },
  { value: "UNPAID_LEAVE", label: "إجازة من غير مرتب" },
];

// Week 11 (hr.txt C): a bonus / penalty (مكافأة / جزاء) on an employee and a month: an amount OR a number of days.
export const ADJUSTMENT_TYPES = [
  { value: "BONUS", label: "مكافأة" },
  { value: "PENALTY", label: "جزاء" },
];
