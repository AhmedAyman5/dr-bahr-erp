// Week 6 stock reports (تقارير المخزن, /reports/stock): value · reorder · estimated expiry. All mocked (no backend):
// fake sessions + mockGet answers shaped like ../backend/doc/week6/reports.txt sections 4 - 6. A user without
// cost.view gets the answer WITHOUT avgCost / stockValue (totals {}), like the backend's CostFieldsInterceptor.
import { readFile } from "node:fs/promises";
import { test, expect, FAKE_USER, API_URL } from "./helpers";
import { NO_PAGE_PERMISSION, openAllSidebarGroups } from "./session-helpers";
import { CORS, SALES_USER, STOREKEEPER_USER, mockGet, mockStatus, openMocked } from "./permission-fixtures";
import { BRANCH } from "./fake-records";

const BRANCH_2 = { id: "b2", code: "branch-2", name: "فرع الإسكندرية" };
const WAREHOUSES = [
  { id: "w1", name: "مخزن العبور", branchId: "b1" },
  { id: "w2", name: "مخزن سموحة", branchId: "b2" },
];
const CATEGORIES = [{ id: "cat1", name: "أدوات العناية" }];

function valueRow(warehouse, product, quantity, avgCost, stockValue) {
  return {
    warehouseId: warehouse.id,
    warehouseName: warehouse.name,
    branchId: warehouse.branchId,
    productId: product.id,
    productCode: product.code,
    productName: product.name,
    categoryName: "أدوات العناية",
    quantity,
    avgCost,
    stockValue,
  };
}
const BRUSH = { id: "p1", code: "PRD-952676", name: "فرشة" };
const PASTE = { id: "p2", code: "PRD-433144", name: "معجون نعناع" };
const STOCK_VALUE = {
  rows: [
    valueRow(WAREHOUSES[0], BRUSH, "73", "10.6818", "779.77"),
    valueRow(WAREHOUSES[0], PASTE, "40", "25", "1000.00"),
    valueRow(WAREHOUSES[1], BRUSH, "24", "10.6818", "256.36"),
  ],
  warehouses: [
    { warehouseId: "w1", warehouseName: "مخزن العبور", stockValue: "1779.77" },
    { warehouseId: "w2", warehouseName: "مخزن سموحة", stockValue: "256.36" },
  ],
  totals: { stockValue: "2036.13" },
};
// A row without the hidden cost keys.
function withoutCost(row) {
  const copy = { ...row };
  delete copy.avgCost;
  delete copy.stockValue;
  return copy;
}
// A storekeeper of b1: his branch only, and no cost keys (totals {}).
const STOCK_VALUE_NO_COST = {
  rows: STOCK_VALUE.rows.slice(0, 2).map(withoutCost),
  warehouses: [{ warehouseId: "w1", warehouseName: "مخزن العبور" }],
  totals: {},
};
const REORDER = {
  rows: [
    { warehouseId: "w1", warehouseName: "مخزن العبور", productId: "p1", productCode: BRUSH.code, productName: BRUSH.name,
      quantity: "24", reorderLimit: "80", shortage: "56" },
    { warehouseId: "w2", warehouseName: "مخزن سموحة", productId: "p1", productCode: BRUSH.code, productName: BRUSH.name,
      quantity: "73", reorderLimit: "80", shortage: "7" },
  ],
  count: 2,
};
const EXPIRY = {
  estimated: true,
  days: 30,
  asOf: "2026-12-07",
  rows: [
    { productId: "p1", productCode: BRUSH.code, productName: BRUSH.name, expiryDate: "2026-12-04", daysLeft: -3, estimatedQuantity: "20" },
    { productId: "p2", productCode: PASTE.code, productName: PASTE.name, expiryDate: "2026-12-20", daysLeft: 13, estimatedQuantity: "97" },
  ],
  unknownExpiry: [{ productId: "p3", productName: "خيط أسنان", quantity: "24" }],
};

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

async function openReports(page, path, user, reports = {}) {
  await openMocked(page, path, async () => {
    await mockGet(page, "/branch", [BRANCH, BRANCH_2]);
    await mockGet(page, "/inventory", WAREHOUSES);
    await mockGet(page, "/categories", CATEGORIES);
    await mockGet(page, "/reports/stock-value", reports.value ?? STOCK_VALUE);
    await mockGet(page, "/reports/reorder", reports.reorder ?? REORDER);
    await mockGet(page, "/reports/expiry", reports.expiry ?? EXPIRY);
  }, user);
}

test("system administrator: the menu link, the value tab with subtotals + total, the tab keeps the branch", async ({ page }) => {
  const requests = recordReportRequests(page);
  await openAllSidebarGroups(page);
  await openReports(page, "/", FAKE_USER);
  const nav = page.getByRole("navigation");
  await expect(nav.getByText("التقارير", { exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "تقارير المخزن" }).click();
  await expect(page.getByRole("heading", { name: "تقارير المخزن" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "قيمة المخزون" })).toHaveAttribute("aria-selected", "true");

  const main = page.locator("main");
  for (const header of ["المخزن", "الصنف", "التصنيف", "متوسط التكلفة", "قيمة المخزون"]) {
    await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toBeVisible();
  }
  await expect(main.getByRole("cell", { name: "إجمالي مخزن العبور" })).toBeVisible();
  await expect(main.getByRole("cell", { name: "إجمالي مخزن سموحة" })).toBeVisible();
  await expect(main.getByRole("cell", { name: "الإجمالي", exact: true })).toBeVisible();
  await expect(main.getByRole("cell", { name: "1,779.77" })).toBeVisible();
  await expect(main.getByRole("cell", { name: "2,036.13" })).toBeVisible();
  await expect(main.getByText("عدد الأصناف: 3")).toBeVisible();
  await expect(main.getByText("إجمالي قيمة المخزون: 2,036.13")).toBeVisible();
  await expect(main.getByRole("link", { name: "كارت الصنف — فرشة — مخزن العبور" })).toHaveAttribute(
    "href",
    "/item-card?product=p1&inventory=w1",
  );

  // A branch → only its warehouses in المخزن; the request carries it.
  await page.getByLabel("الفرع").selectOption("b1");
  await expect(page.getByLabel("المخزن").locator("option")).toHaveText(["كل المخازن", "مخزن العبور"]);
  await expect.poll(() => requests.at(-1)).toEqual({ path: "/reports/stock-value", params: { branchId: "b1" } });

  // Another tab keeps the filter; the tab is in the URL.
  await page.getByRole("tab", { name: "حد الطلب" }).click();
  await expect(page).toHaveURL(/\/reports\/stock\?tab=reorder$/);
  await expect(page.getByLabel("الفرع")).toHaveValue("b1");
  await expect.poll(() => requests.at(-1)).toEqual({ path: "/reports/reorder", params: { branchId: "b1" } });
  await expect(main.getByText("1 صنف محتاج يتطلب")).toBeVisible();
  await expect(main.getByRole("cell", { name: "56" })).toBeVisible();
});

test("أمين مخزن (scoped b1, no cost.view): the branch locked, his warehouses, no cost anywhere, no branchId sent", async ({
  page,
}) => {
  const requests = recordReportRequests(page);
  await openReports(page, "/reports/stock", STOREKEEPER_USER, { value: STOCK_VALUE_NO_COST });
  const main = page.locator("main");
  await expect(main.getByText("معجون نعناع", { exact: true })).toBeVisible();

  const branch = page.getByLabel("الفرع");
  await expect(branch).toBeDisabled();
  await expect(branch).toHaveValue("b1");
  await expect(branch.locator("option:checked")).toHaveText("فرع القاهرة");
  await expect(page.getByLabel("المخزن").locator("option")).toHaveText(["كل المخازن", "مخزن العبور"]);

  for (const header of ["متوسط التكلفة", "قيمة المخزون"]) {
    await expect(main.getByRole("columnheader", { name: header, exact: true }), header).toHaveCount(0);
  }
  for (const text of ["إجمالي مخزن", "الإجمالي", "إجمالي قيمة المخزون", "779.77", "1,000.00", "0.00", "NaN", "undefined"]) {
    await expect(main.getByText(text), text).toHaveCount(0);
  }
  await expect(main.getByText("عدد الأصناف: 2")).toBeVisible();

  await page.getByLabel("المخزن").selectOption("w1");
  await expect.poll(() => requests.at(-1)?.params).toEqual({ warehouseId: "w1" });
  await page.getByRole("tab", { name: "حد الطلب" }).click();
  await expect(main.getByText("1 صنف محتاج يتطلب")).toBeVisible();
  await page.getByRole("tab", { name: "الصلاحية التقديرية" }).click();
  await expect(main.getByText("منتهي من 3 أيام")).toBeVisible();
  expect(requests.length).toBeGreaterThanOrEqual(3);
  for (const request of requests) expect(request.params, request.path).not.toHaveProperty("branchId");
});

test("بياع: no التقارير group, and /reports/stock by URL is refused", async ({ page }) => {
  await openAllSidebarGroups(page);
  await openMocked(page, "/", async () => {}, SALES_USER);
  const nav = page.getByRole("navigation");
  await expect(nav.getByRole("link", { name: "الرئيسية" })).toBeVisible();
  await expect(nav.getByText("التقارير", { exact: true })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "تقارير المخزن" })).toHaveCount(0);
  await page.goto("/reports/stock");
  await expect(page.getByRole("heading", { name: NO_PAGE_PERMISSION })).toBeVisible();
});

test("expiry: a bad days value shows the error and sends nothing; the expired row and the unknown list", async ({ page }) => {
  const requests = recordReportRequests(page);
  await openReports(page, "/reports/stock?tab=expiry", FAKE_USER);
  const main = page.locator("main");
  await expect(main.getByText(/^تقديري: المخزن مش بيسجّل صلاحية لكل قطعة/)).toBeVisible();
  await expect(main.getByText("النهارده: 7 ديسمبر 2026")).toBeVisible();
  await expect(main.getByRole("heading", { name: "اللي صلاحيته هتخلص خلال 30 يوم (والمنتهي)" })).toBeVisible();
  await expect(main.getByText("منتهي من 3 أيام")).toBeVisible();
  await expect(main.getByText("فاضل 13 يوم")).toBeVisible();
  const unknownCard = main.locator("section").filter({ hasText: "رصيد صلاحيته مش معروفة" });
  await expect(unknownCard.getByRole("cell", { name: "خيط أسنان" })).toBeVisible();
  await expect(unknownCard.getByRole("cell", { name: "24" })).toBeVisible();
  // The first load (twice in dev: React StrictMode) asks for 30 days.
  expect(requests.length).toBeGreaterThanOrEqual(1);
  for (const request of requests) expect(request).toEqual({ path: "/reports/expiry", params: { days: "30" } });
  const loaded = requests.length;

  const days = page.getByLabel("خلال كام يوم");
  const daysError = "عدد الأيام لازم يكون رقم صحيح من 1 لـ 365";
  for (const bad of ["0", "400", "abc"]) {
    await days.fill(bad);
    await expect(main.getByText(daysError), bad).toBeVisible();
    await page.waitForTimeout(600); // past the 400 ms debounce
    expect(requests, bad).toHaveLength(loaded);
  }
  await days.fill("45");
  await expect(main.getByText(daysError)).toHaveCount(0);
  await expect.poll(() => requests.length).toBe(loaded + 1);
  expect(requests.at(-1)).toEqual({ path: "/reports/expiry", params: { days: "45" } });
});

test.describe("errors", () => {
  test.use({ allowedConsoleErrors: [/status of 404/] });

  test("a 404 NOT_FOUND (a deleted filter id) → the filters message + the lists load again", async ({ page }) => {
    let branchCalls = 0;
    await openMocked(page, "/reports/stock", async () => {
      await page.route(
        (url) => url.origin === API_URL && url.pathname === "/branch",
        (route) => {
          branchCalls += 1;
          return route.fulfill({ headers: CORS, json: { message: "ok", data: [BRANCH, BRANCH_2] } });
        },
      );
      await mockGet(page, "/inventory", WAREHOUSES);
      await mockGet(page, "/categories", CATEGORIES);
      await mockStatus(page, "/reports/stock-value", 404, {
        statusCode: 404,
        message: "Warehouse with id w9 not found",
        error: "Not Found",
        code: "NOT_FOUND",
        field: null,
      });
    });
    await expect(page.getByText("الاختيار ده في الفلاتر مش موجود (ممكن يكون اتحذف): غيّره وجرّب تاني")).toBeVisible();
    await expect(page.getByRole("button", { name: "إعادة المحاولة" })).toBeVisible();
    await expect.poll(() => branchCalls).toBeGreaterThanOrEqual(2);
    // Nothing to print / export.
    await expect(page.getByRole("button", { name: "تصدير Excel" })).toBeDisabled();
  });
});

test("تصدير Excel downloads «قيمة المخزون <today>.xlsx»", async ({ page }) => {
  await openReports(page, "/reports/stock", FAKE_USER);
  await expect(page.getByRole("cell", { name: "الإجمالي", exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير Excel" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^قيمة المخزون \d{4}-\d{2}-\d{2}\.xlsx$/);
  // A real .xlsx = a zip ("PK").
  const bytes = await readFile(await file.path());
  expect(bytes.length).toBeGreaterThan(1000);
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  await expect(page.getByText("تعذر تصدير الملف، حاول تاني")).toHaveCount(0);
});
