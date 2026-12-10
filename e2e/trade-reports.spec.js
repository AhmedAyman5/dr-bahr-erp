// Week 6 trade reports (/reports/sales = تقرير المبيعات, /reports/purchases = تقرير المشتريات): ONE
// component, two routes. All mocked (no backend): fake sessions + report answers shaped like
// ../backend/doc/week6/reports.txt sections 2) and 3). The mocked report echoes the groupBy it was asked for (like the
// server's data.filters) and answers the rows of that grouping; a user without cost.view gets them WITHOUT totalCost /
// grossProfit / grossMargin (absent), like the backend's CostFieldsInterceptor.
import { readFile } from "node:fs/promises";
import { test, expect, FAKE_USER, API_URL } from "./helpers";
import { NO_PAGE_PERMISSION, openAllSidebarGroups } from "./session-helpers";
import { CORS, SALES_USER, mockGet, openMocked } from "./permission-fixtures";
import { BRANCH } from "./fake-records";
import { addDaysToDay, monthStartDay, todayDay } from "../src/utils/dates.js";

const BRANCH_2 = { id: "b2", code: "branch-2", name: "فرع الإسكندرية" };
const CATEGORIES = [{ id: "cat1", name: "أدوات العناية" }];
const LONG_NAME = "فرشة أسنان ناعمة جدًا للأطفال بمقبض مطاطي مريح — عبوة اقتصادية كبيرة الحجم";
const PRODUCTS = [
  { id: "p1", code: "PRD-952676", name: LONG_NAME, barcode: "6221234567890" },
  { id: "p2", code: "PRD-433144", name: "معجون نعناع", barcode: null },
];
const CUSTOMERS = [{ id: "c1", code: "CUS-741586", name: "صيدلية الشفاء" }];
const SUPPLIERS = [{ id: "s1", code: "SUP-369831", name: "النيل" }];
const USERS = [
  { id: "u1", username: "admin" },
  { id: "u2", username: "karim" },
];

// The money of one row: [amount, returns, net, tax, withTax, cost, profit, margin].
function salesRow(key, code, name, [invoicesCount, returnsCount], money, quantity) {
  const [salesAmount, returnsAmount, netSales, taxValue, totalWithTax, totalCost, grossProfit, grossMargin] = money;
  return {
    key,
    code,
    name,
    invoicesCount,
    returnsCount,
    ...(quantity !== undefined && { quantity }),
    salesAmount,
    returnsAmount,
    netSales,
    taxValue,
    totalWithTax,
    totalCost,
    grossProfit,
    grossMargin,
  };
}
const BIG = ["1539.00", "171.00", "1368.00", "191.52", "1559.52", "1025.46", "342.54", "25.04"];
const SMALL = ["342.00", "0.00", "342.00", "47.88", "389.88", "256.36", "85.64", "25.04"];
const SALES_ROWS = {
  product: [salesRow("p1", "PRD-952676", LONG_NAME, [3, 1], BIG, "120"), salesRow("p2", "PRD-433144", "معجون نعناع", [1, 0], SMALL, "24")],
  category: [salesRow("cat1", "category-1", "أدوات العناية", [3, 1], BIG, "144")],
  customer: [salesRow("c1", "CUS-741586", "صيدلية الشفاء", [3, 1], BIG)],
  user: [salesRow("u1", null, "admin", [2, 1], BIG), salesRow("u2", null, "karim", [1, 0], SMALL)],
  branch: [salesRow("b1", "branch-1", "فرع القاهرة", [3, 1], BIG)],
  month: [salesRow("2026-11", null, "2026-11", [2, 1], BIG), salesRow("2026-12", null, "2026-12", [1, 0], SMALL)],
  day: [salesRow("2026-11-27", null, "2026-11-27", [1, 1], BIG), salesRow("2026-11-30", null, "2026-11-30", [1, 0], SMALL)],
};
const SALES_TOTALS = {
  invoicesCount: 3,
  returnsCount: 1,
  salesAmount: "1881.00",
  returnsAmount: "171.00",
  netSales: "1710.00",
  taxValue: "239.40",
  totalWithTax: "1949.40",
  totalCost: "1281.82",
  grossProfit: "428.18",
  grossMargin: "25.04",
};
const COST_KEYS = ["totalCost", "grossProfit", "grossMargin"];
const COST_TEXTS = ["1,025.46", "1,281.82", "342.54", "428.18", "25.04", "256.36", "85.64"];

const PURCHASE_ROW = {
  key: "s1",
  code: "SUP-369831",
  name: "النيل",
  invoicesCount: 1,
  returnsCount: 0,
  purchasesAmount: "1350.00",
  returnsAmount: "0.00",
  netPurchases: "1350.00",
  taxValue: "189.00",
  totalWithTax: "1539.00",
};
const PURCHASE_TOTALS = {
  invoicesCount: 1,
  returnsCount: 0,
  purchasesAmount: "1350.00",
  returnsAmount: "0.00",
  netPurchases: "1350.00",
  taxValue: "189.00",
  totalWithTax: "1539.00",
};

function withoutCost(row) {
  const copy = { ...row };
  for (const key of COST_KEYS) delete copy[key];
  return copy;
}

// GET /reports/sales | /reports/purchases → the rows of the asked groupBy (+ its echo in data.filters).
async function mockTradeReports(page, { noCost = false } = {}) {
  await page.route(
    (url) => url.origin === API_URL && ["/reports/sales", "/reports/purchases"].includes(url.pathname),
    (route) => {
      const url = new URL(route.request().url());
      const groupBy = url.searchParams.get("groupBy");
      const filters = { groupBy, ...Object.fromEntries(url.searchParams) };
      let data;
      if (url.pathname === "/reports/sales") {
        const strip = noCost ? withoutCost : (row) => row;
        data = { filters, rows: (SALES_ROWS[groupBy] ?? []).map(strip), totals: strip(SALES_TOTALS) };
      } else {
        data = { filters, rows: groupBy === "supplier" ? [PURCHASE_ROW] : [], totals: PURCHASE_TOTALS };
      }
      return route.fulfill({ headers: CORS, json: { message: "ok", data } });
    },
  );
}

// Records every GET /reports/* request: { path, params }.
function recordReportRequests(page) {
  const requests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === API_URL && url.pathname.startsWith("/reports/")) {
      requests.push({ path: url.pathname, params: Object.fromEntries(url.searchParams) });
    }
  });
  return requests;
}

async function openTradeReport(page, path, user, options) {
  await openMocked(page, path, async () => {
    await mockGet(page, "/branch", [BRANCH, BRANCH_2]);
    await mockGet(page, "/categories", CATEGORIES);
    await mockGet(page, "/products", PRODUCTS);
    await mockGet(page, "/customer", CUSTOMERS);
    await mockGet(page, "/supplier", SUPPLIERS);
    await mockGet(page, "/users", USERS);
    await mockTradeReports(page, options);
  }, user);
}

function fakeUser(id, permissions) {
  return { id, username: id, branchId: "b1", role: { id: `role-${id}`, name: "دور تجربة", isSuperAdmin: false }, permissions };
}

const CURRENT_MONTH = { dateFrom: monthStartDay(todayDay()), dateTo: todayDay() };
const LAST_MONTH_END = addDaysToDay(monthStartDay(todayDay()), -1);
const LAST_MONTH = { dateFrom: monthStartDay(LAST_MONTH_END), dateTo: LAST_MONTH_END };

test("system administrator: defaults (this month, by product), cost + total row, group by user, a month → its days, clear", async ({
  page,
}) => {
  const requests = recordReportRequests(page);
  await openAllSidebarGroups(page);
  await openTradeReport(page, "/", FAKE_USER);
  await page.getByRole("navigation").getByRole("link", { name: "تقرير المبيعات" }).click();
  await expect(page.getByRole("heading", { name: "تقرير المبيعات" })).toBeVisible();
  const main = page.locator("main");

  // The first request: groupBy=product + the current month, nothing else.
  await expect(main.getByRole("cell", { name: "الإجمالي", exact: true })).toBeVisible();
  expect(requests.length).toBeGreaterThanOrEqual(1);
  expect(requests[0]).toEqual({ path: "/reports/sales", params: { groupBy: "product", ...CURRENT_MONTH } });

  for (const header of ["الصنف", "المستندات", "المبيعات", "الصافي (قبل الضريبة)", "الضريبة", "التكلفة", "مجمل الربح"]) {
    await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toBeVisible();
  }
  await expect(main.getByRole("columnheader", { name: /^الكمية/ })).toBeVisible();
  // The total row = the server's totals.
  const totalRow = main.getByRole("row").filter({ has: page.getByRole("cell", { name: "الإجمالي", exact: true }) });
  for (const text of ["1,881.00", "1,710.00", "239.40", "1,281.82", "428.18"]) {
    await expect(totalRow.getByText(text, { exact: true }), text).toBeVisible();
  }
  await expect(main.getByText("2 صف")).toBeVisible();
  await expect(main.getByText(/^صافي المبيعات/)).toContainText("1,710.00");
  await expect(main.getByText(/^مجمل الربح 428\.18/)).toBeVisible();
  await expect(main.getByRole("cell", { name: "120", exact: true })).toBeVisible();

  // Group by user → no quantity column.
  await page.getByLabel("تجميع حسب").selectOption("user");
  await expect.poll(() => requests.at(-1)).toEqual({ path: "/reports/sales", params: { groupBy: "user", ...CURRENT_MONTH } });
  await expect(main.getByRole("cell", { name: "karim" })).toBeVisible();
  await expect(main.getByRole("columnheader", { name: "المستخدم", exact: true })).toBeVisible();
  await expect(main.getByRole("columnheader", { name: /^الكمية/ })).toHaveCount(0);

  // Group by month → a month row opens its days.
  await page.getByLabel("تجميع حسب").selectOption("month");
  await main.getByRole("button", { name: "نوفمبر 2026" }).click();
  await expect
    .poll(() => requests.at(-1))
    .toEqual({ path: "/reports/sales", params: { groupBy: "day", dateFrom: "2026-11-01", dateTo: "2026-11-30" } });
  await expect(page.getByLabel("تجميع حسب")).toHaveValue("day");
  await expect(page.getByLabel("من تاريخ")).toHaveValue("01/11/2026");
  await expect(page.getByLabel("إلى تاريخ")).toHaveValue("30/11/2026");
  await expect(main.getByRole("cell", { name: "27 نوفمبر 2026" })).toBeVisible();

  // مسح الفلاتر → the defaults again.
  await main.getByRole("button", { name: "مسح الفلاتر" }).click();
  await expect.poll(() => requests.at(-1)).toEqual({ path: "/reports/sales", params: { groupBy: "product", ...CURRENT_MONTH } });
  await expect(page.getByLabel("تجميع حسب")).toHaveValue("product");
  await expect(main.getByRole("button", { name: "مسح الفلاتر" })).toHaveCount(0);
});

test("reports.sales without cost.view: no cost column, no profit in the summary, no cost money anywhere", async ({ page }) => {
  const user = fakeUser("e2e-nocost", ["reports.sales", "branches.all", "products.view", "customers.view"]);
  await openTradeReport(page, "/reports/sales", user, { noCost: true });
  const main = page.locator("main");
  await expect(main.getByRole("cell", { name: "الإجمالي", exact: true })).toBeVisible();
  for (const header of ["التكلفة", "مجمل الربح"]) {
    await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toHaveCount(0);
  }
  for (const text of ["مجمل الربح", "نسبة الربح", ...COST_TEXTS, "NaN", "undefined"]) {
    await expect(main.getByText(text), text).toHaveCount(0);
  }
  await expect(main.getByText(/^صافي المبيعات/)).toContainText("1,710.00");
});

test("a scoped user (reports.sales only, branch b1): the branch locked, no branchId sent, no user filter and no GET /users", async ({
  page,
}) => {
  const requests = recordReportRequests(page);
  const listCalls = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === API_URL && ["/users", "/products", "/customer"].includes(url.pathname)) listCalls.push(url.pathname);
  });
  await openTradeReport(page, "/reports/sales", fakeUser("e2e-scoped", ["reports.sales"]), { noCost: true });
  const main = page.locator("main");
  await expect(main.getByRole("cell", { name: "الإجمالي", exact: true })).toBeVisible();

  const branch = page.getByLabel("الفرع");
  await expect(branch).toBeDisabled();
  await expect(branch.locator("option:checked")).toHaveText("فرع القاهرة");
  await expect(page.getByLabel("المستخدم")).toHaveCount(0);
  await expect(page.getByLabel("العميل")).toHaveCount(0);
  await expect(page.getByLabel("الصنف")).toHaveCount(0);

  await page.getByLabel("التصنيف").selectOption("cat1");
  await expect.poll(() => requests.at(-1)?.params.categoryId).toBe("cat1");
  for (const request of requests) expect(request.params, request.path).not.toHaveProperty("branchId");
  expect(listCalls).toEqual([]);
});

test("purchases (admin): by supplier, 6 groupings without المستخدم, no cost columns, the supplier → its statement", async ({
  page,
}) => {
  const requests = recordReportRequests(page);
  await openTradeReport(page, "/reports/purchases", FAKE_USER);
  const main = page.locator("main");
  await expect(page.getByRole("heading", { name: "تقرير المشتريات" })).toBeVisible();
  await expect(main.getByRole("link", { name: "النيل" })).toHaveAttribute("href", "/suppliers/s1/statement");
  expect(requests[0]).toEqual({ path: "/reports/purchases", params: { groupBy: "supplier", ...CURRENT_MONTH } });

  await expect(page.getByLabel("تجميع حسب").locator("option")).toHaveText([
    "الصنف",
    "التصنيف",
    "المورد",
    "الفرع",
    "اليوم",
    "الشهر",
  ]);
  await expect(page.getByLabel("المستخدم")).toHaveCount(0);
  for (const header of ["المورد", "المشتريات", "الصافي (قبل الضريبة)", "الضريبة"]) {
    await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toBeVisible();
  }
  for (const header of ["التكلفة", "مجمل الربح"]) {
    await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toHaveCount(0);
  }
  await expect(main.getByText(/^صافي المشتريات/)).toContainText("1,350.00");

  // A supplier filter goes as supplierId (never customerId / userId).
  await page.getByLabel("المورد").click();
  await page.getByRole("option", { name: /النيل/ }).click();
  await expect.poll(() => requests.at(-1)?.params.supplierId).toBe("s1");

  // The period buttons (like the income statement): "الشهر ده" = the default; another one fills من / إلى at once.
  await expect(page.getByRole("button", { name: "الشهر ده" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "الشهر اللي فات" }).click();
  await expect
    .poll(() => requests.at(-1))
    .toEqual({ path: "/reports/purchases", params: { groupBy: "supplier", supplierId: "s1", ...LAST_MONTH } });
  await expect(page.getByLabel("إلى تاريخ")).toHaveValue(LAST_MONTH.dateTo.split("-").reverse().join("/"));
  for (const request of requests) {
    expect(request.params).not.toHaveProperty("customerId");
    expect(request.params).not.toHaveProperty("userId");
  }
});

test("بياع: no sales report link, and /reports/sales by URL is refused", async ({ page }) => {
  await openAllSidebarGroups(page);
  await openMocked(page, "/", async () => {}, SALES_USER);
  const nav = page.getByRole("navigation");
  await expect(nav.getByRole("link", { name: "الرئيسية" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "تقرير المبيعات" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "تقرير المشتريات" })).toHaveCount(0);
  await page.goto("/reports/sales");
  await expect(page.getByRole("heading", { name: NO_PAGE_PERMISSION })).toBeVisible();
});

test("تصدير Excel downloads «تقرير المبيعات <today>.xlsx»", async ({ page }) => {
  await openTradeReport(page, "/reports/sales", FAKE_USER);
  await expect(page.getByRole("cell", { name: "الإجمالي", exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير Excel" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^تقرير المبيعات .*\.xlsx$/);
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  await expect(page.getByText("تعذر تصدير الملف، حاول تاني")).toHaveCount(0);
});
