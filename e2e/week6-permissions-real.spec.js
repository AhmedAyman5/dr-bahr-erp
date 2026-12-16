// Week 6 permissions on the REAL API (week6flow §1.1 + §3 "Default roles": بياع 10 · أمين مخزن 10 · محاسب 38). For
// each role a tagged user is created by API (a branch-scoped one gets the branch of the first stock-value row, so his
// stock report has rows), logs in through the LOGIN PAGE and opens the Week 6 screens:
//   - بياع: the Dashboard only (no «التقارير» group, /reports/daily → the no-permission page); his Dashboard answer
//     has no profit / money block (no cost.view, no reports.daily) and the screen draws none; the branch is locked;
//   - أمين مخزن: «تقارير المخزن» is the only report; no cost column / key; الفرع locked on his branch, no branchId sent;
//   - محاسب: every report link; the sales and stock reports show the cost columns; /backups refused.
// Read only: the user is deleted at the end (its username keeps the run tag); demo users / roles are never touched.
import { test, expect, isApiUp, apiLogin, randomTag, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { canOpenPage } from "../src/routes/pagePermissions.js";
import {
  NAV_LINKS,
  NO_PAGE_PERMISSION,
  createUserByApi,
  deleteUserByApi,
  loginThroughPage,
  openAllSidebarGroups,
} from "./session-helpers";

const PASSWORD = "Week6@123";
const COST_KEYS = ["avgCost", "stockValue", "totalCost", "grossProfit", "grossMargin"];

let admin;
let createdUser;

async function adminGet(request, path, params = {}) {
  const response = await request.get(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${admin.access_token}` },
    params,
  });
  expect(response.ok(), `GET ${path} answered ${response.status()}`).toBeTruthy();
  return (await response.json()).data;
}

// The branch of the first stock-value row (a branch with stock), else the oldest branch.
async function branchWithStock(request) {
  const report = await adminGet(request, "/reports/stock-value");
  if (report.rows.length > 0) return report.rows[0].branchId;
  const branches = await adminGet(request, "/branch");
  return branches.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))[0]?.id;
}

// Creates the tagged user of `roleId` (+ branchId), logs in through the login page → { role, sessionUser }.
async function loginAs(page, request, roleId, short, branchId) {
  const role = await adminGet(request, `/roles/${roleId}`);
  const username = `e2e.w6${short}.${randomTag()}`;
  createdUser = await createUserByApi(request, admin.access_token, {
    username,
    password: PASSWORD,
    roleId,
    ...(branchId ? { branchId } : {}),
  });
  await openAllSidebarGroups(page);
  await loginThroughPage(page, username, PASSWORD);
  return { role, sessionUser: { role: { id: role.id, name: role.name, isSuperAdmin: false }, permissions: role.permissions } };
}

// The page's own GET <pathname> answer + its query (start it BEFORE the navigation).
function pageAnswer(page, pathname) {
  return page
    .waitForResponse((res) => new URL(res.url()).pathname === pathname && res.request().method() === "GET")
    .then(async (res) => {
      expect(res.ok(), `the page's GET ${pathname} answered ${res.status()}`).toBeTruthy();
      return { data: (await res.json()).data, params: new URL(res.url()).searchParams };
    });
}

const reportLinks = (user) => NAV_LINKS.filter((link) => link.group === "reports" && canOpenPage(user, link.path));

test.describe("with backend: the Week 6 screens of بياع, أمين مخزن, محاسب", () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    admin = await apiLogin(request);
    createdUser = null;
  });

  test.afterEach(async ({ request }) => {
    if (createdUser) await deleteUserByApi(request, admin.access_token, createdUser.id);
  });

  test("بياع: the Dashboard of his branch without profit / money, no «التقارير», /reports/daily refused", async ({
    page,
    request,
  }) => {
    const branchId = await branchWithStock(request);
    const dashboardAnswer = pageAnswer(page, "/dashboard");
    const { sessionUser } = await loginAs(page, request, "role-sales", "sales", branchId);
    expect(sessionUser.permissions).toContain("dashboard.view");
    expect(reportLinks(sessionUser)).toEqual([]);

    // The Dashboard: the server answers his branch; no profit / money keys, and the screen draws no such block.
    const { data, params } = await dashboardAnswer;
    expect(params.has("branchId"), "a scoped user sends no branchId").toBe(false);
    expect(data.branch?.id).toBe(branchId);
    expect(data).not.toHaveProperty("profit");
    expect(data).not.toHaveProperty("money");
    const main = page.locator("main");
    await expect(main.getByRole("region", { name: "مبيعات النهارده", exact: true })).toBeVisible();
    for (const name of ["مجمل الربح", "الخزن", "الخزن والفلوس"]) {
      await expect(main.getByRole("region", { name, exact: true }), name).toHaveCount(0);
    }
    await expect(main.getByRole("region", { name: "حد الطلب", exact: true })).toHaveCount(data.lowStock ? 1 : 0);
    const branch = page.getByLabel("الفرع");
    await expect(branch).toBeDisabled();
    await expect(branch).toHaveValue(branchId);

    const nav = page.getByRole("navigation");
    await expect(nav.getByText("التقارير", { exact: true })).toHaveCount(0);
    for (const path of ["/reports/daily", "/reports/sales", "/reports/vat", "/backups"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: NO_PAGE_PERMISSION }), path).toBeVisible();
    }
  });

  test("أمين مخزن: only «تقارير المخزن», no cost column or key, the branch locked and never sent", async ({
    page,
    request,
  }) => {
    const branchId = await branchWithStock(request);
    const { sessionUser } = await loginAs(page, request, "role-storekeeper", "store", branchId);
    expect(reportLinks(sessionUser).map((link) => link.label)).toEqual(["تقارير المخزن"]);

    const nav = page.getByRole("navigation");
    const reportsGroup = NAV_LINKS.filter((link) => link.group === "reports").map((link) => link.label);
    for (const label of reportsGroup) {
      await expect(nav.getByRole("link", { name: label, exact: true }), label).toHaveCount(label === "تقارير المخزن" ? 1 : 0);
    }

    const answer = pageAnswer(page, "/reports/stock-value");
    await nav.getByRole("link", { name: "تقارير المخزن", exact: true }).click();
    const { data, params } = await answer;
    await expect(page.getByRole("heading", { level: 1, name: "تقارير المخزن" })).toBeVisible();
    expect(params.has("branchId"), "a scoped user sends no branchId").toBe(false);
    // The server removed the cost keys (absent, not null) and kept his branch only.
    for (const row of data.rows) {
      expect(row.branchId).toBe(branchId);
      for (const key of COST_KEYS) expect(row, key).not.toHaveProperty(key);
    }
    const branch = page.getByLabel("الفرع");
    await expect(branch).toBeDisabled();
    await expect(branch).toHaveValue(branchId);
    const main = page.locator("main");
    if (data.rows.length > 0) await expect(main.getByRole("columnheader", { name: "الصنف", exact: true })).toBeVisible();
    for (const header of ["متوسط التكلفة", "قيمة المخزون"]) {
      await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toHaveCount(0);
    }
    await expect(main.getByText(/إجمالي قيمة المخزون/)).toHaveCount(0);

    for (const path of ["/reports/daily", "/reports/income-statement"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: NO_PAGE_PERMISSION }), path).toBeVisible();
    }
  });

  test("محاسب: every report link, the cost columns on the sales and stock reports, /backups refused", async ({
    page,
    request,
  }) => {
    const { sessionUser } = await loginAs(page, request, "role-accountant", "acct");
    const allReports = NAV_LINKS.filter((link) => link.group === "reports");
    expect(reportLinks(sessionUser)).toEqual(allReports);
    const nav = page.getByRole("navigation");
    for (const label of [...allReports.map((link) => link.label), "قائمة الدخل", "الميزانية", "تقرير الضريبة"]) {
      await expect(nav.getByRole("link", { name: label, exact: true }), label).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "النسخ الاحتياطي", exact: true })).toHaveCount(0);
    const main = page.locator("main");

    // تقرير المبيعات from 2000 (every document so far, so the table has rows): the cost columns (cost.view); the answer
    // carries the cost keys.
    await nav.getByRole("link", { name: "تقرير المبيعات", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "تقرير المبيعات" })).toBeVisible();
    const salesAnswer = page
      .waitForResponse((res) => {
        const url = new URL(res.url());
        return url.pathname === "/reports/sales" && url.searchParams.get("dateFrom") === "2000-01-01";
      })
      .then(async (res) => ({ data: (await res.json()).data }));
    await page.getByLabel("من تاريخ").fill("01/01/2000");
    const sales = await salesAnswer;
    expect(sales.data.totals).toHaveProperty("totalCost");
    if (sales.data.rows.length > 0) {
      for (const header of ["التكلفة", "مجمل الربح"]) {
        await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toBeVisible();
      }
    }

    // تقارير المخزن: متوسط التكلفة + القيمة, the branch filter free ("كل الفروع").
    const stockAnswer = pageAnswer(page, "/reports/stock-value");
    await nav.getByRole("link", { name: "تقارير المخزن", exact: true }).click();
    const stock = await stockAnswer;
    await expect(page.getByLabel("الفرع")).toBeEnabled();
    expect(stock.data.totals).toHaveProperty("stockValue");
    if (stock.data.rows.length > 0) {
      for (const header of ["متوسط التكلفة", "قيمة المخزون"]) {
        await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toBeVisible();
      }
    }

    // The accounting reports open; the backups screen does not (backup.manage).
    await nav.getByRole("link", { name: "أعمار الديون", exact: true }).click();
    // The page's h1 by CSS, not getByRole: the stock report just shown holds every row of the real database (hundreds),
    // and a role query computes the accessible name of the whole DOM on each poll (> 1 s each), starving the page.
    await expect(page.locator("main h1")).toHaveText("أعمار الديون");
    await page.goto("/backups");
    await expect(page.getByRole("heading", { name: NO_PAGE_PERMISSION })).toBeVisible();
  });
});
