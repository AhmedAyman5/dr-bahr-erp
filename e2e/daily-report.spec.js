// Week 6 daily report (/reports/daily = التقرير اليومي). All mocked (no backend): fake sessions + the W6-4 answer of
// ../backend/doc/week6/reports.txt section 1) (Maadi, 30 November). The mocked report echoes the asked date and the
// branch (null without a branchId); a user without cost.view gets "profit": { netSales } only, like the backend's
// CostFieldsInterceptor.
import { readFile } from "node:fs/promises";
import { test, expect, FAKE_USER, API_URL } from "./helpers";
import { NO_PAGE_PERMISSION, openAllSidebarGroups } from "./session-helpers";
import { CORS, SALES_USER, mockGet, openMocked } from "./permission-fixtures";
import { BRANCH } from "./fake-records";
import { addDaysToDay, todayDay } from "../src/utils/dates.js";

const BRANCH_2 = { id: "b2", code: "branch-2", name: "فرع الإسكندرية" };
const SI_ID = "cmxdmshrz00532qrw8gmfhkmi";
const RV_ID = "cmxdmshm7004e2qrwksdudgne";

// The W6-4 answer (date / branch filled in by the mock).
const W6_4 = {
  sales: {
    cash: { count: 0, amount: "0.00", taxValue: "0.00", totalWithTax: "0.00" },
    credit: { count: 1, amount: "684.00", taxValue: "95.76", totalWithTax: "779.76", paidAmount: "0.00" },
    returns: { count: 0, amount: "0.00", taxValue: "0.00", totalWithTax: "0.00" },
    net: { amount: "684.00", taxValue: "95.76", totalWithTax: "779.76" },
  },
  cash: [
    {
      accountId: "acc-1101",
      code: "1101",
      name: "الخزنة الرئيسية",
      openingBalance: "9900.00",
      cashIn: "300.00",
      cashOut: "1289.00",
      closingBalance: "8911.00",
      lines: [
        {
          entryCode: "JE-2026-000011",
          sourceType: "RV",
          sourceCode: "RV-2026-000001",
          description: "سند قبض RV-2026-000001 - صيدلية الشفاء",
          cashIn: "300.00",
          cashOut: "0.00",
        },
        {
          entryCode: "JE-2026-000012",
          sourceType: "PV",
          sourceCode: "PV-2026-000001",
          description: "سند صرف PV-2026-000001 - النيل",
          cashIn: "0.00",
          cashOut: "1039.00",
        },
        {
          entryCode: "JE-2026-000013",
          sourceType: "PV",
          sourceCode: "PV-2026-000002",
          description: "سند صرف PV-2026-000002 - كهرباء",
          cashIn: "0.00",
          cashOut: "250.00",
        },
      ],
    },
  ],
  profit: { netSales: "684.00", totalCost: "512.73", grossProfit: "171.27", grossMargin: "25.04" },
  newCredit: [
    { id: SI_ID, code: "SI-2026-000003", customerName: "صيدلية الشفاء", netTotal: "779.76", paidAmount: "0.00", remainingAmount: "779.76" },
  ],
  documents: [
    { type: "SI", id: SI_ID, code: "SI-2026-000003", createdBy: "admin", amount: "779.76" },
    { type: "RV", id: RV_ID, code: "RV-2026-000001", createdBy: "admin", amount: "300.00" },
    { type: "PV", id: "cmxdmshoa004m2qrwddcfd9ej", code: "PV-2026-000001", createdBy: "admin", amount: "1039.00" },
    { type: "PV", id: "cmxdmshpy004u2qrwdiwcthq3", code: "PV-2026-000002", createdBy: "admin", amount: "250.00" },
  ],
};
const COST_TEXTS = ["512.73", "171.27", "25.04"];

// GET /reports/daily → W6-4 with the asked date (today when none) and branch.
async function mockDailyReport(page, { noCost = false } = {}) {
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/reports/daily",
    (route) => {
      const url = new URL(route.request().url());
      const branchId = url.searchParams.get("branchId");
      const branch = [BRANCH, BRANCH_2].find((item) => item.id === branchId) ?? null;
      const profit = noCost ? { netSales: W6_4.profit.netSales } : W6_4.profit;
      const data = { ...W6_4, date: url.searchParams.get("date") ?? todayDay(), branch, profit };
      return route.fulfill({ headers: CORS, json: { message: "Daily report returned successfully", data } });
    },
  );
}

// Records every GET /reports/daily request's params.
function recordRequests(page) {
  const requests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === API_URL && url.pathname === "/reports/daily") requests.push(Object.fromEntries(url.searchParams));
  });
  return requests;
}

async function openDailyReport(page, path, user, options) {
  await openMocked(
    page,
    path,
    async () => {
      await mockGet(page, "/branch", [BRANCH, BRANCH_2]);
      await mockDailyReport(page, options);
    },
    user,
  );
}

function fakeUser(id, permissions) {
  return { id, username: id, branchId: "b1", role: { id: `role-${id}`, name: "دور تجربة", isSuperAdmin: false }, permissions };
}

test("system administrator: today first, the cards / profit / cash / credit / documents, previous / next day, a half-typed date", async ({
  page,
}) => {
  const requests = recordRequests(page);
  const today = todayDay();
  await openAllSidebarGroups(page);
  await openDailyReport(page, "/", FAKE_USER);
  const nav = page.getByRole("navigation");
  // The first item of التقارير.
  await expect(nav.getByRole("link", { name: "التقرير اليومي" })).toBeVisible();
  await nav.getByRole("link", { name: "التقرير اليومي" }).click();
  await expect(page.getByRole("heading", { name: "التقرير اليومي" })).toBeVisible();
  const main = page.locator("main");

  await expect(main.getByRole("region", { name: "بيع آجل" })).toBeVisible();
  expect(requests[0]).toEqual({ date: today });
  await expect(page.getByRole("textbox", { name: "اليوم*" })).toHaveValue(today.split("-").reverse().join("/"));
  await expect(page.getByLabel("الفرع")).toHaveValue("");

  // The 4 cards.
  await expect(main.getByRole("region", { name: "بيع نقدي" })).toContainText("0.00");
  await expect(main.getByRole("region", { name: "بيع نقدي" })).toContainText("0 فاتورة");
  const credit = main.getByRole("region", { name: "بيع آجل" });
  await expect(credit).toContainText("684.00");
  await expect(credit).toContainText("1 فاتورة");
  await expect(credit).toContainText("779.76");
  await expect(credit.getByText("المدفوع منه")).toBeVisible();
  await expect(credit.locator("p").filter({ hasText: "المدفوع منه" })).toContainText("0.00");
  await expect(main.getByRole("region", { name: "مرتجعات البيع" })).toContainText("0 مرتجع");
  await expect(main.getByRole("region", { name: "صافي المبيعات" })).toContainText("684.00");

  // The profit card (🔒).
  const profit = main.getByRole("region", { name: "الربح" });
  await expect(profit).toContainText("512.73");
  await expect(profit).toContainText("171.27");
  await expect(profit).toContainText("25.04%");
  await expect(profit.locator(".text-green-700").filter({ hasText: "171.27" })).toBeVisible();

  // The cash card: the server's 4 numbers + 3 lines, the entry → the journal entries of its document.
  for (const text of ["9,900.00", "300.00", "1,289.00", "8,911.00"]) {
    await expect(main.getByText(text, { exact: true }).first(), text).toBeVisible();
  }
  await expect(main.getByRole("button", { name: "حركات اليوم (3)" })).toHaveAttribute("aria-expanded", "true");
  await expect(main.getByRole("link", { name: "JE-2026-000011" })).toHaveAttribute(
    "href",
    "/journal-entries?sourceType=RV&sourceCode=RV-2026-000001",
  );
  await expect(main.getByRole("cell", { name: "سند صرف PV-2026-000002 - كهرباء" })).toBeVisible();

  // آجل النهارده → the invoice; مستندات اليوم → each document.
  await expect(main.getByRole("link", { name: "SI-2026-000003" }).first()).toHaveAttribute("href", `/sales-invoices/${SI_ID}`);
  await expect(main.getByRole("link", { name: "RV-2026-000001" })).toHaveAttribute("href", `/receipt-vouchers/${RV_ID}`);
  await expect(main.getByRole("cell", { name: "سند قبض", exact: true })).toBeVisible();

  // The summary: the day + كل الفروع.
  await expect(main.getByText(/· كل الفروع$/)).toBeVisible();

  // اليوم التالي: disabled on today. اليوم السابق → yesterday, then التالي → today again.
  const next = main.getByRole("button", { name: "اليوم التالي" });
  await expect(next).toBeDisabled();
  await expect(next).toHaveAttribute("title", "مفيش أيام بعد النهارده");
  await main.getByRole("button", { name: "اليوم السابق" }).click();
  const yesterday = addDaysToDay(today, -1);
  await expect.poll(() => requests.at(-1)).toEqual({ date: yesterday });
  await expect(page.getByRole("textbox", { name: "اليوم*" })).toHaveValue(yesterday.split("-").reverse().join("/"));
  await expect(main.getByRole("button", { name: "مسح الفلاتر" })).toBeVisible();
  await expect(next).toBeEnabled();
  await next.click();
  await expect.poll(() => requests.at(-1)).toEqual({ date: today });
  await expect(next).toBeDisabled();

  // A half-typed date asks nothing (the last answer stays).
  const count = requests.length;
  await page.getByRole("textbox", { name: "اليوم*" }).fill("01/11/20");
  await page.waitForTimeout(600);
  expect(requests.length).toBe(count);
  await expect(main.getByRole("region", { name: "بيع آجل" })).toBeVisible();
  // Completing it asks that day; مسح الفلاتر → today + كل الفروع.
  await page.getByRole("textbox", { name: "اليوم*" }).fill("30/11/2026");
  await expect.poll(() => requests.at(-1)).toEqual({ date: "2026-11-30" });
  await page.getByLabel("الفرع").selectOption("b2");
  await expect.poll(() => requests.at(-1)).toEqual({ date: "2026-11-30", branchId: "b2" });
  await expect(main.getByText(/· فرع الإسكندرية$/)).toBeVisible();
  await main.getByRole("button", { name: "مسح الفلاتر" }).click();
  await expect.poll(() => requests.at(-1)).toEqual({ date: today });
  await expect(main.getByRole("button", { name: "مسح الفلاتر" })).toHaveCount(0);
});

test("reports.daily without cost.view: no profit card and no cost money", async ({ page }) => {
  const user = fakeUser("e2e-nocost", ["reports.daily", "branches.all"]);
  await openDailyReport(page, "/reports/daily", user, { noCost: true });
  const main = page.locator("main");
  await expect(main.getByRole("region", { name: "صافي المبيعات" })).toContainText("684.00");
  await expect(main.getByRole("region", { name: "الربح" })).toHaveCount(0);
  for (const text of ["مجمل الربح", "نسبة الربح", ...COST_TEXTS, "NaN", "undefined"]) {
    await expect(main.getByText(text), text).toHaveCount(0);
  }
});

test("a scoped user (reports.daily only, branch b1): the branch locked, no branchId sent", async ({ page }) => {
  const requests = recordRequests(page);
  await openDailyReport(page, "/reports/daily", fakeUser("e2e-scoped", ["reports.daily"]), { noCost: true });
  const main = page.locator("main");
  await expect(main.getByRole("region", { name: "بيع آجل" })).toBeVisible();
  const branch = page.getByLabel("الفرع");
  await expect(branch).toBeDisabled();
  await expect(branch.locator("option:checked")).toHaveText("فرع القاهرة");

  await main.getByRole("button", { name: "اليوم السابق" }).click();
  await expect.poll(() => requests.at(-1)?.date).toBe(addDaysToDay(todayDay(), -1));
  for (const params of requests) expect(params).not.toHaveProperty("branchId");
});

test("بياع: no daily report link, and /reports/daily by URL is refused", async ({ page }) => {
  await openAllSidebarGroups(page);
  await openMocked(page, "/", async () => {}, SALES_USER);
  const nav = page.getByRole("navigation");
  await expect(nav.getByRole("link", { name: "الرئيسية" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "التقرير اليومي" })).toHaveCount(0);
  await page.goto("/reports/daily");
  await expect(page.getByRole("heading", { name: NO_PAGE_PERMISSION })).toBeVisible();
});

test("تصدير Excel downloads «التقرير اليومي <today>.xlsx»", async ({ page }) => {
  await openDailyReport(page, "/reports/daily", FAKE_USER);
  await expect(page.getByRole("region", { name: "بيع آجل" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير Excel" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^التقرير اليومي .*\.xlsx$/);
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  await expect(page.getByText("تعذر تصدير الملف، حاول تاني")).toHaveCount(0);
});
