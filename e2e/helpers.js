// Shared helpers for the browser tests.
//
// Usage in a spec file:
//   import { test, expect, setFakeSession, getStoredToken } from "./helpers";
//
// Every test that imports `test` from here FAILS if the app logs a console error or
// throws a page error. Only errors coming from browser extensions are ignored.
// If a test expects a specific error (e.g. the browser's "401" network log on a wrong
// login), it must list it explicitly:
//   test.use({ allowedConsoleErrors: [/status of 401/] });
import { test as base, expect } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Same key names as src/services/session.js (not imported on purpose: tests stay separate).
const TOKEN_KEY = "drbahr_token";
const USER_KEY = "drbahr_user";

// Every permission key since Week 11 (102, sorted A-Z like the server: ../backend/doc/week5/permissions.txt; Week 7 =
// the 11 fleet keys, Week 8 = the 13 cash-transfers / maintenance / scrap-notes / reports.service keys,
// ../backend/doc/week8/week8flow.txt §3.4; Week 10 = the 4 purchase-costs keys, FRONTEND_WEEK10_READ_FIRST 0.1;
// Week 11 = the 6 HR keys attendance.* / payroll.*, FRONTEND_WEEK11_READ_FIRST 0.1).
// Never counted in src/: GET /permissions is the source there.
export const ALL_PERMISSIONS = [
  "accounts.manage", "accounts.view", "attendance.manage", "attendance.view", "audit.view", "backup.manage", "branches.all", "branches.manage",
  "cash-transfers.cancel", "cash-transfers.create", "cash-transfers.post", "cash-transfers.view",
  "cost.view", "currencies.manage", "customers.manage", "customers.view", "dashboard.view",
  "employees.manage", "employees.view", "import.run", "journal-entries.cancel",
  "journal-entries.create", "journal-entries.post", "journal-entries.view", "maintenance.cancel", "maintenance.create",
  "maintenance.deliver", "maintenance.view", "payment-vouchers.cancel",
  "payment-vouchers.create", "payment-vouchers.post", "payment-vouchers.view",
  "payroll.cancel", "payroll.create", "payroll.post", "payroll.view", "products.manage",
  "products.view", "purchase-costs.cancel", "purchase-costs.create", "purchase-costs.post", "purchase-costs.view",
  "purchase-invoices.cancel", "purchase-invoices.create", "purchase-invoices.post",
  "purchase-invoices.view", "purchase-quotations.create", "purchase-quotations.view",
  "purchase-returns.cancel", "purchase-returns.create", "purchase-returns.post",
  "purchase-returns.view", "receipt-vouchers.cancel", "receipt-vouchers.create",
  "receipt-vouchers.post", "receipt-vouchers.view", "reports.accounts", "reports.daily",
  "reports.fleet", "reports.purchases", "reports.sales", "reports.service", "reports.stock", "roles.manage",
  "sales-invoices.cancel", "sales-invoices.create", "sales-invoices.post", "sales-invoices.view",
  "sales-quotations.create", "sales-quotations.view", "sales-returns.cancel", "sales-returns.create",
  "sales-returns.post", "sales-returns.view", "scrap-notes.cancel", "scrap-notes.create",
  "scrap-notes.post", "scrap-notes.view", "settings.manage", "stock-counts.create",
  "stock-counts.post", "stock-counts.view", "stock-transfers.cancel", "stock-transfers.create",
  "stock-transfers.post", "stock-transfers.view", "stock.adjust", "stock.view", "suppliers.manage",
  "suppliers.view", "users.manage", "vehicle-days.cancel", "vehicle-days.create", "vehicle-days.post",
  "vehicle-days.view", "vehicle-expenses.cancel", "vehicle-expenses.create", "vehicle-expenses.post",
  "vehicle-expenses.view", "vehicles.manage", "vehicles.view", "warehouses.manage",
];

// The session user of Week 5 (login answer / GET /auth/me). The system administrator passes every check by
// role.isSuperAdmin; its list = every key, like the real login answer (FRONTEND_WEEK7_READ_FIRST 0.1).
export const FAKE_USER = {
  id: "e2e-user",
  username: "e2e-admin",
  branchId: null,
  role: { id: "role-superadmin", name: "مدير النظام", isSuperAdmin: true },
  permissions: ALL_PERMISSIONS,
};
const FAKE_TOKEN = "e2e-fake-token";

// The permissions of two default roles after Week 8 (../backend/doc/week8/week8flow.txt §3.4: بياع 14 = the 11 of
// Week 7 + maintenance.view / create / deliver; عرض فقط 11 = the 8 of Week 7 + cash-transfers.view, scrap-notes.view,
// maintenance.view), sorted A-Z.
export const SALES_PERMISSIONS = [
  "customers.manage",
  "customers.view",
  "dashboard.view",
  "maintenance.create",
  "maintenance.deliver",
  "maintenance.view",
  "products.view",
  "sales-invoices.create",
  "sales-invoices.post",
  "sales-invoices.view",
  "sales-quotations.create",
  "sales-quotations.view",
  "stock.view",
  "vehicles.view",
];
export const VIEWER_PERMISSIONS = [
  "cash-transfers.view",
  "customers.view",
  "dashboard.view",
  "maintenance.view",
  "products.view",
  "purchase-invoices.view",
  "sales-invoices.view",
  "scrap-notes.view",
  "stock.view",
  "suppliers.view",
  "vehicles.view",
];

function isFromExtension(text = "") {
  return /(chrome|moz|safari-web)-extension:\/\//.test(text);
}

// Console errors a test allowed ONCE while it ran (allowConsoleErrorOnce), per page.
const allowedOnceByPage = new WeakMap();

// The console / page errors that make a test fail: every error not matched by `allowedPatterns`
// (test.use({ allowedConsoleErrors })), minus ONE error per pattern in `allowedOncePatterns`
// (each pattern removes exactly one matching error, never more).
export function filterConsoleErrors(errors, allowedPatterns = [], allowedOncePatterns = []) {
  const left = errors.filter((error) => !allowedPatterns.some((pattern) => pattern.test(error)));
  for (const pattern of allowedOncePatterns) {
    const index = left.findIndex((error) => pattern.test(error));
    if (index !== -1) left.splice(index, 1);
  }
  return left;
}

// While a test runs: allow ONE console error matching `pattern` (e.g. the browser's log of one expected 409).
export function allowConsoleErrorOnce(page, pattern) {
  allowedOnceByPage.get(page)?.push(pattern);
}

export const test = base.extend({
  // Regexes of console errors this test expects. Default: none allowed.
  allowedConsoleErrors: [[], { option: true }],

  // The `request` fixture (direct API calls from tests) with "Connection: close": every call
  // gets a fresh connection. With the default keep-alive, a call made after the test spent
  // ~5 s in the browser could reuse a socket the backend (Node's 5 s keepAliveTimeout) was
  // closing at that moment → random "read ECONNRESET" under load.
  // (Playwright's fixture callback is named `provide` here, not `use`: the React hooks lint rule
  // would read `use(...)` as a hook call.)
  request: async ({ playwright }, provide) => {
    const context = await playwright.request.newContext({ extraHTTPHeaders: { Connection: "close" } });
    await provide(context);
    await context.dispose();
  },

  // Runs automatically for every test.
  consoleErrors: [
    async ({ page, allowedConsoleErrors }, use) => {
      const errors = [];
      const warnings = [];
      const allowedOnce = [];
      allowedOnceByPage.set(page, allowedOnce);

      page.on("console", (message) => {
        if (isFromExtension(message.location().url)) return;
        if (message.type() === "error") errors.push(`console error: ${message.text()}`);
        if (message.type() === "warning") warnings.push(message.text());
      });

      page.on("pageerror", (error) => {
        if (isFromExtension(error.stack)) return;
        errors.push(`page error: ${error.message}`);
      });

      await use(errors);

      for (const warning of warnings) {
        console.log(`[console warning] ${warning}`);
      }

      const unexpected = filterConsoleErrors(errors, allowedConsoleErrors, allowedOnce);
      expect(unexpected, "The app logged console / page errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

// Stores a session (token + user) in localStorage, like a real login does.
// After calling it, navigate to the page you want to test.
export async function setSession(page, token, user) {
  await page.goto("/login");
  await page.evaluate(
    ([tokenKey, userKey, tokenValue, userJson]) => {
      localStorage.setItem(tokenKey, tokenValue);
      localStorage.setItem(userKey, userJson);
    },
    [TOKEN_KEY, USER_KEY, token, JSON.stringify(user)],
  );
}

// Creates a logged-in session with a fake token (no backend needed). The app calls GET /auth/me on every full page
// load, so it is mocked too and answers `user`. A test that wants another answer registers its own route AFTER this
// call (the newest route wins).
export async function setFakeSession(page, user = FAKE_USER) {
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/auth/me",
    (route) =>
      route.fulfill({
        json: { message: "User returned successfully", data: user },
        headers: { "Access-Control-Allow-Origin": "*" },
      }),
  );
  // The Sidebar reads GET /settings on every page load (the brand, Prompt 90): with the fake token the real API
  // would answer 401 and log out. An empty company row (a test's own /settings mock, registered later, wins).
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/settings",
    (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ json: { message: "ok", data: FAKE_SETTINGS }, headers: { "Access-Control-Allow-Origin": "*" } })
        : route.fallback(),
  );
  await setSession(page, FAKE_TOKEN, user);
}

// The company settings of a fake session (a fresh database: no name, no logo, default tax "0").
export const FAKE_SETTINGS = {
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

// ---- Real backend (local Docker) ----

export const API_URL = "http://localhost:3000";

// Any HTTP answer (even 401) means the API is up.
export async function isApiUp(request) {
  try {
    await request.get(API_URL, { timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

export const API_DOWN_MESSAGE = `Backend not reachable on ${API_URL} — start it with "docker compose up -d" in ../backend`;

// Logs in through the real API → { access_token, user }.
export async function apiLogin(request, username = "admin", password = "admin123") {
  const response = await request.post(`${API_URL}/auth/login`, { data: { username, password } });
  expect(response.ok(), "API login as admin failed").toBeTruthy();
  return (await response.json()).data;
}

// Creates a record through the API (e.g. path "/categories") and returns its data.
export async function createByApi(request, token, path, body) {
  const response = await request.post(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    data: body,
  });
  // The status + body are in the message, so a failed setup shows WHY (e.g. 409 on a code).
  const details = response.ok() ? "" : ` (${response.status()} ${await response.text()})`;
  expect(response.ok(), `creating test data with POST ${path} failed${details}`).toBeTruthy();
  return (await response.json()).data;
}

// Creates a product that uses this category + unit. Name must contain the test tag for cleanup.
export async function createProductByApi(request, token, { name, categoryId, primaryItemUnitId }) {
  return createByApi(request, token, "/products", {
    name,
    categoryId,
    primaryItemUnitId,
    retailPrice: 10,
    wholesalePrice: 8,
    bulkWholesalePrice: 7,
  });
}

// The ONE permanent test customer of the sales documents that can't be deleted (POSTED / CANCELLED sales invoices,
// later sales returns). The backend never deletes a customer that has sales invoices (any status: a cancelled invoice
// is still an audit document), so a tagged customer per run would pile up. This one is reused by every run and every
// sales spec, and is NEVER deleted by any cleanup (allowed once by the leftover check, global-setup.js).
export const E2E_CUSTOMER_NAME = "عميل الاختبارات الآلية";

// The permanent test customer: found by its exact name, created the first time (same fields as the other tests).
export async function getE2eCustomer(request, token) {
  const response = await request.get(`${API_URL}/customer`, { headers: { Authorization: `Bearer ${token}` } });
  const customers = (await response.json()).data ?? [];
  const found = customers.find((customer) => customer.name === E2E_CUSTOMER_NAME);
  return found ?? createByApi(request, token, "/customer", { name: E2E_CUSTOMER_NAME });
}

// The ONE permanent test supplier of the purchase documents that can't be deleted (POSTED / CANCELLED purchase invoices
// and purchase returns). Since Week 4 the backend never deletes a supplier that any not-deleted purchase invoice /
// purchase return / voucher uses (any status), so a tagged supplier per run would pile up. Mirror of the customer:
// reused by every run and every purchase spec, NEVER deleted by any cleanup (allowed once by the leftover check).
// Lists filtered by this supplier also show older test documents: always narrow them with the test's own tag.
export const E2E_SUPPLIER_NAME = "مورد الاختبارات الآلية";

// The permanent test supplier: found by its exact name, created the first time (only { name }).
export async function getE2eSupplier(request, token) {
  const response = await request.get(`${API_URL}/supplier`, { headers: { Authorization: `Bearer ${token}` } });
  const suppliers = (await response.json()).data ?? [];
  const found = suppliers.find((supplier) => supplier.name === E2E_SUPPLIER_NAME);
  return found ?? createByApi(request, token, "/supplier", { name: E2E_SUPPLIER_NAME });
}

// The ONE permanent test vehicle of the vehicle expense specs (Week 7). Every POST /vehicles takes a custody account
// code under 1106 that is never given again (99 at most), so the vehicle specs mock their writes, and the REAL expense
// tests all use this one vehicle: reused by every run, NEVER deleted (an expense, even cancelled, is activity: the
// backend refuses the delete anyway). Allowed once by the leftover check (global-setup.js) with its warehouse
// ("عربية <plate>") and custody account ("عهدة عربية <plate>"). No driver; a high odometer: the tests post a LOWER
// reading, so the vehicle row never changes (the server keeps the greater one).
export const E2E_VEHICLE_PLATE = "عربية الاختبارات الآلية";
export const E2E_VEHICLE_ODOMETER = 900000;

// The permanent test vehicle: found by its exact plate, created the first time in the oldest branch.
export async function getE2eVehicle(request, token) {
  const response = await request.get(`${API_URL}/vehicles`, { headers: { Authorization: `Bearer ${token}` } });
  const vehicles = (await response.json()).data ?? [];
  const found = vehicles.find((vehicle) => vehicle.plateNumber === E2E_VEHICLE_PLATE);
  if (found) return found;
  const branch = await getOldestRecord(request, token, "/branch");
  return createByApi(request, token, "/vehicles", {
    plateNumber: E2E_VEHICLE_PLATE,
    name: "عربية للاختبارات الآلية فقط",
    branchId: branch.id,
    currentOdometer: E2E_VEHICLE_ODOMETER,
    notes: "e2e: permanent test vehicle (never deleted)",
  });
}

// ONE test at a time works on the permanent vehicle's DAYS and custody (prompt 73): a closed day refuses any earlier
// date, only one day can be open, and the vehicle-days spec cancels EVERY e2e day of the vehicle before / after its
// test, so its real test and the money oracle (oracle-fleet.spec.js) running in two workers would break each other.
// A cross-process lock = a folder (mkdir is atomic): call lockPermanentVan() at the START of beforeEach and
// unlockPermanentVan() at the END of afterEach. A lock older than 5 minutes is a crashed run's: taken over.
const VAN_LOCK = path.join(os.tmpdir(), "dr-bahr-e2e-permanent-van.lock");
// This worker holds the lock (a skipped test never took it: its afterEach must not free another worker's).
let holdsVanLock = false;

export async function lockPermanentVan(timeout = 240_000) {
  const start = Date.now();
  for (;;) {
    try {
      fs.mkdirSync(VAN_LOCK);
      holdsVanLock = true;
      return;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const age = Date.now() - (fs.statSync(VAN_LOCK, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (age > 5 * 60_000) fs.rmSync(VAN_LOCK, { recursive: true, force: true });
      if (Date.now() - start > timeout) {
        throw new Error(`the permanent vehicle stayed locked for ${timeout} ms (${VAN_LOCK})`, { cause: error });
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

export function unlockPermanentVan() {
  if (!holdsVanLock) return;
  holdsVanLock = false;
  fs.rmSync(VAN_LOCK, { recursive: true, force: true });
}

// For a list test filtered by the PERMANENT supplier (or customer): the page's GET <path>?… still goes to the real
// server with every filter the page sends (only page / pageSize become 1 / 100), but the answer shown keeps only the
// documents whose notes contain `text` (the test's "e2e-<tag>"): older test documents of that party, or those of a
// spec running at the same time, never change the rows a test counts. meta = those documents on one page.
//   await showOnlyOwnDocuments(page, "/purchase-returns", tagText());
export async function showOnlyOwnDocuments(page, path, text) {
  await page.route(
    (url) => url.href.startsWith(`${API_URL}${path}?`),
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const url = new URL(route.request().url());
      const pageSize = Number(url.searchParams.get("pageSize") ?? 20);
      url.searchParams.set("page", "1");
      url.searchParams.set("pageSize", "100");
      const response = await route.fetch({ url: url.href });
      if (!response.ok()) return route.fulfill({ response });
      const json = await response.json();
      const items = (json.data?.items ?? []).filter((item) => String(item.notes ?? "").includes(text));
      const meta = { page: 1, pageSize, total: items.length, totalPages: 1 };
      return route.fulfill({ response, json: { ...json, data: { items, meta } } });
    },
  );
}

// Cleanup: deletes every record of this list (e.g. "/categories") whose name contains `tag`.
// Delete products BEFORE their category / unit, or the backend refuses (in use). A refused delete THROWS (the
// server's code + message in the error): since Week 4 a party with documents / a balance or a product with stock is
// refused, and a silent failure would only show up later as "left behind" in the leftover check.
export async function deleteByTag(request, token, path, tag) {
  const headers = { Authorization: `Bearer ${token}` };
  const response = await request.get(`${API_URL}${path}`, { headers });
  const records = (await response.json()).data || [];
  for (const record of records.filter((r) => r.name.includes(tag))) {
    const deleted = await request.delete(`${API_URL}${path}/${record.id}`, { headers });
    if (!deleted.ok()) {
      const body = await deleted.json().catch(() => ({}));
      throw new Error(
        `cleanup: DELETE ${path}/${record.id} ("${record.name}") was refused: ${deleted.status()} ${body.code} ${JSON.stringify(body.message)}`,
      );
    }
  }
}

// Cleanup: sets the stock of a test product to 0 in every warehouse (DELETE /product-inventory/:id = an ADJUSTMENT
// to 0 "حذف الصنف من المخزن" + a soft delete). Since Week 4 DELETE /products/:id is refused while the product has
// quantity > 0 in any warehouse.
async function clearProductStock(request, token, productId) {
  const headers = { Authorization: `Bearer ${token}` };
  const response = await request.get(`${API_URL}/products/${productId}`, { headers });
  if (!response.ok()) return; // already deleted
  for (const row of (await response.json()).data?.productInventories ?? []) {
    const deleted = await request.delete(`${API_URL}/product-inventory/${row.id}`, { headers });
    expect(deleted.ok(), `cleanup: DELETE /product-inventory/${row.id} failed (${deleted.status()})`).toBeTruthy();
  }
}

// Cleanup: clears the stock of every product whose name contains `tag`, then deletes them (deleteByTag).
export async function deleteProductsByTag(request, token, tag) {
  const headers = { Authorization: `Bearer ${token}` };
  const response = await request.get(`${API_URL}/products`, { headers });
  for (const product of ((await response.json()).data ?? []).filter((item) => item.name.includes(tag))) {
    await clearProductStock(request, token, product.id);
  }
  await deleteByTag(request, token, "/products", tag);
}

// Cleanup: a tagged customer / supplier with an opening balance ≠ 0 has a balance (an opening entry) → DELETE is
// refused since Week 4. Sets the opening balance of every party of `path` ("/customer" / "/supplier") whose name
// contains `tag` back to 0 (allowed: no posted document; the server reverses the entry), then deletes them.
export async function deletePartiesByTag(request, token, path, tag) {
  const headers = { Authorization: `Bearer ${token}` };
  const response = await request.get(`${API_URL}${path}`, { headers });
  for (const party of ((await response.json()).data ?? []).filter((item) => item.name.includes(tag))) {
    if (Number(party.openingBalance) !== 0) {
      const patched = await request.patch(`${API_URL}${path}/${party.id}`, { headers, data: { openingBalance: 0 } });
      expect(patched.ok(), `cleanup: PATCH ${path}/${party.id} openingBalance 0 failed (${patched.status()})`).toBeTruthy();
    }
  }
  await deleteByTag(request, token, path, tag);
}

// The OLDEST record of a list (e.g. "/branch"): a real / demo record, never the tagged one another spec running at
// the same moment created (and may delete in the middle of this test). For read-only use (a voucher's branch …).
export async function getOldestRecord(request, token, path, filter = () => true) {
  const response = await request.get(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const records = ((await response.json()).data ?? []).filter(filter);
  return records.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))[0];
}

// A short random text, so every test works with its own data.
export function randomTag() {
  return Math.random().toString(36).slice(2, 8);
}

// The date of every test document that can NEVER be deleted (a POSTED / CANCELLED purchase invoice, a CONVERTED
// quotation). They stay in the database for ever: dated 2001 they get their own numbers (PI-2001-…, PQ-2001-…) and
// sort to the END of the lists (newest first) instead of piling up on top of the real 2026 documents.
// Deletable test drafts may keep today. Other dates of such a document are set relative to it (addDays).
export const TEST_DOC_DATE = "2001-01-15";

// addDays("2001-01-15", 30) → "2001-02-14" (plain "YYYY-MM-DD" days, no time zone involved).
export function addDays(day, days) {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// "2001-01-15" → "15/01/2001": what a user types in a DateInput.
export function typedDate(day) {
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
}

// Opening balance table cell (customers / suppliers): the amount WITHOUT its sign (in dir=ltr),
// then the solid "مدين" (bg-debit, sky-700) / "دائن" (bg-credit, violet-600) badge and the meaning line. Leave label out for a 0 balance
// (then the cell must contain the amount only, no badge).
//   await expectBalanceCell(cell, "500.00", "مدين", "لنا عند المورد");
//   await expectBalanceCell(cell, "0.00");
export async function expectBalanceCell(cell, amount, label, meaning) {
  await expect(cell.locator("span[dir=ltr]")).toHaveText(amount);
  if (!label) {
    await expect(cell).toHaveText(amount);
    return;
  }
  const badge = cell.getByText(label, { exact: true });
  await expect(badge).toBeVisible();
  // Each side has its own color token: مدين = bg-debit (sky), دائن = bg-credit (violet). Never red / green
  // (a direction, not good or bad).
  const color = label === "مدين" ? "debit" : "credit";
  const otherColor = label === "مدين" ? "credit" : "debit";
  // Solid and bold so it is clearly visible.
  for (const className of [`bg-${color}`, "text-white", "font-bold", "text-sm", "rounded-full"]) {
    await expect(badge).toHaveClass(new RegExp(`(^|\\s)${className}(\\s|$)`));
  }
  await expect(badge).not.toHaveClass(new RegExp(`${otherColor}|slate|-red-|green|border`));
  // The amount is semibold and a bit bigger than the meaning line (text-xs).
  await expect(cell.locator("span[dir=ltr]")).toHaveClass(/(^|\s)font-semibold(\s|$)/);
  await expect(cell.locator("span[dir=ltr]")).toHaveClass(/(^|\s)text-sm(\s|$)/);
  await expect(cell.getByText(meaning, { exact: true })).toBeVisible();
  await expect(cell).toHaveText(`${amount}${label}${meaning}`);
}

// A StackedCell (src/components/ui/StackedCell.jsx): the main value + a small gray line under it.
//   await expectStackedCell(cells.nth(COL.name), "فرشة", "أدوات العناية"); // both lines
//   await expectStackedCell(cells.nth(COL.code), "PRD-1", null);           // no second line at all
//   await expectStackedCell(cells.nth(COL.code), "PRD-1");                 // second line not checked
// main / sub: exact text or a RegExp.
export async function expectStackedCell(cell, main, sub) {
  const lines = cell.locator(":scope > div > div");
  await expect(lines.first()).toHaveText(main);
  if (sub === null) await expect(lines).toHaveCount(1);
  else if (sub !== undefined) {
    await expect(lines).toHaveCount(2);
    await expect(lines.nth(1)).toHaveText(sub);
    await expect(lines.nth(1)).toHaveClass(/text-xs/);
    await expect(lines.nth(1)).toHaveClass(/text-slate-500/);
  }
}

// Every Week 4 screen (accounting) with its page heading: the cross-page specs (console errors, font size, permissions,
// sticky actions) loop over them. A statement / ledger route stands for the 3 statement screens (ONE component).
export const WEEK4_PAGES = [
  { path: "/accounts", heading: "دليل الحسابات" },
  { path: "/journal-entries", heading: "القيود اليومية" },
  { path: "/journal-entries/new", heading: "قيد يدوي جديد" },
  { path: "/receipt-vouchers", heading: "سندات القبض" },
  { path: "/receipt-vouchers/new", heading: "سند قبض جديد" },
  { path: "/payment-vouchers", heading: "سندات الصرف" },
  { path: "/payment-vouchers/new", heading: "سند صرف جديد" },
  { path: "/trial-balance", heading: "ميزان المراجعة" },
  { path: "/integrity-check", heading: "فحص السلامة" },
  { path: "/accounts/acc-1101/ledger", heading: "كشف حساب: الخزنة الرئيسية" },
];

// Every Week 5 screen (administration) with its page heading, for the same cross-page specs. Read only: opening them
// writes nothing (settings / import only save on a click).
export const WEEK5_PAGES = [
  { path: "/roles", heading: "الأدوار والصلاحيات" },
  { path: "/audit-logs", heading: "سجل العمليات" },
  { path: "/settings", heading: "إعدادات الشركة" },
  { path: "/import", heading: "الاستيراد من Excel" },
];

// Every Week 6 screen (reports, backups, the help page) with its page heading, for the same cross-page specs. Read
// only: a report only reads; the backups page writes only on its button (never clicked by these specs). /help is open
// to every logged-in user (permissions.spec leaves it out of the refused pages).
export const WEEK6_PAGES = [
  { path: "/reports/daily", heading: "التقرير اليومي" },
  { path: "/reports/sales", heading: "تقرير المبيعات" },
  { path: "/reports/purchases", heading: "تقرير المشتريات" },
  { path: "/reports/stock", heading: "تقارير المخزن" },
  { path: "/reports/aging", heading: "أعمار الديون" },
  { path: "/reports/income-statement", heading: "قائمة الدخل" },
  { path: "/reports/balance-sheet", heading: "الميزانية" },
  { path: "/reports/vat", heading: "تقرير الضريبة" },
  { path: "/backups", heading: "النسخ الاحتياطي" },
  { path: "/help", heading: "دليل الاستخدام" },
];

// Every Week 7 screen (fleet) with its page heading, for the same cross-page specs. Read only: opening them writes
// nothing (a vehicle / an expense is saved only on a click).
export const WEEK7_PAGES = [
  { path: "/vehicles", heading: "العربيات" },
  { path: "/vehicle-expenses", heading: "مصروفات العربيات" },
  { path: "/vehicle-expenses/new", heading: "مصروف عربية جديد" },
  { path: "/vehicle-days", heading: "يوميات العربيات" },
  { path: "/reports/fleet", heading: "تقارير الأسطول" },
];

// Every Week 8 screen (cash transfers, scrap notes, maintenance orders, service reports) with its page heading, for
// the same cross-page specs. Read only: opening them writes nothing.
export const WEEK8_PAGES = [
  { path: "/cash-transfers", heading: "تحويل النقدية" },
  { path: "/cash-transfers/new", heading: "تحويل جديد" },
  { path: "/scrap-notes", heading: "أذون الهالك" },
  { path: "/scrap-notes/new", heading: "إذن هالك جديد" },
  { path: "/maintenance-orders", heading: "أوامر الصيانة" },
  { path: "/maintenance-orders/new", heading: "استلام جهاز" },
  { path: "/reports/service", heading: "تقارير الهالك والصيانة" },
];

// Every Week 10 screen (purchase costs) with its page heading, for the same cross-page specs. Read only.
export const WEEK10_PAGES = [
  { path: "/purchase-costs", heading: "مصاريف الشراء" },
  { path: "/purchase-costs/new", heading: "مصاريف شراء جديدة" },
  { path: "/reports/purchase-costs", heading: "تقرير مصاريف الشراء" },
];

// Every Week 11 screen (HR: attendance, bonuses / penalties, advances, the payroll) with its page heading, for the
// same cross-page specs (console errors, font size, permissions). Read only: opening them writes nothing.
export const WEEK11_PAGES = [
  { path: "/attendance", heading: "الحضور والانصراف" },
  { path: "/employee-adjustments", heading: "المكافآت والجزاءات" },
  { path: "/employee-advances", heading: "سلف الموظفين" },
  { path: "/employee-advances/new", heading: "سلفة جديدة" },
  { path: "/payrolls", heading: "مسير الرواتب" },
];

export async function getStoredToken(page) {
  return page.evaluate((tokenKey) => localStorage.getItem(tokenKey), TOKEN_KEY);
}
