// تقارير الهالك والصيانة (/reports/service, Week 8): mocked (TEMPORARY testing rule: the risky part = the server's
// numbers shown as sent, the totals row from data.totals, the cost only when the server sent it, the dates needed by
// the scrap rate). Docs: ../backend/doc/week8/service-reports.txt, week8flow W8-19 / W8-20.
import { test, expect } from "./helpers";
import { BRANCH } from "./fake-records";
import { ACCOUNTANT_USER, mockGet, openMocked } from "./permission-fixtures";

const SCRAP_ROWS = [
  { productId: "p1", code: "PRD-000001", name: "فرشة", unitName: "قطعة", soldQty: "48", damagedReturnQty: "0", scrapQty: "2", scrapRate: "4.17", maintenanceCount: 0, warrantyCount: 0, totalCost: "21.36" },
  { productId: "p2", code: "PRD-000002", name: "فرشة كهربائية", unitName: "قطعة", soldQty: "2", damagedReturnQty: "1", scrapQty: "1", scrapRate: "50.00", maintenanceCount: 2, warrantyCount: 1, totalCost: "400.00" },
  { productId: "p3", code: "PRD-000003", name: "معجون نعناع", unitName: "قطعة", soldQty: "0", damagedReturnQty: "0", scrapQty: "0", scrapRate: null, maintenanceCount: 0, warrantyCount: 0, totalCost: "0.00" },
];
const SCRAP_TOTALS = { soldQty: "50", damagedReturnQty: "1", scrapQty: "3", scrapRate: "6.00", maintenanceCount: 2, warrantyCount: 1, totalCost: "421.36" };

function scrapAnswer({ withCost }) {
  // Without cost.view the server leaves totalCost OUT (absent, not null).
  const strip = (row) => (withCost ? row : Object.fromEntries(Object.entries(row).filter(([key]) => key !== "totalCost")));
  return {
    rows: SCRAP_ROWS.map(strip),
    totals: strip(SCRAP_TOTALS),
    byReason: [
      { reason: "BROKEN", quantity: "2", totalCost: "21.36" },
      { reason: "DEFECT", quantity: "1", totalCost: "400.00" },
    ].map(strip),
    bySupplier: [],
  };
}

function maintenanceAnswer({ withCost }) {
  return {
    received: 2,
    delivered: 2,
    cancelled: 0,
    underWarranty: 1,
    byStatus: { RECEIVED: 1, IN_REPAIR: 0, READY: 0, DELIVERED: 2, CANCELLED: 0 },
    byResult: { REPAIRED: 1, REPLACED: 1, SCRAPPED: 0, RETURNED_TO_SUPPLIER: 0, NO_FAULT: 0 },
    open: [
      {
        id: "mo3",
        code: "MO-2026-000003",
        customer: { id: "c1", code: "CUS-1", name: "صيدلية الشفاء" },
        product: { id: "p2", code: "PRD-000002", name: "فرشة كهربائية" },
        status: "RECEIVED",
        receivedDate: "2026-12-02",
        expectedDate: "2026-12-05",
        daysOpen: 5,
        late: true,
      },
    ],
    avgDaysToDeliver: "0.00",
    warranty: withCost ? { orders: 1, totalCost: "400.00" } : { orders: 1 },
    chargedNet: "150.00",
  };
}

async function openReport(page, path, { withCost = true, user } = {}) {
  const requests = [];
  await openMocked(
    page,
    path,
    async () => {
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/categories", []);
      await mockGet(page, "/products", []);
      await mockGet(page, "/supplier", []);
      await mockGet(page, "/employees", []);
      await page.route(
        (url) => url.pathname === "/reports/scrap-rate" || url.pathname === "/reports/maintenance",
        (route) => {
          const url = new URL(route.request().url());
          requests.push(url);
          const data = url.pathname === "/reports/scrap-rate" ? scrapAnswer({ withCost }) : maintenanceAnswer({ withCost });
          return route.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*" }, json: { message: "ok", data } });
        },
      );
    },
    user,
  );
  await expect(page.getByRole("heading", { level: 1, name: "تقارير الهالك والصيانة" })).toBeVisible();
  return requests;
}

test("نسبة الهالك: the server's rows + «الإجمالي» from totals, «—» when nothing sold, the cost column", async ({ page }) => {
  const requests = await openReport(page, "/reports/service");
  const table = page.locator("main table:visible").first();
  await expect(table.locator("tbody tr")).toHaveCount(4);
  await expect(table.locator("tbody tr").nth(1)).toContainText("50.00 %");
  await expect(table.locator("tbody tr").nth(2)).toContainText("—");
  const total = table.locator("tbody tr").last();
  await expect(total).toContainText("الإجمالي");
  // The server's totals as sent (never summed here: 6.00 / 421.36).
  await expect(total).toContainText("6.00 %");
  await expect(total).toContainText("421.36");
  await expect(page.getByRole("columnheader", { name: "التكلفة", exact: true }).first()).toBeVisible();
  // «حسب السبب» with the labels; «حسب المورد» empty.
  await expect(page.getByText("عيب صناعة")).toBeVisible();
  await expect(page.getByText("مفيش هالك عليه مورد مسؤول في الفترة دي")).toBeVisible();
  // Both dates always sent (the current month to start), no empty filter.
  const last = requests.at(-1);
  expect(last.searchParams.get("dateFrom")).toMatch(/^\d{4}-\d{2}-01$/);
  expect(last.searchParams.get("dateTo")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect([...last.searchParams.keys()].sort()).toEqual(["dateFrom", "dateTo"]);

  // A cleared date → nothing asked, the amber note.
  const count = requests.length;
  await page.getByLabel("من تاريخ").fill("");
  await expect(page.getByText("اختار الفترة (من / إلى) الأول: التقرير ده محتاج التاريخين")).toBeVisible();
  expect(requests.length).toBe(count);
});

test("نسبة الهالك without the cost keys (no cost.view in the answer): no «التكلفة» column anywhere", async ({ page }) => {
  await openReport(page, "/reports/service", { withCost: false });
  await expect(page.locator("main table:visible").first().locator("tbody tr")).toHaveCount(4);
  await expect(page.getByRole("columnheader", { name: "التكلفة", exact: true })).toHaveCount(0);
  await expect(page.getByText("تكلفة الهالك")).toHaveCount(0);
});

test("تقرير الصيانة: the cards, «تكلفة الضمان» only when sent, the open orders (link + «متأخر»)", async ({ page }) => {
  await openReport(page, "/reports/service?tab=maintenance", { user: ACCOUNTANT_USER });
  await expect(page.getByText("أجرة اتحصلت")).toBeVisible();
  await expect(page.getByText("150.00")).toBeVisible();
  await expect(page.getByText("تكلفة الضمان")).toBeVisible();
  await expect(page.getByText("400.00")).toBeVisible();
  const open = page.getByRole("link", { name: "MO-2026-000003" });
  await expect(open).toHaveAttribute("href", "/maintenance-orders/mo3");
  await expect(page.getByText("متأخر", { exact: true })).toBeVisible();

  await openReport(page, "/reports/service?tab=maintenance", { withCost: false, user: ACCOUNTANT_USER });
  await expect(page.getByText("أجرة اتحصلت")).toBeVisible();
  await expect(page.getByText("تكلفة الضمان")).toHaveCount(0);
});
