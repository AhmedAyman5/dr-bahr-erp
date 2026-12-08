// Helpers of the Week 5 REAL-API session specs (roles-real, session-real, audit-real) + the Sidebar's links.
//
// Test users: created by API with the run's tag in the username (a deleted user's username is never free again),
// deleted by id at the end of every test (the leftover check snapshots /users).
import { expect, API_URL } from "./helpers";

// Every Sidebar link, in the Sidebar's order (src/components/layout/Sidebar.jsx NAV_GROUPS): label + path. A spec
// keeps the ones canOpenPage (src/routes/pagePermissions.js) allows for a user → the exact links expected.
export const NAV_LINKS = [
  { label: "الرئيسية", path: "/" },
  { label: "الفروع", path: "/branches" },
  { label: "المخازن", path: "/inventories" },
  { label: "التصنيفات", path: "/categories" },
  { label: "الوحدات", path: "/units" },
  { label: "العملات", path: "/currencies" },
  { label: "الأصناف", path: "/products" },
  { label: "أرصدة المخزون", path: "/stock" },
  { label: "حركات المخزون", path: "/stock-movements" },
  { label: "كارت الصنف", path: "/item-card" },
  { label: "التحويلات المخزنية", path: "/stock-transfers" },
  { label: "الجرد", path: "/stock-counts" },
  { label: "عروض أسعار الشراء", path: "/purchase-quotations" },
  { label: "فواتير الشراء", path: "/purchase-invoices" },
  { label: "مرتجعات الشراء", path: "/purchase-returns" },
  { label: "عروض أسعار البيع", path: "/sales-quotations" },
  { label: "فواتير البيع", path: "/sales-invoices" },
  { label: "مرتجعات البيع", path: "/sales-returns" },
  { label: "دليل الحسابات", path: "/accounts" },
  { label: "القيود اليومية", path: "/journal-entries" },
  { label: "سندات القبض", path: "/receipt-vouchers" },
  { label: "سندات الصرف", path: "/payment-vouchers" },
  { label: "ميزان المراجعة", path: "/trial-balance" },
  { label: "قائمة الدخل", path: "/reports/income-statement" },
  { label: "الميزانية", path: "/reports/balance-sheet" },
  { label: "تقرير الضريبة", path: "/reports/vat" },
  { label: "أعمار الديون", path: "/reports/aging" },
  { label: "فحص السلامة", path: "/integrity-check" },
  { label: "التقرير اليومي", path: "/reports/daily" },
  { label: "تقرير المبيعات", path: "/reports/sales" },
  { label: "تقرير المشتريات", path: "/reports/purchases" },
  { label: "تقارير المخزن", path: "/reports/stock" },
  { label: "العملاء", path: "/customers" },
  { label: "الموردين", path: "/suppliers" },
  { label: "الموظفين", path: "/employees" },
  { label: "المستخدمين", path: "/users" },
  { label: "الأدوار والصلاحيات", path: "/roles" },
  { label: "سجل العمليات", path: "/audit-logs" },
  { label: "إعدادات الشركة", path: "/settings" },
  { label: "الاستيراد من Excel", path: "/import" },
  { label: "النسخ الاحتياطي", path: "/backups" },
];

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
