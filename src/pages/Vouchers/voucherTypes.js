// The two voucher screens (سندات القبض / سندات الصرف) are ONE component: everything that differs lives here.
// The routes pass type="RECEIPT" | "PAYMENT"; the pages read getVoucherType(type).
// Docs: ../backend/doc/week4/vouchers.txt — the type comes from the URL (apiPath), never from the body.
//
// partySign = how the voucher moves a customer's / supplier's balance (the app's signed balance, getBalanceSide):
//   receipt: the party is CREDITED → a customer's balance goes down (−), a supplier's goes up (+)
//   payment: the party is DEBITED  → a customer's balance goes up (+), a supplier's goes down (−)
//   an employee (Week 7, 1107) moves like a customer: a payment = an advance (سلفة, + he owes more), a receipt = he
//   pays it back (سداد, −).
const VOUCHER_TYPES = {
  RECEIPT: {
    type: "RECEIPT",
    apiPath: "/receipt-vouchers",
    basePath: "/receipt-vouchers",
    sourceType: "RV",
    title: "سندات القبض",
    subtitle: "الفلوس التي دخلت الخزن والبنوك",
    singular: "سند قبض",
    newLabel: "سند قبض جديد",
    defaultPartyType: "CUSTOMER",
    cashVerb: "يدخل إلى",
    // The post confirm: "سيدخل 300.00 إلى «الخزنة الرئيسية»"
    postCashText: (amount, cash) => `سيدخل ${amount} إلى «${cash}»`,
    // ?source=<code> on /new (the "تحصيل" button of a sales invoice) → the notes.
    sourceNotes: (code) => `تحصيل فاتورة ${code}`,
    partySign: { CUSTOMER: -1, SUPPLIER: 1, EMPLOYEE: -1 },
    // The gray hint of each "نوع الطرف" card.
    partyHints: {
      CUSTOMER: "تحصيل من عميل",
      SUPPLIER: "مبلغ رده لنا مورد",
      EMPLOYEE: "سداد سلفة أو عجز من موظف",
      ACCOUNT: "إيراد أو أي حساب آخر",
    },
  },
  PAYMENT: {
    type: "PAYMENT",
    apiPath: "/payment-vouchers",
    basePath: "/payment-vouchers",
    sourceType: "PV",
    title: "سندات الصرف",
    subtitle: "الفلوس التي خرجت من الخزن والبنوك",
    singular: "سند صرف",
    newLabel: "سند صرف جديد",
    defaultPartyType: "SUPPLIER",
    cashVerb: "يخرج من",
    postCashText: (amount, cash) => `سيخرج ${amount} من «${cash}»`,
    sourceNotes: (code) => `سداد فاتورة ${code}`,
    partySign: { CUSTOMER: 1, SUPPLIER: -1, EMPLOYEE: 1 },
    partyHints: {
      CUSTOMER: "مبلغ نرده لعميل",
      SUPPLIER: "سداد لمورد",
      EMPLOYEE: "سلفة لموظف",
      ACCOUNT: "مصروف، أو تحويل للبنك، أو عهدة عربية",
    },
  },
};

export function getVoucherType(type) {
  return VOUCHER_TYPES[type];
}

// The party of a saved voucher (list rows, details, print): { name, code } of its customer / supplier / account, or
// null. An employee (Week 7) is { id, fullName } only: → { name: fullName, code: "" }.
export function getVoucherParty(voucher) {
  if (voucher.partyType === "CUSTOMER") return voucher.customer;
  if (voucher.partyType === "SUPPLIER") return voucher.supplier;
  if (voucher.partyType === "EMPLOYEE") return voucher.employee ? { name: voucher.employee.fullName, code: "" } : null;
  return voucher.account;
}
