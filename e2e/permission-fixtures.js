// Fake sessions + the API mocks of the mocked Week 5 specs (permissions, permission-buttons, branch-scope,
// cost-hiding, settings-barcode, import-eta). No backend: every API call is mocked (mockOtherApi = 404 unless a test
// mocks it with mockGet). The fake records those mocks answer with: fake-records.js.
import { API_URL, FAKE_USER, SALES_PERMISSIONS, VIEWER_PERMISSIONS, setFakeSession } from "./helpers";

export const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };

// role-accountant (../backend/doc/week6/00-overview.txt "The default roles after Week 6 Task 1": 38 keys = the 33 of
// Week 5 + reports.daily / sales / purchases / stock + dashboard.view).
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
];

function fakeUser(id, roleId, roleName, permissions) {
  return { id, username: id, branchId: "b1", role: { id: roleId, name: roleName, isSuperAdmin: false }, permissions };
}
export const SALES_USER = fakeUser("e2e-sales", "role-sales", "بياع", SALES_PERMISSIONS);
export const VIEWER_USER = fakeUser("e2e-viewer", "role-viewer", "عرض فقط", VIEWER_PERMISSIONS);
export const ACCOUNTANT_USER = fakeUser("e2e-accountant", "role-accountant", "محاسب", ACCOUNTANT_PERMISSIONS);
// أمين مخزن of branch b1 (../backend/doc/week6/00-overview.txt "The default roles after Week 6 Task 1", 10 keys: the 8
// of Week 5 + reports.stock + dashboard.view). No cost.view, no branches.all.
export const STOREKEEPER_USER = fakeUser("e2e-storekeeper", "role-storekeeper", "أمين مخزن", [
  "dashboard.view",
  "products.view",
  "reports.stock",
  "stock-counts.create",
  "stock-counts.post",
  "stock-counts.view",
  "stock-transfers.create",
  "stock-transfers.post",
  "stock-transfers.view",
  "stock.view",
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
  // The company settings row always exists (GET /settings: any logged-in user). New invoice / quotation forms read
  // it for the default tax (Week 5): "0" here, like a fresh database. A test may mock its own answer after this.
  await mockGet(page, "/settings", DEFAULT_SETTINGS);
}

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
