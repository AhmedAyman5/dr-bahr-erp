// Which permission each page needs (Week 5). The ONE place used by the Sidebar (which links to show) and by
// PermissionRoute (open the page, or "ليس لديك صلاحية"). Keys: ../backend/doc/week5/permissions.txt (the GET
// a page loads first): 102 keys since Week 11 (../backend/doc/week11/week11flow.txt §3.4; never counted here).
//
// A new page = a new route in AppRoutes.jsx + its rule here. A page missing from the table is REFUSED.
//
// How a path finds its rule (utils/pathMatch.js): ":id" matches any one part of the path, and a rule also covers its
// sub-pages ("/products" covers "/products/123"). When several rules match, the LONGEST one wins:
// "/sales-invoices/x1/edit" → "/sales-invoices/:id/edit" (create), "/sales-invoices/x1" → "/sales-invoices" (view).
// A rule with the key null is open to every logged-in user (like the home page "/"). A rule with an ARRAY of keys
// opens the page with ANY ONE of them (Week 7: the employee statement = reports.accounts OR reports.fleet).
import { longestMatch, toParts } from "../utils/pathMatch";
import { hasAnyPermission } from "../utils/permissions";

// Document pages: list + "/:id" = "<module>.view"; "/new" + "/:id/edit" = "<module>.create".
// (Week 8: the CT / SW source links of entries and movements, components/ui/SourceDocumentLink, follow these rules.)
const DOCUMENT_MODULES = [
  "purchase-quotations",
  "purchase-invoices",
  "purchase-returns",
  "sales-quotations",
  "sales-invoices",
  "sales-returns",
  "stock-transfers",
  "journal-entries",
  "receipt-vouchers",
  "payment-vouchers",
  // Week 8: cash transfers (تحويل النقدية) and scrap notes (أذون الهالك).
  "cash-transfers",
  "scrap-notes",
  // Week 10: purchase costs (مصاريف الشراء, LC); post / cancel are buttons on the details page.
  "purchase-costs",
];

const DOCUMENT_RULES = DOCUMENT_MODULES.flatMap((module) => [
  [`/${module}`, `${module}.view`],
  [`/${module}/new`, `${module}.create`],
  [`/${module}/:id/edit`, `${module}.create`],
]);

// [path, permission key]
const PAGE_RULES = [
  // البيانات الأساسية
  ["/branches", "branches.manage"],
  ["/inventories", "warehouses.manage"],
  ["/categories", "products.manage"],
  ["/units", "products.manage"],
  ["/currencies", "currencies.manage"],
  // الأصناف والمخزون
  ["/products", "products.view"],
  ["/stock", "stock.view"],
  ["/stock-movements", "stock.view"],
  ["/item-card", "stock.view"],
  // Stock counts: the list + the count sheet (no form pages).
  ["/stock-counts", "stock-counts.view"],
  // Documents (purchases, sales, transfers, journal entries, vouchers).
  ...DOCUMENT_RULES,
  // الحسابات
  ["/accounts", "accounts.view"],
  ["/accounts/:id/ledger", "reports.accounts"],
  ["/trial-balance", "reports.accounts"],
  ["/integrity-check", "reports.accounts"],
  // التقارير (Week 6)
  ["/reports/daily", "reports.daily"],
  ["/reports/sales", "reports.sales"],
  ["/reports/purchases", "reports.purchases"],
  ["/reports/stock", "reports.stock"],
  // Week 8: the scrap rate + maintenance reports (one page, two tabs).
  ["/reports/service", "reports.service"],
  // Week 10: the purchase costs report (the document list's key: purchase-costs.view).
  ["/reports/purchase-costs", "purchase-costs.view"],
  // The accounting reports (Sidebar group "الحسابات")
  ["/reports/income-statement", "reports.accounts"],
  ["/reports/balance-sheet", "reports.accounts"],
  ["/reports/vat", "reports.accounts"],
  ["/reports/aging", "reports.accounts"],
  // العملاء والموردين (+ their statements)
  ["/customers", "customers.view"],
  ["/customers/:id/statement", "reports.accounts"],
  ["/suppliers", "suppliers.view"],
  ["/suppliers/:id/statement", "reports.accounts"],
  // الموظفين والمستخدمين
  ["/employees", "employees.view"],
  // كشف حساب الموظف (Week 7, fleet-reports.txt 4): the server takes either key.
  ["/employees/:id/statement", ["reports.accounts", "reports.fleet"]],
  ["/users", "users.manage"],
  ["/roles", "roles.manage"],
  // الأسطول (Week 7): the vehicles = a list + a details page (add / edit in a modal: no form pages); the expenses =
  // a document (list + "/:id" view, "/new" + "/:id/edit" create).
  ["/vehicles", "vehicles.view"],
  ["/vehicle-expenses", "vehicle-expenses.view"],
  ["/vehicle-expenses/new", "vehicle-expenses.create"],
  ["/vehicle-expenses/:id/edit", "vehicle-expenses.create"],
  // The vehicle days: list + the day's page ("/:id"); opened from a modal (no form pages).
  ["/vehicle-days", "vehicle-days.view"],
  // Week 8 (prompt 82): أوامر الصيانة = a document whose keys are "maintenance.*" (not "maintenance-orders.*"):
  // list + "/:id" view, "/new" + "/:id/edit" create (deliver / cancel: buttons on the details page). The MO source
  // links of entries and movements follow these rules.
  ["/maintenance-orders", "maintenance.view"],
  ["/maintenance-orders/new", "maintenance.create"],
  ["/maintenance-orders/:id/edit", "maintenance.create"],
  ["/reports/fleet", "reports.fleet"],
  // الموارد البشرية (Week 11, hr.txt): attendance + bonuses / penalties read with attendance.view (recording them =
  // attendance.manage, buttons); the advances (EA) are a document whose keys are "payroll.*": list + "/:id" view,
  // "/new" + "/:id/edit" create (post / cancel: buttons on the details page). The EA source links follow these rules.
  ["/attendance", "attendance.view"],
  ["/employee-adjustments", "attendance.view"],
  ["/employee-advances", "payroll.view"],
  ["/employee-advances/new", "payroll.create"],
  ["/employee-advances/:id/edit", "payroll.create"],
  // مسير الرواتب (prompt 111, payroll.txt): the list + "/:id" with payroll.view; «مسير جديد» / تعديل are modals and
  // the actions buttons (payroll.create / .post / .cancel). The PY source links follow this rule.
  ["/payrolls", "payroll.view"],
  // الإدارة
  ["/audit-logs", "audit.view"],
  ["/settings", "settings.manage"],
  ["/import", "import.run"],
  ["/backups", "backup.manage"],
  // دليل الاستخدام: every logged-in user (null = no permission needed).
  ["/help", null],
];

// Every page pattern of the table (e2e/help-content.spec.js checks that each page has a help entry).
export const PAGE_PATTERNS = PAGE_RULES.map(([path]) => path);

// getPagePermission("/sales-invoices/new") → "sales-invoices.create" (a "?…" / "#…" part is ignored).
// null = open to every logged-in user (the home page "/", "/help"); undefined = a page missing from the table
// (refused); an array = any one of these keys.
function getPagePermission(pathname) {
  if (toParts(pathname).length === 0) return null;
  const match = longestMatch(PAGE_RULES, pathname);
  return match.found ? match.value : undefined;
}

// canOpenPage(user, "/branches") → true / false. The home page "/" is always allowed. Also used for every link:
// a Button `to` (components/ui/Button.jsx) and PageLink render nothing / plain text when it is false.
export function canOpenPage(user, pathname) {
  const key = getPagePermission(pathname);
  if (key === null) return true;
  if (key === undefined) return false;
  return hasAnyPermission(user, Array.isArray(key) ? key : [key]);
}

// canOpenAnyPage(user, ["/customers/x/statement", "/audit-logs"]) → true when at least one of them may be opened
// (e.g. will a row keep any link button? None → no actions column).
export function canOpenAnyPage(user, paths) {
  return paths.some((path) => canOpenPage(user, path));
}
