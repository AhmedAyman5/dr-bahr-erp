// Week 6 Dashboard (لوحة المتابعة on the home page "/"). All mocked (no backend): fake sessions + the W6-16 / W6-17
// answers of ../backend/doc/week6/dashboard.txt, moved to TODAY (the page asks date=today first). Who sees what: every
// block only when its key is in the answer; GET /system/status ONLY for backup.manage; no dashboard.view → the old
// welcome card and no GET /dashboard.
import { test, expect, FAKE_USER, API_URL, typedDate } from "./helpers";
import { CORS, SYSTEM_STATUS_OK, emptyDashboard, mockGet, openMocked } from "./permission-fixtures";
import { BRANCH } from "./fake-records";
import { addDaysToDay, todayDay } from "../src/utils/dates.js";

const BRANCH_2 = { id: "b2", code: "branch-2", name: "فرع الإسكندرية" };
const TODAY = todayDay();

// The 30 chart points of W6-16, ending today: 684.00 four days ago and yesterday, 342.00 today.
function w6Chart() {
  return emptyDashboard().salesChart.map((point, index) => {
    if (index === 25 || index === 28) return { ...point, netSales: "684.00" };
    if (index === 29) return { ...point, netSales: "342.00" };
    return point;
  });
}

// W6-16 (the system administrator, every block).
function w6_16(date = TODAY) {
  return {
    ...emptyDashboard(date),
    today: { invoicesCount: 1, netSales: "342.00", totalWithTax: "389.88", returnsAmount: "0.00" },
    month: { from: `${date.slice(0, 8)}01`, to: date, netSales: "342.00" },
    topProducts: [{ productId: "p1", name: "فرشة", quantity: "24", netSales: "342.00" }],
    salesChart: w6Chart(),
    profit: { today: { grossProfit: "85.64" }, month: { grossProfit: "85.64" } },
    money: {
      cash: [{ accountId: "acc-1101", code: "1101", name: "الخزنة الرئيسية", balance: "9300.88" }],
      cashTotal: "9300.88",
      receivables: "859.52",
      payables: "0.00",
    },
    lowStock: {
      count: 2,
      items: [
        { productName: "فرشة", warehouseName: "مخزن مدينة نصر", quantity: "24", reorderLimit: "80", shortage: "56" },
        { productName: "فرشة", warehouseName: "مخزن المعادي", quantity: "73", reorderLimit: "80", shortage: "7" },
      ],
    },
  };
}

// W6-17 (a scoped بياع of b1): zeros, no profit, no money, lowStock 1.
function w6_17() {
  return {
    ...emptyDashboard(),
    branch: BRANCH,
    lowStock: {
      count: 1,
      items: [{ productName: "فرشة", warehouseName: "مخزن مدينة نصر", quantity: "24", reorderLimit: "80", shortage: "56" }],
    },
  };
}

const SCOPED_DASHBOARD_ONLY = {
  id: "e2e-dash",
  username: "e2e-dash",
  branchId: "b1",
  role: { id: "role-dash", name: "لوحة فقط", isSuperAdmin: false },
  permissions: ["dashboard.view"],
};
const NO_DASHBOARD = { ...SCOPED_DASHBOARD_ONLY, id: "e2e-nodash", username: "e2e-nodash", permissions: ["products.view"] };

// GET /dashboard → answer(url) + every asked URL; GET /system/status → status + a call counter.
async function mockDashboard(page, answer, status = SYSTEM_STATUS_OK) {
  const calls = { dashboard: [], status: 0 };
  await mockGet(page, "/branch", [BRANCH, BRANCH_2]);
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/dashboard",
    (route) => {
      const url = new URL(route.request().url());
      calls.dashboard.push(url);
      return route.fulfill({ status: 200, headers: CORS, json: { message: "ok", data: answer(url) } });
    },
  );
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/system/status",
    (route) => {
      calls.status += 1;
      return route.fulfill({ status: 200, headers: CORS, json: { message: "ok", data: status } });
    },
  );
  return calls;
}

test("system administrator: every block, date = today, no branchId, the backup warning", async ({ page }) => {
  let calls;
  await openMocked(
    page,
    "/",
    async () => {
      calls = await mockDashboard(page, (url) => w6_16(url.searchParams.get("date")), {
        ...SYSTEM_STATUS_OK,
        backupWarning: true,
      });
    },
    FAKE_USER,
  );
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "الرئيسية" })).toBeVisible();
  await expect(main.getByText("لوحة المتابعة: مبيعات النهارده والشهر وأهم الأرقام")).toBeVisible();

  // The request: date = today, no branchId.
  const todayCard = main.getByRole("region", { name: "مبيعات النهارده", exact: true });
  await expect(todayCard).toContainText("342.00");
  const first = calls.dashboard[0];
  expect(first.searchParams.get("date")).toBe(TODAY);
  expect(first.searchParams.has("branchId")).toBe(false);

  // The KPI row.
  await expect(todayCard).toContainText("1 فاتورة · بالضريبة 389.88");
  await expect(todayCard).not.toContainText("مرتجعات");
  await expect(main.getByRole("region", { name: "مبيعات الشهر", exact: true })).toContainText("342.00");
  const profit = main.getByRole("region", { name: "مجمل الربح", exact: true });
  await expect(profit).toContainText("85.64");
  await expect(profit.locator(".text-2xl")).toHaveClass(/text-green-700/);
  await expect(main.getByRole("region", { name: "الخزن", exact: true })).toContainText("9,300.88");

  // The chart: 30 days (a tooltip each), the selected day's tooltip, the largest day.
  const chart = main.getByRole("img");
  await expect(chart.locator("title")).toHaveCount(30);
  await expect(chart.locator("title").last()).toHaveText(`${typedDate(TODAY)}: 342.00`);
  await expect(main.getByRole("region", { name: "المبيعات آخر 30 يوم" })).toContainText("684.00");

  // Top products, money, low stock.
  const top = main.getByRole("region", { name: "أكتر الأصناف مبيعًا في الشهر" });
  await expect(top.getByRole("row", { name: /فرشة/ })).toContainText("24");
  await expect(top.getByRole("row", { name: /فرشة/ })).toContainText("342.00");
  await expect(top.getByRole("link", { name: "تقرير المبيعات" })).toHaveAttribute("href", "/reports/sales");
  const money = main.getByRole("region", { name: "الخزن والفلوس" });
  await expect(money.getByText("الخزنة الرئيسية")).toBeVisible();
  await expect(money).toContainText("إجمالي الخزن9,300.88");
  await expect(money).toContainText("لينا عند العملاء859.52");
  await expect(money).toContainText("علينا للموردين0.00");
  const low = main.getByRole("region", { name: "حد الطلب", exact: true });
  await expect(low.getByText("2 صنف وصل لحد الطلب")).toBeVisible();
  await expect(low.getByRole("row")).toHaveCount(3);
  await expect(low.getByText("56")).toHaveClass(/text-amber-700/);
  await expect(low.getByRole("link", { name: "حد الطلب" })).toHaveAttribute("href", "/reports/stock?tab=reorder");

  // The red backup bar (GET /system/status was called) + its link.
  await expect(main.getByText("⚠ آخر نسخة احتياطية قديمة أو فشلت.")).toBeVisible();
  await expect(main.getByRole("link", { name: "افتح شاشة النسخ الاحتياطي" })).toHaveAttribute("href", "/backups");
  expect(calls.status).toBeGreaterThan(0);

  // A branch → asked with branchId; "مسح الفلاتر" → every branch again.
  await main.getByLabel("الفرع").selectOption("b2");
  await expect.poll(() => calls.dashboard.at(-1).searchParams.get("branchId")).toBe("b2");
  await main.getByRole("button", { name: "مسح الفلاتر" }).click();
  await expect.poll(() => calls.dashboard.at(-1).searchParams.has("branchId")).toBe(false);
});

test("backupWarning false → no red bar", async ({ page }) => {
  let calls;
  await openMocked(page, "/", async () => {
    calls = await mockDashboard(page, () => w6_16());
  });
  const main = page.getByRole("main");
  await expect(main.getByRole("region", { name: "مبيعات النهارده", exact: true })).toContainText("342.00");
  await expect.poll(() => calls.status).toBeGreaterThan(0);
  await expect(main.getByText("⚠ آخر نسخة احتياطية قديمة أو فشلت.")).toHaveCount(0);
});

test("a scoped user with dashboard.view only: no profit / money, branch locked, no branchId, no status call", async ({
  page,
}) => {
  let calls;
  await openMocked(
    page,
    "/",
    async () => {
      calls = await mockDashboard(page, () => w6_17());
    },
    SCOPED_DASHBOARD_ONLY,
  );
  const main = page.getByRole("main");
  await expect(main.getByRole("region", { name: "مبيعات النهارده", exact: true })).toContainText("0.00");
  await expect(main.getByText(/· فرع القاهرة$/)).toBeVisible();

  await expect(main.getByRole("region", { name: "مجمل الربح", exact: true })).toHaveCount(0);
  await expect(main.getByRole("region", { name: "الخزن", exact: true })).toHaveCount(0);
  await expect(main.getByRole("region", { name: "الخزن والفلوس" })).toHaveCount(0);
  await expect(main.getByRole("region", { name: "حد الطلب", exact: true }).getByText("1 صنف وصل لحد الطلب")).toBeVisible();
  // Links to pages he may not open are not drawn.
  await expect(main.getByRole("link", { name: "تقرير المبيعات" })).toHaveCount(0);
  await expect(main.getByRole("link", { name: "حد الطلب" })).toHaveCount(0);
  await expect(main.getByText("مفيش مبيعات الشهر ده")).toBeVisible();

  await expect(main.getByLabel("الفرع")).toBeDisabled();
  expect(calls.dashboard.every((url) => !url.searchParams.has("branchId"))).toBe(true);
  expect(calls.status).toBe(0);
});

test("no dashboard.view → the welcome card, GET /dashboard never called", async ({ page }) => {
  let calls;
  await openMocked(
    page,
    "/",
    async () => {
      calls = await mockDashboard(page, () => w6_16());
    },
    NO_DASHBOARD,
  );
  const main = page.getByRole("main");
  await expect(main.getByText("نظرة عامة على البرنامج")).toBeVisible();
  await expect(main.getByText("مرحباً، e2e-nodash")).toBeVisible();
  await expect(main.getByRole("textbox", { name: "اليوم*" })).toHaveCount(0);
  expect(calls.dashboard).toHaveLength(0);
  expect(calls.status).toBe(0);
});

test("every chart day zero → the gray text instead of the bars", async ({ page }) => {
  await openMocked(page, "/", async () => {
    await mockDashboard(page, (url) => emptyDashboard(url.searchParams.get("date")));
  });
  const chart = page.getByRole("main").getByRole("region", { name: "المبيعات آخر 30 يوم" });
  await expect(chart.getByText("مفيش مبيعات في آخر 30 يوم")).toBeVisible();
  await expect(chart.getByRole("img")).toHaveCount(0);
  // A past day: the cards name it.
  await page.getByRole("main").getByRole("textbox", { name: "اليوم*" }).fill(typedDate(addDaysToDay(TODAY, -3)));
  await expect(page.getByRole("main").getByRole("region", { name: /^مبيعات يوم / })).toBeVisible();
});
