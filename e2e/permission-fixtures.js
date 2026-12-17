// Fake sessions + the API mocks of the mocked Week 5 specs (permissions, permission-buttons, branch-scope,
// cost-hiding, settings-barcode, import-eta). No backend: every API call is mocked (mockOtherApi = 404 unless a test
// mocks it with mockGet). The fake records those mocks answer with: fake-records.js.
import { API_URL, FAKE_USER, SALES_PERMISSIONS, VIEWER_PERMISSIONS, setFakeSession } from "./helpers";
import { addDaysToDay, todayDay } from "../src/utils/dates.js";

export const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };

// role-accountant (../backend/doc/week11/week11flow.txt W11-0: 68 keys = the 38 of Week 6 (the 33 of Week 5 +
// reports.daily / sales / purchases / stock + dashboard.view) + every fleet key but vehicles.manage (Week 7: 48) +
// Week 8: the 4 cash-transfers keys, scrap-notes view / post / cancel, maintenance view / deliver / cancel,
// reports.service (59) + Week 10: the 4 purchase-costs keys (63) + Week 11: attendance.view and the 4 payroll keys
// (not attendance.manage), at the END of the stored list).
const ACCOUNTANT_PERMISSIONS = [
  "products.view",
  "customers.view",
  "customers.manage",
  "suppliers.view",
  "suppliers.manage",
  "employees.view",
  "stock.view",
  "purchase-quotations.view",
  "purchase-invoices.view",
  "purchase-returns.view",
  "sales-quotations.view",
  "sales-invoices.view",
  "sales-returns.view",
  "stock-transfers.view",
  "stock-counts.view",
  "accounts.view",
  "accounts.manage",
  "journal-entries.view",
  "journal-entries.create",
  "journal-entries.post",
  "journal-entries.cancel",
  "receipt-vouchers.view",
  "receipt-vouchers.create",
  "receipt-vouchers.post",
  "receipt-vouchers.cancel",
  "payment-vouchers.view",
  "payment-vouchers.create",
  "payment-vouchers.post",
  "payment-vouchers.cancel",
  "reports.accounts",
  "cost.view",
  "audit.view",
  "branches.all",
  "reports.daily",
  "reports.sales",
  "reports.purchases",
  "reports.stock",
  "dashboard.view",
  "vehicles.view",
  "vehicle-expenses.view",
  "vehicle-expenses.create",
  "vehicle-expenses.post",
  "vehicle-expenses.cancel",
  "vehicle-days.view",
  "vehicle-days.create",
  "vehicle-days.post",
  "vehicle-days.cancel",
  "reports.fleet",
  "cash-transfers.view",
  "cash-transfers.create",
  "cash-transfers.post",
  "cash-transfers.cancel",
  "scrap-notes.view",
  "scrap-notes.post",
  "scrap-notes.cancel",
  "maintenance.view",
  "maintenance.deliver",
  "maintenance.cancel",
  "reports.service",
  "purchase-costs.view",
  "purchase-costs.create",
  "purchase-costs.post",
  "purchase-costs.cancel",
  "attendance.view",
  "payroll.view",
  "payroll.create",
  "payroll.post",
  "payroll.cancel",
];

function fakeUser(id, roleId, roleName, permissions) {
  return { id, username: id, branchId: "b1", role: { id: roleId, name: roleName, isSuperAdmin: false }, permissions };
}
export const SALES_USER = fakeUser("e2e-sales", "role-sales", "بياع", SALES_PERMISSIONS);
export const VIEWER_USER = fakeUser("e2e-viewer", "role-viewer", "عرض فقط", VIEWER_PERMISSIONS);
export const ACCOUNTANT_USER = fakeUser("e2e-accountant", "role-accountant", "محاسب", ACCOUNTANT_PERMISSIONS);
// أمين مخزن of branch b1 (week8flow §3.4, 15 keys: the 8 of Week 5 + reports.stock + dashboard.view + Week 7
// vehicles.view / vehicle-days.view + Week 8 scrap-notes.view / create, maintenance.view). No cost.view, no branches.all.
export const STOREKEEPER_USER = fakeUser("e2e-storekeeper", "role-storekeeper", "أمين مخزن", [
  "dashboard.view",
  "maintenance.view",
  "products.view",
  "reports.stock",
  "scrap-notes.create",
  "scrap-notes.view",
  "stock-counts.create",
  "stock-counts.post",
  "stock-counts.view",
  "stock-transfers.create",
  "stock-transfers.post",
  "stock-transfers.view",
  "stock.view",
  "vehicle-days.view",
  "vehicles.view",
]);

// Every API call not mocked by the test answers 404 (registered FIRST: the routes added later win).
export async function mockOtherApi(page) {
  await page.route(
    (url) => url.origin === API_URL,
    (route) =>
      route.fulfill({
        status: 404,
        headers: CORS,
        json: { statusCode: 404, message: "Not Found", error: "Not Found", code: "NOT_FOUND", field: null },
      }),
  );
  // The company settings row always exists (GET /settings: any logged-in user). A NEW product reads it for its
  // starting tax rate (Week 9; documents no longer read it): "0" here, like a fresh database. A test may mock its own
  // answer after this.
  await mockGet(page, "/settings", DEFAULT_SETTINGS);
  // The home page "/" is the Dashboard for dashboard.view (Week 6): a minimal VALID answer (zeros, no profit / money /
  // lowStock) and, for backup.manage, a status without the red warning, + its الفرع list (GET /branch: none). A test
  // may mock its own answers after this.
  await mockGet(page, "/branch", []);
  await mockGet(page, "/dashboard", emptyDashboard());
  await mockGet(page, "/system/status", SYSTEM_STATUS_OK);
  // Week 7: forms that read the employees (voucher party «موظف», journal lines on 1107) or the vehicles (journal
  // expense lines, the van hint of sales invoices / returns) get empty lists. A test may mock its own answers after.
  await mockGet(page, "/employees", []);
  await mockGet(page, "/vehicles", []);
  // Week 10: a posted purchase invoice lists its purchase costs (GET /purchase-costs?purchaseInvoiceId=): none.
  await mockGet(page, "/purchase-costs", { items: [], meta: { page: 1, pageSize: 100, total: 0, totalPages: 0 } });
  // «تقرير مصاريف الشراء» (purchase-costs.txt, GET /purchase-costs/summary): nothing in the period.
  await mockGet(page, "/purchase-costs/summary", EMPTY_PURCHASE_COSTS_SUMMARY);
}

// GET /purchase-costs/summary with no POSTED purchase cost in the period (purchase-costs.txt: count 0, "0.00",
// empty lists; stockCost / cogsCost are absent without cost.view, the page checks the session, not the keys).
export const EMPTY_PURCHASE_COSTS_SUMMARY = {
  count: 0,
  totalAmount: "0.00",
  stockCost: "0.00",
  cogsCost: "0.00",
  byType: [],
  byInvoice: [],
};

// GET /dashboard with nothing sold (../backend/doc/week6/dashboard.txt): today's date, 30 chart points of "0.00".
export function emptyDashboard(date = todayDay()) {
  return {
    date,
    branch: null,
    today: { invoicesCount: 0, netSales: "0.00", totalWithTax: "0.00", returnsAmount: "0.00" },
    month: { from: `${date.slice(0, 8)}01`, to: date, netSales: "0.00" },
    topProducts: [],
    salesChart: Array.from({ length: 30 }, (_, index) => ({ date: addDaysToDay(date, index - 29), netSales: "0.00" })),
  };
}

// GET /system/status (../backend/doc/week6/system.txt section 4): a good backup, no second folder, no warning.
export const SYSTEM_STATUS_OK = {
  version: "0.0.1",
  database: "ok",
  lastBackupAt: "2026-12-07T23:44:02.517Z",
  lastBackupFile: "drba7r-2026-12-08-0144.dump",
  lastBackupSize: 161258,
  backupCopyOk: null,
  backupDir: "/backups",
  backupCopyDir: null,
  lastError: null,
  backupWarning: false,
};

const DEFAULT_SETTINGS = {
  id: "company",
  companyName: "",
  companyNameEn: null,
  logo: null,
  phone: null,
  email: null,
  address: null,
  taxNumber: null,
  commercialRecord: null,
  defaultTaxPercent: "0",
  invoiceFooter: null,
  etaActivityCode: null,
  // Week 11 (0.2): the payroll settings, as GET /settings sends them.
  payrollDayDivisor: 30,
  workHoursPerDay: "8",
  overtimeMultiplier: "1.5",
  updatedAt: "2026-12-01T10:00:00.000Z",
  updatedBy: null,
};

// A mocked page: every other API call 404 (mockOtherApi), the fake session, the test's own mocks, then the page.
// Usage: await openMocked(page, "/import", async () => { await mockGet(page, "/inventory", [WAREHOUSE]); }, ACCOUNTANT_USER);
export async function openMocked(page, path, mocks, user = FAKE_USER) {
  await mockOtherApi(page);
  await setFakeSession(page, user);
  await mocks();
  await page.goto(path);
}

export async function mockStatus(page, pathname, status, body) {
  await page.route(
    (url) => url.origin === API_URL && url.pathname === pathname,
    (route) => route.fulfill({ status, headers: CORS, json: body }),
  );
}

// GET <pathname> → { message, data }.
export async function mockGet(page, pathname, data) {
  await mockStatus(page, pathname, 200, { message: "ok", data });
}
