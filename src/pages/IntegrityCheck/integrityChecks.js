// The Arabic title + one-line explanation of each check of GET /accounts/integrity (statements.txt section 5).
// A name that is not here (a new check on the server) → null: the card shows the name itself + the badge only.
const CHECK_TEXTS = {
  ENTRIES_BALANCED: {
    title: "كل قيد متوازن",
    explanation: "مجموع المدين يساوي مجموع الدائن في كل قيد",
  },
  LEDGER_BALANCED: {
    title: "الدفتر كله متوازن",
    explanation: "مجموع كل الحركات المدينة يساوي مجموع كل الحركات الدائنة",
  },
  DOCUMENTS_HAVE_ENTRIES: {
    title: "كل مستند مرحّل له قيد",
    explanation:
      "كل مستند مرحّل (فاتورة، مرتجع، تحويل، جرد، سند، مصروف عربية، يومية عربية) له قيده، والملغي له قيد عكسي",
  },
  PARTY_LINES: {
    title: "كل سطر على العملاء / الموردين / المخزون / الموظفين له طرفه",
    explanation:
      "حتى يساوي رصيد الحساب مجموع أرصدة العملاء أو الموردين أو المخازن أو الموظفين، والعربية على حسابات المصروفات بس",
  },
  INVENTORY_VALUE: {
    title: "قيمة المخزون في الحسابات = قيمة البضاعة في المخازن",
    explanation: "فرق إجمالي أقل من 1.00 جنيه = تقريب قروش ومسموح به",
  },
};

export function getCheckTexts(name) {
  return CHECK_TEXTS[name] ?? null;
}

// The counters of PARTY_LINES (details key → label); the last 2 since Week 7 (FRONTEND_WEEK7_READ_FIRST 0.13). A key
// the answer lacks shows "-" (formatNumber).
export const PARTY_LINE_COUNTS = [
  { key: "customersLinesWithoutCustomerId", label: "سطور العملاء بدون عميل" },
  { key: "suppliersLinesWithoutSupplierId", label: "سطور الموردين بدون مورد" },
  { key: "inventoryLinesWithoutWarehouseId", label: "سطور المخزون بدون مخزن" },
  { key: "employeeLinesWithoutEmployeeId", label: "سطور سلف وعهد الموظفين بدون موظف" },
  { key: "vehicleLinesOnNonExpenseAccounts", label: "سطور عليها عربية على حساب مش مصروفات" },
];
