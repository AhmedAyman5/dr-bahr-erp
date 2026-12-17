// The help registry ("?" next to a page title + دليل الاستخدام /help). SMALL on purpose: it is in the main bundle,
// so it holds only ids, Sidebar groups and paths — never text. The text of each group is its own lazy file
// (content/<group>.js, loaded the first time a "?" of that group is clicked) + the shared glossary (terms.js).
// How to write the text: STYLE_GUIDE.md. Coverage: e2e/help-content.spec.js fails when a page has no entry (STRICT).
//
// A new entry = one line here (id, the Sidebar group id of components/layout/sidebarGroups.js, its path patterns)
// + the same id in content/<group>.js (+ a loader below for a new group).
// Paths use the patterns of routes/pagePermissions.js (":id" = any part); the LONGEST pattern wins (utils/pathMatch).
// The home page "/" matches ONLY itself (as a pattern it would cover every path: see getHelpPage).
// The FIRST path is the page itself: /help links to it ("افتح الصفحة") and shows the entry only when the user may
// open it.
import { longestMatch, toParts } from "../utils/pathMatch.js";

export const HELP_PAGES = [
  { id: "home", group: "home", paths: ["/"] },
  {
    id: "sales-invoices",
    group: "sales",
    paths: ["/sales-invoices", "/sales-invoices/new", "/sales-invoices/:id", "/sales-invoices/:id/edit"],
  },
  {
    id: "sales-quotations",
    group: "sales",
    paths: ["/sales-quotations", "/sales-quotations/new", "/sales-quotations/:id", "/sales-quotations/:id/edit"],
  },
  {
    id: "sales-returns",
    group: "sales",
    paths: ["/sales-returns", "/sales-returns/new", "/sales-returns/:id", "/sales-returns/:id/edit"],
  },
  {
    id: "maintenance-orders",
    group: "sales",
    paths: ["/maintenance-orders", "/maintenance-orders/new", "/maintenance-orders/:id", "/maintenance-orders/:id/edit"],
  },
  {
    id: "purchase-invoices",
    group: "purchases",
    paths: ["/purchase-invoices", "/purchase-invoices/new", "/purchase-invoices/:id", "/purchase-invoices/:id/edit"],
  },
  {
    id: "purchase-quotations",
    group: "purchases",
    paths: [
      "/purchase-quotations",
      "/purchase-quotations/new",
      "/purchase-quotations/:id",
      "/purchase-quotations/:id/edit",
    ],
  },
  {
    id: "purchase-returns",
    group: "purchases",
    paths: ["/purchase-returns", "/purchase-returns/new", "/purchase-returns/:id", "/purchase-returns/:id/edit"],
  },
  {
    id: "purchase-costs",
    group: "purchases",
    paths: ["/purchase-costs", "/purchase-costs/new", "/purchase-costs/:id", "/purchase-costs/:id/edit"],
  },
  // ONE entry for both voucher screens (one component): /help shows it to whoever may open سندات القبض.
  {
    id: "vouchers",
    group: "cash",
    paths: [
      "/receipt-vouchers",
      "/receipt-vouchers/new",
      "/receipt-vouchers/:id",
      "/receipt-vouchers/:id/edit",
      "/payment-vouchers",
      "/payment-vouchers/new",
      "/payment-vouchers/:id",
      "/payment-vouchers/:id/edit",
    ],
  },
  // Week 8: money between our own cash boxes and banks (the voucher shape).
  {
    id: "cash-transfers",
    group: "cash",
    paths: ["/cash-transfers", "/cash-transfers/new", "/cash-transfers/:id", "/cash-transfers/:id/edit"],
  },
  { id: "customers", group: "parties", paths: ["/customers"] },
  { id: "suppliers", group: "parties", paths: ["/suppliers"] },
  // The longer pattern wins over "/customers" / "/suppliers". No "افتح الصفحة" on /help (it needs a record id).
  { id: "party-statements", group: "parties", paths: ["/customers/:id/statement", "/suppliers/:id/statement"] },
  // المخزون, in the Sidebar's order.
  { id: "stock", group: "stock", paths: ["/stock"] },
  { id: "item-card", group: "stock", paths: ["/item-card"] },
  { id: "products", group: "stock", paths: ["/products"] },
  {
    id: "stock-transfers",
    group: "stock",
    paths: ["/stock-transfers", "/stock-transfers/new", "/stock-transfers/:id", "/stock-transfers/:id/edit"],
  },
  // The list + the count sheet (no form pages).
  { id: "stock-counts", group: "stock", paths: ["/stock-counts", "/stock-counts/:id"] },
  // Week 8: scrap notes (the stock transfer shape).
  {
    id: "scrap-notes",
    group: "stock",
    paths: ["/scrap-notes", "/scrap-notes/new", "/scrap-notes/:id", "/scrap-notes/:id/edit"],
  },
  { id: "stock-movements", group: "stock", paths: ["/stock-movements"] },
  // الأسطول (Week 7). A vehicle's page has its own entry (documents, custody, goods: other jobs than the list).
  { id: "vehicles", group: "fleet", paths: ["/vehicles"] },
  { id: "vehicle-details", group: "fleet", paths: ["/vehicles/:id"] },
  { id: "vehicle-days", group: "fleet", paths: ["/vehicle-days"] },
  { id: "vehicle-day", group: "fleet", paths: ["/vehicle-days/:id"] },
  {
    id: "vehicle-expenses",
    group: "fleet",
    paths: ["/vehicle-expenses", "/vehicle-expenses/new", "/vehicle-expenses/:id", "/vehicle-expenses/:id/edit"],
  },
  { id: "fleet-reports", group: "fleet", paths: ["/reports/fleet"] },
  // An employee's statement: its own entry (not party-statements: another permission, another meaning of the sides).
  { id: "employee-statement", group: "fleet", paths: ["/employees/:id/statement"] },
  // الموارد البشرية (Week 11), in the Sidebar's order.
  { id: "attendance", group: "hr", paths: ["/attendance"] },
  { id: "employee-adjustments", group: "hr", paths: ["/employee-adjustments"] },
  {
    id: "employee-advances",
    group: "hr",
    paths: ["/employee-advances", "/employee-advances/new", "/employee-advances/:id", "/employee-advances/:id/edit"],
  },
  { id: "payrolls", group: "hr", paths: ["/payrolls", "/payrolls/:id"] },
  // التقارير, in the Sidebar's order (أعمار الديون needs reports.accounts, but it sits in this Sidebar group).
  { id: "daily-report", group: "reports", paths: ["/reports/daily"] },
  { id: "sales-report", group: "reports", paths: ["/reports/sales"] },
  { id: "purchases-report", group: "reports", paths: ["/reports/purchases"] },
  // ONE entry for the 3 tabs (?tab=value | reorder | expiry: the query is not part of the path).
  { id: "stock-reports", group: "reports", paths: ["/reports/stock"] },
  // ONE entry for the 2 tabs (?tab=scrap | maintenance).
  { id: "service-reports", group: "reports", paths: ["/reports/service"] },
  { id: "purchase-costs-report", group: "reports", paths: ["/reports/purchase-costs"] },
  { id: "aging-report", group: "reports", paths: ["/reports/aging"] },
  // الحسابات, in the Sidebar's order (+ the ledger of an account: no Sidebar link; "/accounts/:id/ledger" is longer
  // than "/accounts", so it wins).
  {
    id: "journal-entries",
    group: "accounting",
    paths: ["/journal-entries", "/journal-entries/new", "/journal-entries/:id", "/journal-entries/:id/edit"],
  },
  { id: "accounts", group: "accounting", paths: ["/accounts"] },
  { id: "account-ledger", group: "accounting", paths: ["/accounts/:id/ledger"] },
  { id: "trial-balance", group: "accounting", paths: ["/trial-balance"] },
  { id: "income-statement", group: "accounting", paths: ["/reports/income-statement"] },
  { id: "balance-sheet", group: "accounting", paths: ["/reports/balance-sheet"] },
  { id: "vat-report", group: "accounting", paths: ["/reports/vat"] },
  { id: "integrity-check", group: "accounting", paths: ["/integrity-check"] },
  // البيانات الأساسية, in the Sidebar's order.
  { id: "branches", group: "setup", paths: ["/branches"] },
  { id: "inventories", group: "setup", paths: ["/inventories"] },
  { id: "categories", group: "setup", paths: ["/categories"] },
  { id: "units", group: "setup", paths: ["/units"] },
  { id: "currencies", group: "setup", paths: ["/currencies"] },
  { id: "employees", group: "setup", paths: ["/employees"] },
  // الإدارة, in the Sidebar's order.
  { id: "users", group: "admin", paths: ["/users"] },
  { id: "roles", group: "admin", paths: ["/roles"] },
  { id: "settings", group: "admin", paths: ["/settings"] },
  { id: "import", group: "admin", paths: ["/import"] },
  { id: "backups", group: "admin", paths: ["/backups"] },
  { id: "audit-logs", group: "admin", paths: ["/audit-logs"] },
];

// One lazy file per group (Vite makes each import() its own chunk).
const GROUP_LOADERS = {
  home: () => import("./content/home.js"),
  sales: () => import("./content/sales.js"),
  purchases: () => import("./content/purchases.js"),
  cash: () => import("./content/cash.js"),
  parties: () => import("./content/parties.js"),
  stock: () => import("./content/stock.js"),
  fleet: () => import("./content/fleet.js"),
  hr: () => import("./content/hr.js"),
  reports: () => import("./content/reports.js"),
  accounting: () => import("./content/accounting.js"),
  setup: () => import("./content/setup.js"),
  admin: () => import("./content/admin.js"),
};

// [pattern, entry] pairs for longestMatch, without "/" (as a pattern "/" covers every path).
const RULES = HELP_PAGES.flatMap((page) => page.paths.filter((path) => path !== "/").map((path) => [path, page]));
const HOME_PAGE = HELP_PAGES.find((page) => page.paths.includes("/")) ?? null;

// The help entry of a page, or null: getHelpPage("/sales-invoices/x1/edit") → { id: "sales-invoices", group, paths }.
// "/" → the home entry (only "/" itself); a page without an entry → null.
export function getHelpPage(pathname) {
  if (toParts(pathname).length === 0) return HOME_PAGE;
  const match = longestMatch(RULES, pathname);
  return match.found ? match.value : null;
}

// The id only: getHelpId("/sales-returns/new") → "sales-returns" (null = no entry).
export function getHelpId(pathname) {
  return getHelpPage(pathname)?.id ?? null;
}

// → { entries: { [id]: entry }, glossary } of one group (the first call downloads its file).
export async function loadHelpGroup(group) {
  const module = await GROUP_LOADERS[group]();
  return { entries: module.default, glossary: module.GLOSSARY };
}
