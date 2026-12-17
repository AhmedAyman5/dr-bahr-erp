// Helpers of the Week 5 REAL-API session specs (roles-real, session-real, audit-real) + the Sidebar's links and groups.
//
// Test users: created by API with the run's tag in the username (a deleted user's username is never free again),
// deleted by id at the end of every test (the leftover check snapshots /users).
import { expect, API_URL } from "./helpers";

// Every Sidebar link, in the Sidebar's order (src/components/layout/sidebarGroups.js NAV_GROUPS): label + path + the
// group's id. A spec keeps the ones canOpenPage (src/routes/pagePermissions.js) allows for a user → the exact links
// expected (with every group open: openAllSidebarGroups).
export const NAV_LINKS = [
  { group: "home", label: "الرئيسية", path: "/" },
  { group: "sales", label: "فواتير البيع", path: "/sales-invoices" },
  { group: "sales", label: "عروض أسعار البيع", path: "/sales-quotations" },
  { group: "sales", label: "مرتجعات البيع", path: "/sales-returns" },
  { group: "sales", label: "أوامر الصيانة", path: "/maintenance-orders" },
  { group: "purchases", label: "فواتير الشراء", path: "/purchase-invoices" },
  { group: "purchases", label: "عروض أسعار الشراء", path: "/purchase-quotations" },
  { group: "purchases", label: "مرتجعات الشراء", path: "/purchase-returns" },
  { group: "purchases", label: "مصاريف الشراء", path: "/purchase-costs" },
  { group: "cash", label: "سندات القبض", path: "/receipt-vouchers" },
  { group: "cash", label: "سندات الصرف", path: "/payment-vouchers" },
  { group: "cash", label: "تحويل النقدية", path: "/cash-transfers" },
  { group: "parties", label: "العملاء", path: "/customers" },
  { group: "parties", label: "الموردين", path: "/suppliers" },
  { group: "stock", label: "أرصدة المخزون", path: "/stock" },
  { group: "stock", label: "كارت الصنف", path: "/item-card" },
  { group: "stock", label: "الأصناف", path: "/products" },
  { group: "stock", label: "التحويلات المخزنية", path: "/stock-transfers" },
  { group: "stock", label: "الجرد", path: "/stock-counts" },
  { group: "stock", label: "أذون الهالك", path: "/scrap-notes" },
  { group: "stock", label: "حركات المخزون", path: "/stock-movements" },
  { group: "fleet", label: "العربيات", path: "/vehicles" },
  { group: "fleet", label: "يوميات العربيات", path: "/vehicle-days" },
  { group: "fleet", label: "مصروفات العربيات", path: "/vehicle-expenses" },
  { group: "fleet", label: "تقارير الأسطول", path: "/reports/fleet" },
  { group: "hr", label: "الحضور والانصراف", path: "/attendance" },
  { group: "hr", label: "المكافآت والجزاءات", path: "/employee-adjustments" },
  { group: "hr", label: "سلف الموظفين", path: "/employee-advances" },
  { group: "hr", label: "مسير الرواتب", path: "/payrolls" },
  { group: "reports", label: "التقرير اليومي", path: "/reports/daily" },
  { group: "reports", label: "تقرير المبيعات", path: "/reports/sales" },
  { group: "reports", label: "تقرير المشتريات", path: "/reports/purchases" },
  { group: "reports", label: "تقارير المخزن", path: "/reports/stock" },
  { group: "reports", label: "تقارير الهالك والصيانة", path: "/reports/service" },
  { group: "reports", label: "تقرير مصاريف الشراء", path: "/reports/purchase-costs" },
  { group: "reports", label: "أعمار الديون", path: "/reports/aging" },
  { group: "accounting", label: "القيود اليومية", path: "/journal-entries" },
  { group: "accounting", label: "دليل الحسابات", path: "/accounts" },
  { group: "accounting", label: "ميزان المراجعة", path: "/trial-balance" },
  { group: "accounting", label: "قائمة الدخل", path: "/reports/income-statement" },
  { group: "accounting", label: "الميزانية", path: "/reports/balance-sheet" },
  { group: "accounting", label: "تقرير الضريبة", path: "/reports/vat" },
  { group: "accounting", label: "فحص السلامة", path: "/integrity-check" },
  { group: "setup", label: "الفروع", path: "/branches" },
  { group: "setup", label: "المخازن", path: "/inventories" },
  { group: "setup", label: "التصنيفات", path: "/categories" },
  { group: "setup", label: "الوحدات", path: "/units" },
  { group: "setup", label: "العملات", path: "/currencies" },
  { group: "setup", label: "الموظفين", path: "/employees" },
  { group: "admin", label: "المستخدمين", path: "/users" },
  { group: "admin", label: "الأدوار والصلاحيات", path: "/roles" },
  { group: "admin", label: "إعدادات الشركة", path: "/settings" },
  { group: "admin", label: "الاستيراد من Excel", path: "/import" },
  { group: "admin", label: "النسخ الاحتياطي", path: "/backups" },
  { group: "admin", label: "سجل العمليات", path: "/audit-logs" },
  // The fixed link at the Sidebar's BOTTOM (prompt 57): outside the groups, every user, never collapsed or searched.
  { group: "help", label: "دليل الاستخدام", path: "/help" },
];

// The Sidebar's bottom link (the last NAV_LINKS item): shown for every user, also while "ابحث عن صفحة" has text.
export const HELP_LINK_LABEL = "دليل الاستخدام";

// The Sidebar's group titles by id (the untitled "home" group has none).
export const SIDEBAR_GROUP_TITLES = {
  sales: "المبيعات",
  purchases: "المشتريات",
  cash: "الخزنة",
  parties: "العملاء والموردين",
  stock: "المخزون",
  fleet: "الأسطول",
  hr: "الموارد البشرية",
  reports: "التقارير",
  accounting: "الحسابات",
  setup: "البيانات الأساسية",
  admin: "الإدارة",
};

// Every collapsible Sidebar group OPEN for whoever logs in, so a spec sees (and clicks) every allowed link as before
// the groups could be closed. Call it BEFORE the page loads (it is an init script, kept for the whole test): it
// saves "sidebar-open-groups:<user id>" = every group id (src/services/sidebarState.js) for the stored user on each
// page load AND right when a user is stored (the login page / GET /auth/me, no reload), unless that user already
// has a saved state (a test that closes a group keeps it closed). Works for fake sessions and real logins.
export async function openAllSidebarGroups(page) {
  await page.addInitScript(
    ({ ids, userKey }) => {
      const setItem = Storage.prototype.setItem;
      const openAllFor = (userJson) => {
        try {
          const id = JSON.parse(userJson)?.id;
          const key = `sidebar-open-groups:${id}`;
          if (id && localStorage.getItem(key) === null) setItem.call(localStorage, key, JSON.stringify(ids));
        } catch {
          // Not a user: nothing to open.
        }
      };
      Storage.prototype.setItem = function (key, value) {
        setItem.call(this, key, value);
        if (this === localStorage && key === userKey) openAllFor(value);
      };
      const stored = localStorage.getItem(userKey);
      if (stored) openAllFor(stored);
    },
    { ids: Object.keys(SIDEBAR_GROUP_TITLES), userKey: "drbahr_user" },
  );
}

export const NO_PAGE_PERMISSION = "ليس لديك صلاحية لعرض هذه الصفحة";
export const SESSION_EXPIRED = "انتهت الجلسة، من فضلك سجّل الدخول مرة أخرى";
export const WRONG_LOGIN = "اسم المستخدم أو كلمة المرور غير صحيحة";

// Fills the LOGIN PAGE and clicks دخول (the page must not be logged in). Does not wait for the result.
export async function submitLogin(page, username, password) {
  await page.goto("/login");
  await page.getByLabel("اسم المستخدم").fill(username);
  await page.getByLabel("كلمة المرور").fill(password);
  await page.getByRole("button", { name: "دخول", exact: true }).click();
}

// A successful login through the login page: ends on the home page with this username in the Header.
export async function loginThroughPage(page, username, password) {
  await submitLogin(page, username, password);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "الرئيسية" })).toBeVisible();
  await expect(page.getByRole("banner")).toContainText(username);
}

// POST /users (admin token) → the created user. body = { username (with the tag), password, roleId, branchId? }.
export async function createUserByApi(request, token, body) {
  const response = await request.post(`${API_URL}/users`, { headers: { Authorization: `Bearer ${token}` }, data: body });
  const details = response.ok() ? "" : ` (${response.status()} ${await response.text()})`;
  expect(response.ok(), `creating the test user ${body.username} failed${details}`).toBeTruthy();
  return (await response.json()).data;
}

// DELETE /users/:id (admin token). 404 = already deleted (e.g. by the test itself) → fine.
export async function deleteUserByApi(request, token, id) {
  const response = await request.delete(`${API_URL}/users/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  expect([200, 404], `cleanup: DELETE /users/${id} answered ${response.status()}`).toContain(response.status());
}
