// تقارير الأسطول + كشف حساب الموظف (Week 7, prompt 72), mocked API (no backend needed). Docs:
// ../backend/doc/week7/fleet-reports.txt 1 - 4, week7flow.txt W7-22 … W7-26 (the story's numbers).
// - the "any of these keys" page rule (Node: routes/pagePermissions.js, utils/permissions.js);
// - تكلفة الأسطول: the query (the current month), null → «—», the totals row;
// - التنبيهات: one line per row, red when it ended, a bad «خلال كام يوم» is never sent;
// - مديونية السواقين: «سداد» only for who owes, and it opens a receipt voucher pre-filled (party «موظف» + amount);
// - a user with ONLY reports.fleet opens an employee's statement (and not a customer's).
import { test, expect, API_URL } from "./helpers";
import { BRANCH } from "./fake-records";
import { mockGet, openMocked } from "./permission-fixtures";
import { canOpenPage } from "../src/routes/pagePermissions.js";
import { hasAnyPermission } from "../src/utils/permissions.js";
import { monthStartDay, todayDay } from "../src/utils/dates.js";

const SAID = { id: "e1", code: "EMP-178631", fullName: "سعيد محمود" };
const HASSAN = { id: "e2", code: "EMP-2", fullName: "حسن علي" };
const VAN = { id: "v1", code: "VEH-264588", plateNumber: "ن ص ر 1234", name: "ربع نقل" };
const NEW_VAN = { id: "v2", code: "VEH-2", plateNumber: "ق ل م 55", name: "نص نقل" };

function sessionWith(permissions, branchId = "b1") {
  return {
    id: "e2e-fleet",
    username: "e2e-fleet",
    branchId,
    role: { id: "role-fleet", name: "متابعة الأسطول", isSuperAdmin: false },
    permissions,
  };
}

// Every GET of <pathname>: the query of each call is kept (URLSearchParams).
async function mockReport(page, pathname, data) {
  const queries = [];
  await page.route(
    (url) => url.origin === API_URL && url.pathname === pathname,
    (route) => {
      queries.push(new URL(route.request().url()).searchParams);
      return route.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*" }, json: { message: "ok", data } });
    },
  );
  return queries;
}

const COSTS = {
  filters: { dateFrom: monthStartDay(todayDay()), dateTo: todayDay(), branchId: null, vehicleId: null },
  rows: [
    {
      vehicle: VAN,
      branch: BRANCH,
      driver: SAID,
      fuel: "1040.00",
      maintenance: "450.00",
      licenses: "0.00",
      other: "0.00",
      totalExpenses: "1490.00",
      km: 240,
      liters: "80.00",
      fuelPer100Km: "12.50",
      costPerKm: "6.21",
      netSales: "710.00",
      invoicesCount: 1,
    },
    {
      vehicle: NEW_VAN,
      branch: BRANCH,
      driver: null,
      fuel: "0.00",
      maintenance: "0.00",
      licenses: "300.00",
      other: "0.00",
      totalExpenses: "300.00",
      km: null,
      liters: "0.00",
      fuelPer100Km: null,
      costPerKm: null,
      netSales: "0.00",
      invoicesCount: 0,
    },
  ],
  totals: {
    fuel: "1040.00",
    maintenance: "450.00",
    licenses: "300.00",
    other: "0.00",
    totalExpenses: "1790.00",
    km: 240,
    liters: "80.00",
    fuelPer100Km: "12.50",
    costPerKm: "7.46",
    netSales: "710.00",
    invoicesCount: 1,
  },
};

const ALERTS = {
  filters: { today: "2026-12-07", days: 30, km: 500, branchId: null },
  count: 3,
  rows: [
    {
      kind: "VEHICLE_DOCUMENT",
      vehicle: NEW_VAN,
      driver: null,
      documentType: "INSPECTION",
      documentNumber: "FT-1",
      dueDate: "2026-12-04",
      daysLeft: -3,
      nextServiceKm: null,
      currentOdometer: null,
      kmLeft: null,
      expired: true,
    },
    {
      kind: "VEHICLE_DOCUMENT",
      vehicle: VAN,
      driver: SAID,
      documentType: "INSURANCE",
      documentNumber: "INS-9031",
      dueDate: "2026-12-20",
      daysLeft: 13,
      nextServiceKm: null,
      currentOdometer: null,
      kmLeft: null,
      expired: false,
    },
    {
      kind: "MAINTENANCE_KM",
      vehicle: VAN,
      driver: SAID,
      documentType: null,
      documentNumber: null,
      dueDate: null,
      daysLeft: null,
      nextServiceKm: 50500,
      currentOdometer: 50240,
      kmLeft: 260,
      expired: false,
    },
  ],
};

const DRIVERS = {
  filters: { asOf: todayDay(), branchId: null },
  rows: [
    { employee: HASSAN, branch: BRANCH, balance: "-5.00" },
    { employee: SAID, branch: BRANCH, balance: "20.68" },
  ],
  total: "15.68",
};

test("any of these keys: an employee statement opens with reports.accounts OR reports.fleet (Node)", () => {
  const fleetOnly = sessionWith(["reports.fleet"]);
  const accountsOnly = sessionWith(["reports.accounts"]);
  const neither = sessionWith(["vehicles.view"]);
  expect(hasAnyPermission(fleetOnly, ["reports.accounts", "reports.fleet"])).toBe(true);
  expect(hasAnyPermission(neither, ["reports.accounts", "reports.fleet"])).toBe(false);
  expect(canOpenPage(fleetOnly, "/employees/e1/statement")).toBe(true);
  expect(canOpenPage(accountsOnly, "/employees/e1/statement")).toBe(true);
  expect(canOpenPage(neither, "/employees/e1/statement")).toBe(false);
  // The other statements keep their ONE key.
  expect(canOpenPage(fleetOnly, "/customers/c1/statement")).toBe(false);
  expect(canOpenPage(fleetOnly, "/reports/fleet")).toBe(true);
  expect(canOpenPage(accountsOnly, "/reports/fleet")).toBe(false);
});

test("تكلفة الأسطول: the current month asked, null → «—», the server's totals row", async ({ page }) => {
  let queries;
  await openMocked(page, "/reports/fleet", async () => {
    await mockGet(page, "/branch", [BRANCH]);
    await mockGet(page, "/vehicles", [{ ...VAN, branchId: "b1" }, { ...NEW_VAN, branchId: "b1" }]);
    queries = await mockReport(page, "/reports/fleet-costs", COSTS);
  });
  await expect(page.getByRole("tab", { name: "تكلفة الأسطول", selected: true })).toBeVisible();
  const table = page.locator("main table:visible");
  await expect(table.locator("tbody tr")).toHaveCount(3);
  expect(queries.at(-1).get("dateFrom")).toBe(monthStartDay(todayDay()));
  expect(queries.at(-1).get("dateTo")).toBe(todayDay());

  const said = table.locator("tbody tr").nth(0);
  await expect(said).toContainText("ن ص ر 1234");
  await expect(said).toContainText("12.50");
  await expect(said).toContainText("6.21");
  await expect(said).toContainText("1,490.00");
  const newVan = table.locator("tbody tr").nth(1);
  await expect(newVan).toContainText("بدون سواق");
  await expect(newVan.getByText("—", { exact: true })).toHaveCount(3); // km, لتر / 100 كم, تكلفة الكيلو
  const total = table.locator("tbody tr").nth(2);
  await expect(total).toContainText("الإجمالي");
  await expect(total).toContainText("1,790.00");
  await expect(total).toContainText("7.46");
});

test("التنبيهات: one line per row (red when it ended), a bad number is never sent", async ({ page }) => {
  let queries;
  await openMocked(page, "/reports/fleet?tab=alerts", async () => {
    await mockGet(page, "/branch", [BRANCH]);
    queries = await mockReport(page, "/reports/fleet-alerts", ALERTS);
  });
  const main = page.getByRole("main");
  const lines = main.locator("ul li");
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(0)).toContainText("الفحص الفني بيخلص 04/12/2026 (خلص من 3 أيام)");
  await expect(lines.nth(0)).toHaveClass(/text-red-700/);
  await expect(lines.nth(1)).toContainText("التأمين بيخلص 20/12/2026 (باقي 13 يوم)");
  await expect(lines.nth(1)).toHaveClass(/text-amber-800/);
  await expect(lines.nth(2)).toContainText("الصيانة عند 50,500 كم (باقي 260 كم)");
  // A row opens the vehicle's page.
  await expect(lines.nth(1).getByRole("link")).toHaveAttribute("href", "/vehicles/v1");
  expect(queries.at(-1).get("days")).toBe("30");
  expect(queries.at(-1).get("km")).toBe("500");

  const asked = queries.length;
  await main.getByLabel("خلال كام يوم").fill("0");
  await expect(main.getByText("اكتب رقم صحيح أكبر من صفر")).toBeVisible();
  await page.waitForTimeout(600);
  expect(queries.length, "an invalid number is not sent").toBe(asked);
  await main.getByLabel("خلال كام يوم").fill("60");
  await expect.poll(() => queries.at(-1).get("days")).toBe("60");
});

test("مديونية السواقين: «سداد» only for who owes → a receipt voucher with «موظف» + the amount", async ({ page }) => {
  await openMocked(page, "/reports/fleet?tab=drivers", async () => {
    await mockGet(page, "/branch", [{ ...BRANCH, cashAccountId: null }]);
    await mockReport(page, "/reports/fleet-drivers", DRIVERS);
    // The receipt voucher form's lists.
    await mockGet(page, "/accounts/cash", [{ id: "acc-1101", code: "1101", name: "الخزنة الرئيسية", parentId: "acc-11", isCash: true }]);
    await mockGet(page, "/accounts", []);
    await mockGet(page, "/customer", []);
    await mockGet(page, "/supplier", []);
    await mockGet(page, "/employees", [
      { ...SAID, branchId: "b1" },
      { ...HASSAN, branchId: "b1" },
    ]);
  });
  const table = page.locator("main table:visible");
  await expect(table.locator("tbody tr")).toHaveCount(3);
  const hassan = table.locator("tbody tr").nth(0);
  const said = table.locator("tbody tr").nth(1);
  await expect(hassan).toContainText("دائن");
  await expect(hassan.getByRole("link", { name: "سداد" })).toHaveCount(0);
  await expect(said).toContainText("مدين");
  await expect(said.getByRole("link", { name: "سعيد محمود" })).toHaveAttribute("href", "/employees/e1/statement");
  await expect(table.locator("tbody tr").nth(2)).toContainText("15.68");

  await said.getByRole("link", { name: "سداد" }).click();
  await expect(page).toHaveURL(/\/receipt-vouchers\/new\?employee=e1&amount=20\.68$/);
  await expect(page.getByRole("radio", { name: /^موظف/ })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "الموظف" })).toHaveValue(/سعيد محمود/);
  await expect(page.getByLabel("المبلغ")).toHaveValue("20.68");
});

test("a user with ONLY reports.fleet opens an employee's statement", async ({ page }) => {
  await openMocked(
    page,
    "/employees/e1/statement",
    async () => {
      await mockGet(page, "/employees/e1/statement", {
        employee: SAID,
        openingBalance: "0.00",
        lines: [
          {
            date: "2026-12-07T00:00:00.000Z",
            entryId: "je28",
            entryCode: "JE-2026-000028",
            sourceType: "VD",
            sourceId: "d1",
            sourceCode: "VD-2026-000001",
            description: "عجز نقدية",
            debit: "10.00",
            credit: "0.00",
            balance: "10.00",
          },
          {
            date: "2026-12-07T00:00:00.000Z",
            entryId: "je28",
            entryCode: "JE-2026-000028",
            sourceType: "VD",
            sourceId: "d1",
            sourceCode: "VD-2026-000001",
            description: "عجز بضاعة",
            debit: "10.68",
            credit: "0.00",
            balance: "20.68",
          },
        ],
        totalDebit: "20.68",
        totalCredit: "0.00",
        closingBalance: "20.68",
      });
    },
    sessionWith(["reports.fleet"]),
  );
  await expect(page.getByRole("heading", { level: 1, name: /كشف حساب موظف: سعيد محمود/ })).toBeVisible();
  await expect(page.locator("main table:visible tbody tr").filter({ hasText: "عجز بضاعة" })).toContainText("20.68");
  // Its document = the vehicle day (no vehicle-days.view here: plain text).
  await expect(page.getByRole("main").getByText("VD-2026-000001").first()).toBeVisible();
});
