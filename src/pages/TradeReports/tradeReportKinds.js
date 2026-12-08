// The two kinds of the trade report (plain config, like pages/Vouchers/voucherTypes.js): ONE component
// (TradeReport.jsx) shows the sales report (/reports/sales) or the purchases report (/reports/purchases).
// Docs: ../backend/doc/week6/reports.txt sections 2) and 3), FRONTEND_WEEK6_READ_FIRST PART 3.

// "تجميع حسب": the value sent (groupBy) → its Arabic label (the Select AND the group column's header).
export const GROUP_BY_LABELS = {
  product: "الصنف",
  category: "التصنيف",
  customer: "العميل",
  supplier: "المورد",
  user: "المستخدم",
  branch: "الفرع",
  day: "اليوم",
  month: "الشهر",
};

const SUBTITLE =
  "المبالغ بالعملة الأساسية، بعد الخصم وقبل الضريبة (إلا «بالضريبة»)، والمرتجعات مخصومة — الفواتير المُرحّلة بس";

export const TRADE_REPORT_KINDS = {
  sales: {
    id: "sales",
    title: "تقرير المبيعات والأرباح",
    subtitle: SUBTITLE,
    fileName: "تقرير المبيعات",
    endpoint: "/reports/sales",
    // The party filter: its query key, its groupBy, label, permission (GET /customer needs it) and the row link.
    party: {
      param: "customerId",
      groupBy: "customer",
      label: "العميل",
      emptyLabel: "كل العملاء",
      permission: "customers.view",
      statementPath: (id) => `/customers/${id}/statement`,
    },
    amountKey: "salesAmount",
    amountLabel: "المبيعات",
    netKey: "netSales",
    netLabel: "صافي المبيعات",
    groupByOptions: ["product", "category", "customer", "user", "branch", "day", "month"],
    defaultGroupBy: "product",
    // The المستخدم filter (sales only; GET /users needs users.manage) and the 🔒 cost columns.
    hasUserFilter: true,
    hasCost: true,
    emptyText: "مفيش مبيعات في الفترة دي",
    loadingText: "جارٍ تحميل تقرير المبيعات...",
  },
  purchases: {
    id: "purchases",
    title: "تقرير المشتريات",
    subtitle: SUBTITLE,
    fileName: "تقرير المشتريات",
    endpoint: "/reports/purchases",
    party: {
      param: "supplierId",
      groupBy: "supplier",
      label: "المورد",
      emptyLabel: "كل الموردين",
      permission: "suppliers.view",
      statementPath: (id) => `/suppliers/${id}/statement`,
    },
    amountKey: "purchasesAmount",
    amountLabel: "المشتريات",
    netKey: "netPurchases",
    netLabel: "صافي المشتريات",
    groupByOptions: ["product", "category", "supplier", "branch", "day", "month"],
    defaultGroupBy: "supplier",
    // No user filter (?userId is a 400 here) and no cost key in the answer (a purchase IS the cost).
    hasUserFilter: false,
    hasCost: false,
    emptyText: "مفيش مشتريات في الفترة دي",
    loadingText: "جارٍ تحميل تقرير المشتريات...",
  },
};
