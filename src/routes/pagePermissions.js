// Which permission each page needs (Week 5). The ONE place used by the Sidebar (which links to show) and by
// PermissionRoute (open the page, or "ليس لديك صلاحية"). Keys: ../backend/doc/week5/permissions.txt (the GET
// a page loads first) and 00-overview.txt "The 62 permissions" + the 6 keys of ../backend/doc/week6/00-overview.txt
// (68 in all).
//
// A new page = a new route in AppRoutes.jsx + its rule here. A page missing from the table is REFUSED.
//
// How a path finds its rule: ":id" matches any one part of the path, and a rule also covers its sub-pages
// ("/products" covers "/products/123"). When several rules match, the LONGEST one wins:
// "/sales-invoices/x1/edit" → "/sales-invoices/:id/edit" (create), "/sales-invoices/x1" → "/sales-invoices" (view).
import { hasPermission } from "../utils/permissions";

// Document pages: list + "/:id" = "<module>.view"; "/new" + "/:id/edit" = "<module>.create".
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
  ["/users", "users.manage"],
  ["/roles", "roles.manage"],
  // الإدارة
  ["/audit-logs", "audit.view"],
  ["/settings", "settings.manage"],
  ["/import", "import.run"],
  ["/backups", "backup.manage"],
];

// The path parts, without a query string or a hash ("/journal-entries?sourceType=SI" → ["journal-entries"]).
function toParts(path) {
  return path.split(/[?#]/)[0].split("/").filter(Boolean);
}

// Does the rule's path cover these path parts (the page itself or one of its sub-pages)?
function ruleMatches(ruleParts, pathParts) {
  if (ruleParts.length > pathParts.length) return false;
  return ruleParts.every((part, index) => part === ":id" || part === pathParts[index]);
}

// getPagePermission("/sales-invoices/new") → "sales-invoices.create" (a "?…" / "#…" part is ignored).
// null = the home page "/" (always allowed); undefined = a page missing from the table (refused).
function getPagePermission(pathname) {
  const pathParts = toParts(pathname);
  if (pathParts.length === 0) return null;

  let best;
  for (const [rulePath, key] of PAGE_RULES) {
    const ruleParts = toParts(rulePath);
    if (ruleMatches(ruleParts, pathParts) && (!best || ruleParts.length > best.length)) {
      best = { length: ruleParts.length, key };
    }
  }
  return best?.key;
}

// canOpenPage(user, "/branches") → true / false. The home page "/" is always allowed. Also used for every link:
// a Button `to` (components/ui/Button.jsx) and PageLink render nothing / plain text when it is false.
export function canOpenPage(user, pathname) {
  const key = getPagePermission(pathname);
  if (key === null) return true;
  if (key === undefined) return false;
  return hasPermission(user, key);
}

// canOpenAnyPage(user, ["/customers/x/statement", "/audit-logs"]) → true when at least one of them may be opened
// (e.g. will a row keep any link button? None → no actions column).
export function canOpenAnyPage(user, paths) {
  return paths.some((path) => canOpenPage(user, path));
}
