// Week 6 reports on the REAL API (read only: nothing is written). The mocked specs check every screen detail with the
// doc's story numbers; here the database is NOT empty (demo data + old e2e documents), so no story number is asserted:
//   1. the reports AGREE with each other (week6flow §1.1 decision 5: the document reports = the journal):
//      sales netSales = 4101 + 4102 (credit balances), totalCost = 5101, taxValue = 2102; purchases taxValue = 1105;
//      VAT (no dates) outputTax = 2102, inputTax = 1105; income statement (1 January → today) netProfit = balance sheet
//      currentYearProfit; every balance sheet account = its trial balance (dateTo today) balance; stock value total =
//      GET /accounts/integrity INVENTORY_VALUE total stockValue; aging rows = GET /customer/:id balance; Week 7: the
//      fleet drivers total = 1107 in the trial balance;
//   2. each screen shows the numbers of ITS OWN answer (waitForResponse), formatted with formatMoney (no frontend math).
// RACE: other specs post / cancel documents at the same moment. Every cross-check reads BOTH sides in one step inside
// expect(…).toPass(): a post landing between two GETs makes one attempt fail, the next attempt reads both again. A
// mismatch that stays for the whole timeout is real (a backend bug). The screen checks compare the screen with the
// page's own answer, so they never race.
import { test, expect, setSession, isApiUp, apiLogin, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { formatCount, formatMoney, formatNumber } from "../src/utils/format.js";
import { monthStartDay, todayDay } from "../src/utils/dates.js";

const TODAY = todayDay();
const YEAR_START = `${TODAY.slice(0, 4)}-01-01`;
// Read both sides again after a parallel post: a few quick attempts, then a real failure.
const AGREE = { intervals: [500, 1000, 2000, 3000], timeout: 20_000 };

// Money string → integer cents (no float sums).
const cents = (value) => Math.round(Number(value) * 100);

let admin;

async function apiGet(request, path, params = {}) {
  const response = await request.get(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${admin.access_token}` },
    params,
  });
  expect(response.ok(), `GET ${path} answered ${response.status()}`).toBeTruthy();
  return (await response.json()).data;
}

// An account's balance in the trial balance, signed like the reports: ASSET / EXPENSE debit − credit, the others
// credit − debit (accounting-reports.txt). An account missing from the trial balance (no line) = 0.
function trialBalanceOf(trialBalance, code) {
  const row = trialBalance.accounts.find((account) => account.code === code);
  if (!row) return 0;
  const debitSide = cents(row.balanceDebit) - cents(row.balanceCredit);
  return ["ASSET", "EXPENSE"].includes(row.type) ? debitSide : -debitSide;
}

// The page's own answer of GET <pathname> (optionally: params it must carry). Start it BEFORE the action.
function pageAnswer(page, pathname, params = {}) {
  return page
    .waitForResponse((res) => {
      const url = new URL(res.url());
      if (url.origin !== API_URL || url.pathname !== pathname || res.request().method() !== "GET") return false;
      return Object.entries(params).every(([key, value]) => url.searchParams.get(key) === value);
    })
    .then(async (res) => {
      expect(res.ok(), `the page's GET ${pathname} answered ${res.status()}`).toBeTruthy();
      return (await res.json()).data;
    });
}

const main = (page) => page.locator("main");
const rowOf = (page, text) => main(page).getByRole("row").filter({ hasText: text });
const totalRow = (page) =>
  main(page)
    .getByRole("row")
    .filter({ has: page.getByRole("cell", { name: "الإجمالي", exact: true }) });

test.describe("with backend: the reports agree, the screens show the server's numbers", () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    admin = await apiLogin(request);
    await setSession(page, admin.access_token, admin.user);
  });

  test("sales / purchases / VAT (no dates) = the trial balance: 4101 + 4102, 5101, 2102, 1105", async ({ page, request }) => {
    await expect(async () => {
      const [sales, purchases, vat, trialBalance] = await Promise.all([
        apiGet(request, "/reports/sales", { groupBy: "branch" }),
        apiGet(request, "/reports/purchases", { groupBy: "branch" }),
        apiGet(request, "/reports/vat"),
        apiGet(request, "/accounts/trial-balance"),
      ]);
      const tb = (code) => trialBalanceOf(trialBalance, code);
      expect(cents(sales.totals.netSales), "netSales = 4101 + 4102").toBe(tb("4101") + tb("4102"));
      expect(cents(sales.totals.totalCost), "totalCost = 5101").toBe(tb("5101"));
      expect(cents(sales.totals.taxValue), "sales taxValue = 2102").toBe(tb("2102"));
      expect(cents(purchases.totals.taxValue), "purchases taxValue = 1105").toBe(tb("1105"));
      expect(cents(vat.outputTax), "VAT outputTax = 2102").toBe(tb("2102"));
      expect(cents(vat.inputTax), "VAT inputTax = 1105").toBe(tb("1105"));
      expect(vat.matchesLedger, "VAT matchesLedger (no dates)").toBe(true);
    }).toPass(AGREE);

    // The screen (a period from 2000 to today: every document so far) = its own answer, total row + summary.
    await page.goto("/reports/sales");
    await expect(page.getByRole("heading", { level: 1, name: "تقرير المبيعات" })).toBeVisible();
    const answer = pageAnswer(page, "/reports/sales", { dateFrom: "2000-01-01", dateTo: TODAY });
    await page.getByLabel("من تاريخ").fill("01/01/2000");
    const data = await answer;
    test.skip(data.rows.length === 0, "No posted sales invoice up to today (run npm run seed:demo)");
    const total = totalRow(page);
    for (const key of ["salesAmount", "netSales", "taxValue", "totalCost", "grossProfit"]) {
      await expect(total.getByText(formatMoney(data.totals[key]), { exact: true }).first(), key).toBeVisible();
    }
    await expect(main(page).getByText(/^صافي المبيعات/)).toContainText(formatMoney(data.totals.netSales));
  });

  test("income statement (1 January → today) netProfit = balance sheet currentYearProfit; every account = the trial balance", async ({
    page,
    request,
  }) => {
    await expect(async () => {
      const [income, balance, trialBalance] = await Promise.all([
        apiGet(request, "/reports/income-statement", { dateFrom: YEAR_START, dateTo: TODAY }),
        apiGet(request, "/reports/balance-sheet", { asOf: TODAY }),
        apiGet(request, "/accounts/trial-balance", { dateTo: TODAY }),
      ]);
      expect(balance.balanced, "the balance sheet is balanced").toBe(true);
      expect(cents(balance.totalLiabilitiesAndEquity)).toBe(cents(balance.assets.total));
      expect(cents(income.netProfit), "netProfit = currentYearProfit").toBe(cents(balance.equity.currentYearProfit));
      for (const section of [balance.assets, balance.liabilities, balance.equity]) {
        for (const account of section.accounts) {
          expect(cents(account.amount), `${account.code} ${account.name}`).toBe(trialBalanceOf(trialBalance, account.code));
        }
      }
      // The income statement's accounts are the trial balance's too (this year only: not compared here); the equity's
      // two profit rows together = every REVENUE − every EXPENSE balance up to today.
      const profitAll = trialBalance.accounts
        .filter((account) => ["REVENUE", "EXPENSE"].includes(account.type))
        .reduce((sum, account) => sum + (account.type === "REVENUE" ? 1 : -1) * trialBalanceOf(trialBalance, account.code), 0);
      expect(cents(balance.equity.retainedEarnings) + cents(balance.equity.currentYearProfit)).toBe(profitAll);
    }).toPass(AGREE);

    // قائمة الدخل: "من أول السنة" → the result row = its own answer.
    await page.goto("/reports/income-statement");
    await expect(page.getByRole("heading", { level: 1, name: "قائمة الدخل" })).toBeVisible();
    const answer = pageAnswer(page, "/reports/income-statement", { dateFrom: YEAR_START, dateTo: TODAY });
    await page.getByRole("button", { name: "من أول السنة" }).click();
    const income = await answer;
    const resultLabel = Number(income.netProfit) < 0 ? "صافي الخسارة" : "صافي الربح";
    await expect(rowOf(page, resultLabel)).toContainText(formatMoney(income.netProfit));
    await expect(rowOf(page, "إجمالي الإيرادات")).toContainText(formatMoney(income.revenue.total));
    await expect(rowOf(page, "مجمل الربح")).toContainText(formatMoney(income.grossIncome));

    // الميزانية (today): totals + the two profit rows + the balanced line = its own answer.
    const balanceAnswer = pageAnswer(page, "/reports/balance-sheet", { asOf: TODAY });
    await page.goto("/reports/balance-sheet");
    const balance = await balanceAnswer;
    await expect(page.getByRole("heading", { level: 1, name: "الميزانية" })).toBeVisible();
    await expect(rowOf(page, "إجمالي الأصول")).toContainText(formatMoney(balance.assets.total));
    await expect(rowOf(page, "ربح السنة الحالية")).toContainText(formatMoney(balance.equity.currentYearProfit));
    await expect(rowOf(page, "أرباح مرحلة (السنين اللي فاتت)")).toContainText(formatMoney(balance.equity.retainedEarnings));
    await expect(rowOf(page, "إجمالي الخصوم وحقوق الملكية")).toContainText(formatMoney(balance.totalLiabilitiesAndEquity));
    await expect(main(page).getByText(/^الميزانية متوازنة ✓/)).toContainText(formatMoney(balance.assets.total));
  });

  test("VAT this month: the cards and the matchesLedger warning as the page's answer says", async ({ page }) => {
    const answer = pageAnswer(page, "/reports/vat", { dateFrom: monthStartDay(TODAY), dateTo: TODAY });
    await page.goto("/reports/vat");
    const vat = await answer;
    await expect(page.getByRole("heading", { level: 1, name: "تقرير الضريبة" })).toBeVisible();
    const cards = {
      "ضريبة المبيعات (مخرجات)": vat.outputTax,
      "ضريبة المشتريات (مدخلات)": vat.inputTax,
      "صافي الضريبة": vat.netVat,
      "المبيعات الخاضعة": vat.taxableSales,
      "المشتريات الخاضعة": vat.taxablePurchases,
      "المبيعات المعفاة": vat.exemptSales,
      "المشتريات المعفاة": vat.exemptPurchases,
    };
    for (const [name, value] of Object.entries(cards)) {
      await expect(page.getByRole("region", { name }), name).toContainText(formatMoney(value));
    }
    // Shown as the page shows it: the local data decides (no "true" asserted on a shared database).
    await expect(main(page).getByText(/^الضريبة في المستندات مش مطابقة للقيود/)).toHaveCount(vat.matchesLedger ? 0 : 1);
    if (vat.documents.length > 0) {
      await expect(rowOf(page, vat.documents[0].code).first()).toContainText(formatMoney(vat.documents[0].taxValue));
    }
  });

  test("stock value total = GET /accounts/integrity INVENTORY_VALUE stockValue (total + every warehouse)", async ({
    page,
    request,
  }) => {
    test.setTimeout(60_000);
    await expect(async () => {
      const [report, integrity] = await Promise.all([
        apiGet(request, "/reports/stock-value"),
        apiGet(request, "/accounts/integrity"),
      ]);
      const inventory = integrity.checks.find((check) => check.name === "INVENTORY_VALUE");
      expect(inventory, "INVENTORY_VALUE check").toBeTruthy();
      expect(report.totals.stockValue, "stock value total").toBe(inventory.details.total.stockValue);
      const byWarehouse = new Map(inventory.details.warehouses.map((row) => [row.warehouseId, row.stockValue]));
      for (const warehouse of report.warehouses) {
        expect(warehouse.stockValue, warehouse.warehouseName).toBe(byWarehouse.get(warehouse.warehouseId));
      }
    }).toPass(AGREE);

    const answer = pageAnswer(page, "/reports/stock-value");
    await page.goto("/reports/stock");
    const data = await answer;
    await expect(page.getByRole("heading", { level: 1, name: "تقارير المخزن" })).toBeVisible();
    test.skip(data.rows.length === 0, "No stock in any warehouse (run npm run seed:demo)");
    await expect(main(page).getByText(`إجمالي قيمة المخزون: ${formatMoney(data.totals.stockValue)}`)).toBeVisible();
    await expect(totalRow(page)).toContainText(formatMoney(data.totals.stockValue));
  });

  test("aging customers (today): the first 5 rows' balance = GET /customer/:id balance; the screen = its answer", async ({
    page,
    request,
  }) => {
    await expect(async () => {
      const aging = await apiGet(request, "/reports/aging", { type: "customers", asOf: TODAY });
      for (const row of aging.rows.slice(0, 5)) {
        const customer = await apiGet(request, `/customer/${row.partyId}`);
        expect(cents(row.balance), `${row.code} ${row.name}`).toBe(cents(customer.balance));
      }
    }).toPass(AGREE);

    const answer = pageAnswer(page, "/reports/aging", { type: "customers", asOf: TODAY });
    await page.goto("/reports/aging");
    const aging = await answer;
    await expect(page.getByRole("heading", { level: 1, name: "أعمار الديون" })).toBeVisible();
    test.skip(aging.rows.length === 0, "No customer debt today (run npm run seed:demo)");
    const first = aging.rows[0];
    await expect(rowOf(page, first.name).first()).toContainText(formatMoney(first.balance));
    await expect(totalRow(page)).toContainText(formatMoney(aging.totals.balance));
    await expect(totalRow(page)).toContainText(formatMoney(aging.totals.d0_30));
  });

  // Week 7 (prompt 72): مديونية السواقين = every employee's balance on 1107 سلف وعهد الموظفين.
  test("fleet drivers (today) total = 1107 in the trial balance (dateTo today); the screen = its answer", async ({
    page,
    request,
  }) => {
    await expect(async () => {
      const [drivers, trialBalance] = await Promise.all([
        apiGet(request, "/reports/fleet-drivers", { asOf: TODAY }),
        apiGet(request, "/accounts/trial-balance", { dateTo: TODAY }),
      ]);
      expect(cents(drivers.total), "fleet drivers total = 1107").toBe(trialBalanceOf(trialBalance, "1107"));
    }).toPass(AGREE);

    const answer = pageAnswer(page, "/reports/fleet-drivers", { asOf: TODAY });
    await page.goto("/reports/fleet?tab=drivers");
    const drivers = await answer;
    await expect(page.getByRole("heading", { level: 1, name: "تقارير الأسطول" })).toBeVisible();
    test.skip(drivers.rows.length === 0, "No employee balance on 1107 today");
    const first = drivers.rows[0];
    await expect(rowOf(page, first.employee.fullName).first()).toContainText(formatMoney(Math.abs(Number(first.balance))));
    await expect(totalRow(page)).toContainText(formatMoney(Math.abs(Number(drivers.total))));
  });

  test("daily report today, no branch: the cards and the cash boxes = the page's answer", async ({ page }) => {
    const answer = pageAnswer(page, "/reports/daily", { date: TODAY });
    await page.goto("/reports/daily");
    const daily = await answer;
    await expect(page.getByRole("heading", { level: 1, name: "التقرير اليومي" })).toBeVisible();
    const cards = { "بيع نقدي": "cash", "بيع آجل": "credit", "مرتجعات البيع": "returns", "صافي المبيعات": "net" };
    for (const [name, key] of Object.entries(cards)) {
      const card = main(page).getByRole("region", { name, exact: true });
      const part = daily.sales[key];
      await expect(card.locator(".text-2xl"), name).toHaveText(formatMoney(part.amount));
      await expect(card, name).toContainText(`بالضريبة${formatMoney(part.totalWithTax)}`);
      await expect(card, name).toContainText(`الضريبة${formatMoney(part.taxValue)}`);
      if (part.count !== undefined) await expect(card, name).toContainText(formatNumber(part.count));
    }
    // The admin has cost.view: the profit card shows the server's profit.
    const profit = main(page).getByRole("region", { name: "الربح", exact: true });
    await expect(profit).toContainText(formatMoney(daily.profit.grossProfit));
    await expect(profit).toContainText(`${daily.profit.grossMargin}%`);
    for (const account of daily.cash) {
      const card = main(page)
        .locator("section")
        .filter({ hasText: `${account.name} (${account.code})` })
        .filter({ hasNotText: "الخزن والبنوك" });
      await expect(card, account.name).toContainText(`رصيد أول اليوم${formatMoney(account.openingBalance)}`);
      await expect(card, account.name).toContainText(`رصيد آخر اليوم${formatMoney(account.closingBalance)}`);
    }
  });

  test("dashboard (admin, today): every block = the page's GET /dashboard answer", async ({ page }) => {
    const answer = pageAnswer(page, "/dashboard", { date: TODAY });
    const statusAnswer = pageAnswer(page, "/system/status");
    await page.goto("/");
    const [dashboard, status] = await Promise.all([answer, statusAnswer]);
    expect(dashboard.branch).toBeNull();
    const regions = (name) => main(page).getByRole("region", { name, exact: true });

    await expect(regions("مبيعات النهارده").locator(".text-2xl")).toHaveText(formatMoney(dashboard.today.netSales));
    await expect(regions("مبيعات النهارده")).toContainText(formatCount(dashboard.today.invoicesCount, "فاتورة", "فواتير"));
    await expect(regions("مبيعات الشهر").locator(".text-2xl")).toHaveText(formatMoney(dashboard.month.netSales));
    await expect(regions("مجمل الربح").locator(".text-2xl")).toHaveText(formatMoney(dashboard.profit.today.grossProfit));
    await expect(regions("الخزن").locator(".text-2xl")).toHaveText(formatMoney(dashboard.money.cashTotal));

    await expect(main(page).getByRole("img").locator("title")).toHaveCount(dashboard.salesChart.length);
    const money = regions("الخزن والفلوس");
    await expect(money).toContainText(`إجمالي الخزن${formatMoney(dashboard.money.cashTotal)}`);
    await expect(money).toContainText(`لينا عند العملاء${formatMoney(dashboard.money.receivables)}`);
    await expect(money).toContainText(`علينا للموردين${formatMoney(dashboard.money.payables)}`);

    const low = regions("حد الطلب");
    if (dashboard.lowStock.count > 0) {
      await expect(low.getByText(formatCount(dashboard.lowStock.count, "صنف وصل لحد الطلب", "أصناف وصلت لحد الطلب"))).toBeVisible();
      await expect(low.getByRole("row")).toHaveCount(dashboard.lowStock.items.length + 1);
    }
    const top = regions("أكتر الأصناف مبيعًا في الشهر");
    for (const product of dashboard.topProducts) {
      await expect(top.getByRole("row", { name: new RegExp(product.name) }).first()).toContainText(formatMoney(product.netSales));
    }
    // The red backup bar only when the server says so (backup.manage: the admin asks GET /system/status).
    await expect(main(page).getByText("⚠ آخر نسخة احتياطية قديمة أو فشلت.")).toHaveCount(status.backupWarning ? 1 : 0);
  });

  test("backups (read only, the button is NEVER clicked): the list = GET /system/backups", async ({ page }) => {
    const answer = pageAnswer(page, "/system/backups");
    await page.goto("/backups");
    const backups = await answer;
    await expect(page.getByRole("heading", { level: 1, name: "النسخ الاحتياطي" })).toBeVisible();
    await expect(page.getByRole("button", { name: "نسخة احتياطية دلوقتي" })).toBeEnabled();
    test.skip(backups.length === 0, "No backup file yet (the API takes one a minute after it starts)");
    const table = main(page).locator("table");
    await expect(table.getByRole("row")).toHaveCount(backups.length + 1);
    for (const backup of backups.slice(0, 5)) {
      await expect(table.getByText(backup.fileName, { exact: true }), backup.fileName).toBeVisible();
    }
  });
});
