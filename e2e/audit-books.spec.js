// WHOLE-DATABASE AUDIT (prompt 73): invariants that must hold on ANY data, READ ONLY (GET only, admin, real API).
// Each failing invariant = a bug report with its two numbers (printed as a table at the end of every test).
//   books        trial balance debit = credit · GET /accounts/integrity ok
//   parties      Σ customer balances = 1103 · Σ supplier balances = 2101 · Σ employee balances = 1107 = the fleet
//                drivers total · Σ vehicle custodyBalance = 1106 (its children)
//   reports      stock value total = 1104 − exactly the integrity's known rounding cents · VAT (no dates) outputTax =
//                2102, inputTax = 1105 · sales (no dates) netSales = 4101 + 4102, totalCost = 5101, taxValue = 2102 ·
//                purchases taxValue = 1105 · income statement (1/1 → today) netProfit = balance sheet currentYearProfit
//                · every balance sheet line = its trial balance balance
//   statements   the first 20 customers / 20 suppliers, every employee with a balance, every vehicle custody: GET
//                balance = its statement / ledger closing balance
//   daily        5 dates with cash movements: each cash account's opening / in / out / closing = its ledger that day
//   fleet        fleet-costs (no filter = this month, and all of 2001) = the lines carrying a vehicle on the expense
//                accounts (GET /journal-entries?vehicleId=), by type
//   dashboard    today / this month = the sales report, money = the trial balance, lowStock = the reorder report
// RACE: other specs post / cancel at the same moment (dated 2001 or today). Every check reads BOTH sides in one step
// inside expect(…).toPass(): a post landing between two GETs fails one attempt, the next reads both again. A mismatch
// that stays for the whole timeout is real. Numbers are compared exactly (BigInt decimals, e2e/oracle-math.js).
import { test, expect, isApiUp, apiLogin, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { add, d, neg, s2, sub } from "./oracle-math";

test.use({ timezoneId: "Africa/Cairo" });

const AGREE = { intervals: [500, 1000, 2000, 3000, 5000], timeout: 45_000 };
// Today in Cairo, "YYYY-MM-DD".
const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
const YEAR_START = `${TODAY.slice(0, 4)}-01-01`;
const MONTH_START = `${TODAY.slice(0, 7)}-01`;

let admin;
let request;

async function get(path, params = {}) {
  const response = await request.get(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${admin.access_token}` }, params });
  expect(response.ok(), `GET ${path} answered ${response.status()}`).toBeTruthy();
  return (await response.json()).data;
}

// Every item of a paginated list.
async function getAll(path, params = {}) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const data = await get(path, { ...params, page, pageSize: 100 });
    items.push(...data.items);
    if (page >= data.meta.totalPages) return items;
  }
}

// A leaf's balance in the trial balance, signed like the reports: ASSET / EXPENSE debit − credit, others credit −
// debit. Missing = 0.
// key = a FIXED account id ("acc-1107": the parties and the fleet accounts, whose codes can differ per database,
// SMALL_EDITS_AFTER_WEEK7 edit 3) or a code the API itself returned (a balance sheet / dashboard row) / of the
// Week 4 default chart.
function tbOf(trialBalance, key) {
  const row = trialBalance.accounts.find((account) => account.accountId === key || account.code === key);
  if (!row) return 0n;
  const debitSide = sub(row.balanceDebit, row.balanceCredit);
  return ["ASSET", "EXPENSE"].includes(row.type) ? debitSide : neg(debitSide);
}

// The invariants of one test: [name, left, right, ok] (printed at the end).
let results;
function check(name, left, right) {
  const ok = d(left) === d(right);
  results.set(name, [name, s2(d(left)), s2(d(right)), ok ? "✅" : "❌"]);
  expect(ok, `${name}: ${s2(d(left))} ≠ ${s2(d(right))}`).toBe(true);
}

test.describe("with backend: the whole database agrees with itself", () => {
  test.beforeEach(async ({ request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    request = apiRequest;
    admin = await apiLogin(apiRequest);
    results = new Map();
  });

  test.afterEach(async () => {
    if (!results?.size) return;
    console.log(`\n[audit] ${test.info().title}\n| invariant | left | right | |\n|---|---|---|---|`);
    for (const [name, left, right, mark] of results.values()) console.log(`| ${name} | ${left} | ${right} | ${mark} |`);
  });

  test("books: trial balance balanced, integrity ok; Σ customers = 1103, Σ suppliers = 2101, Σ employees = 1107 = drivers, Σ custody = 1106", async () => {
    test.setTimeout(120_000);
    await expect(async () => {
      const [trialBalance, integrity, customers, suppliers, employees, vehicles, accounts, drivers] = await Promise.all([
        get("/accounts/trial-balance"),
        get("/accounts/integrity"),
        get("/customer"),
        get("/supplier"),
        get("/employees"),
        get("/vehicles"),
        get("/accounts", { flat: true }),
        get("/reports/fleet-drivers", { asOf: TODAY }),
      ]);
      const totals = trialBalance.accounts.reduce(
        (sum, row) => ({ debit: add(sum.debit, row.debit), credit: add(sum.credit, row.credit) }),
        { debit: 0n, credit: 0n },
      );
      check("trial balance Σ debit = Σ credit", totals.debit, totals.credit);
      const failed = integrity.checks.filter((item) => !item.ok).map((item) => item.name);
      results.set("integrity ok", ["GET /accounts/integrity ok", failed.join(", ") || "all", `${integrity.checks.length} checks`, integrity.ok ? "✅" : "❌"]);
      expect(integrity.ok, `integrity: ${failed.join(", ")}`).toBe(true);
      check("Σ customer balances = 1103", add(...customers.map((row) => row.balance)), tbOf(trialBalance, "acc-1103"));
      check("Σ supplier balances = 2101", add(...suppliers.map((row) => row.balance)), tbOf(trialBalance, "acc-2101"));
      // GET /employees has each one's balance (SMALL_EDITS_AFTER_WEEK7 edit 2): no request per employee.
      check("Σ employee balances = 1107", add(...employees.map((row) => row.balance)), tbOf(trialBalance, "acc-1107"));
      check("fleet-drivers total = 1107", drivers.total, tbOf(trialBalance, "acc-1107"));
      const custodies = await Promise.all(vehicles.map((row) => get(`/vehicles/${row.id}`)));
      const group1106 = accounts.find((account) => account.id === "acc-1106");
      check("Σ vehicle custodyBalance = 1106", add(...custodies.map((row) => row.custodyBalance)), group1106.balance);
      const children = trialBalance.accounts.filter((row) => accounts.find((a) => a.id === row.accountId)?.parentId === "acc-1106");
      check("1106 = Σ its children (trial balance)", group1106.balance, add(...children.map((row) => sub(row.balanceDebit, row.balanceCredit))));
    }).toPass(AGREE);
  });

  test("reports: stock value = 1104 − the integrity cents; VAT, sales, purchases = the accounts; income = balance sheet = trial balance", async () => {
    test.setTimeout(120_000);
    await expect(async () => {
      const [trialBalance, integrity, stockValue, vat, sales, purchases] = await Promise.all([
        get("/accounts/trial-balance"),
        get("/accounts/integrity"),
        get("/reports/stock-value"),
        get("/reports/vat"),
        get("/reports/sales", { groupBy: "branch" }),
        get("/reports/purchases", { groupBy: "branch" }),
      ]);
      const inventory = integrity.checks.find((item) => item.name === "INVENTORY_VALUE").details;
      const knownCents = add(...inventory.warehouses.map((row) => row.difference));
      check("1104 − stock value report = Σ integrity differences", sub(tbOf(trialBalance, "acc-1104"), stockValue.totals.stockValue), knownCents);
      results.set("integrity cents", ["the known rounding cents (Σ warehouse differences)", s2(d(knownCents)), "≤ a few cents", "✅"]);
      check("VAT outputTax = 2102", vat.outputTax, tbOf(trialBalance, "2102"));
      check("VAT inputTax = 1105", vat.inputTax, tbOf(trialBalance, "1105"));
      check("sales netSales = 4101 + 4102", sales.totals.netSales, add(tbOf(trialBalance, "4101"), tbOf(trialBalance, "4102")));
      check("sales totalCost = 5101", sales.totals.totalCost, tbOf(trialBalance, "5101"));
      check("sales taxValue = 2102", sales.totals.taxValue, tbOf(trialBalance, "2102"));
      check("purchases taxValue = 1105", purchases.totals.taxValue, tbOf(trialBalance, "1105"));
    }).toPass(AGREE);

    await expect(async () => {
      const [income, balance, trialBalance] = await Promise.all([
        get("/reports/income-statement", { dateFrom: YEAR_START, dateTo: TODAY }),
        get("/reports/balance-sheet", { asOf: TODAY }),
        get("/accounts/trial-balance", { dateTo: TODAY }),
      ]);
      check("income statement netProfit (1/1 → today) = balance sheet currentYearProfit", income.netProfit, balance.equity.currentYearProfit);
      check("balance sheet assets = liabilities + equity", balance.assets.total, balance.totalLiabilitiesAndEquity);
      let lines = 0;
      for (const section of [balance.assets, balance.liabilities, balance.equity]) {
        for (const account of section.accounts) {
          lines += 1;
          check(`balance sheet ${account.code} = trial balance`, account.amount, tbOf(trialBalance, account.code));
        }
      }
      results.set("balance sheet lines", ["balance sheet lines checked", String(lines), "", "✅"]);
    }).toPass(AGREE);
  });

  test("statements: 20 customers, 20 suppliers, every employee with a balance, every custody: balance = closing", async () => {
    test.setTimeout(180_000);
    await expect(async () => {
      const customers = (await get("/customer")).slice(0, 20);
      for (const customer of customers) {
        const [row, statement] = await Promise.all([get(`/customer/${customer.id}`), get(`/customer/${customer.id}/statement`)]);
        check(`customer ${row.code} balance = statement`, row.balance, statement.closingBalance);
      }
      const suppliers = (await get("/supplier")).slice(0, 20);
      for (const supplier of suppliers) {
        const [row, statement] = await Promise.all([get(`/supplier/${supplier.id}`), get(`/supplier/${supplier.id}/statement`)]);
        check(`supplier ${row.code} balance = statement`, row.balance, statement.closingBalance);
      }
      for (const employee of await get("/employees")) {
        const [row, statement] = await Promise.all([get(`/employees/${employee.id}`), get(`/employees/${employee.id}/statement`)]);
        if (d(row.balance) !== 0n || statement.lines.length > 0) {
          check(`employee ${row.code} balance = statement`, row.balance, statement.closingBalance);
        }
      }
      for (const vehicle of await get("/vehicles")) {
        const [row, ledger] = await Promise.all([get(`/vehicles/${vehicle.id}`), get(`/accounts/${vehicle.custodyAccountId}/ledger`)]);
        check(`vehicle ${row.code} custodyBalance = its ledger`, row.custodyBalance, ledger.closingBalance);
      }
    }).toPass(AGREE);
  });

  test("daily report: 5 dates with cash movements, each cash account = its ledger that day", async () => {
    test.setTimeout(180_000);
    // The 5 latest distinct dates of الخزنة الرئيسية (+ the custody's) lines.
    const ledger = await get("/accounts/acc-1101/ledger");
    const dates = [...new Set(ledger.lines.map((line) => line.date.slice(0, 10)))].sort().reverse().slice(0, 5);
    expect(dates.length, "dates with cash movements").toBeGreaterThan(0);
    await expect(async () => {
      for (const date of dates) {
        const report = await get("/reports/daily", { date });
        for (const account of report.cash) {
          const day = await get(`/accounts/${account.accountId}/ledger`, { dateFrom: date, dateTo: date });
          check(`${date} ${account.code} opening = ledger`, account.openingBalance, day.openingBalance);
          check(`${date} ${account.code} in = ledger debit`, account.cashIn, day.totalDebit);
          check(`${date} ${account.code} out = ledger credit`, account.cashOut, day.totalCredit);
          check(`${date} ${account.code} closing = ledger`, account.closingBalance, day.closingBalance);
          check(`${date} ${account.code} lines = Σ`, add(...account.lines.map((line) => sub(line.cashIn, line.cashOut))), sub(account.cashIn, account.cashOut));
        }
      }
    }).toPass(AGREE);
  });

  test("fleet costs (no filter = this month, and all of 2001) = the expense lines carrying each vehicle", async () => {
    test.setTimeout(240_000);
    // The fleet expense accounts by their fixed ids (week7flow 3.3); "other" = any other EXPENSE account.
    const KEYS = { "acc-5202": "fuel", "acc-5203": "maintenance", "acc-5204": "licenses" };
    const accounts = await get("/accounts", { flat: true });
    const typeOf = new Map(accounts.map((account) => [account.id, account.type]));
    for (const period of [
      { label: "this month (no filter)", params: {}, dateFrom: MONTH_START, dateTo: TODAY },
      { label: "2001", params: { dateFrom: "2001-01-01", dateTo: "2001-12-31" }, dateFrom: "2001-01-01", dateTo: "2001-12-31" },
    ]) {
      await expect(async () => {
        const report = await get("/reports/fleet-costs", period.params);
        const sums = { fuel: 0n, maintenance: 0n, licenses: 0n, other: 0n };
        for (const vehicle of await get("/vehicles")) {
          const entries = (await getAll("/journal-entries", { vehicleId: vehicle.id, dateFrom: period.dateFrom, dateTo: period.dateTo })).filter(
            (entry) => entry.status !== "DRAFT",
          );
          const vehicleSums = { fuel: 0n, maintenance: 0n, licenses: 0n, other: 0n };
          for (const entry of entries) {
            for (const line of (await get(`/journal-entries/${entry.id}`)).lines) {
              if (line.vehicleId !== vehicle.id || typeOf.get(line.account.id) !== "EXPENSE") continue;
              const key = KEYS[line.account.id] ?? "other";
              vehicleSums[key] = add(vehicleSums[key], sub(line.debit, line.credit));
            }
          }
          const row = report.rows.find((item) => item.vehicle.id === vehicle.id);
          for (const key of Object.keys(sums)) {
            sums[key] = add(sums[key], vehicleSums[key]);
            if (row) check(`${period.label} ${vehicle.code} ${key} = its lines`, row[key], vehicleSums[key]);
          }
        }
        for (const key of Object.keys(sums)) check(`${period.label} totals.${key} = Σ vehicle lines`, report.totals[key], sums[key]);
        check(
          `${period.label} totals.totalExpenses = the four`,
          report.totals.totalExpenses,
          add(sums.fuel, sums.maintenance, sums.licenses, sums.other),
        );
      }).toPass(AGREE);
    }
  });

  test("dashboard (today, this month) = the reports it summarizes", async () => {
    test.setTimeout(120_000);
    await expect(async () => {
      const [dashboard, byDay, month, trialBalance, reorder] = await Promise.all([
        get("/dashboard", { date: TODAY }),
        get("/reports/sales", { groupBy: "day", dateFrom: TODAY, dateTo: TODAY }),
        get("/reports/sales", { groupBy: "product", dateFrom: MONTH_START, dateTo: TODAY }),
        get("/accounts/trial-balance", { dateTo: TODAY }),
        get("/reports/reorder"),
      ]);
      const todayRow = byDay.rows[0] ?? { invoicesCount: 0, netSales: "0", totalWithTax: "0", returnsAmount: "0", grossProfit: "0" };
      check("dashboard today.invoicesCount = sales report", String(dashboard.today.invoicesCount), String(todayRow.invoicesCount));
      check("dashboard today.netSales = sales report", dashboard.today.netSales, todayRow.netSales);
      check("dashboard today.totalWithTax = sales report", dashboard.today.totalWithTax, todayRow.totalWithTax);
      check("dashboard today.returnsAmount = sales report", dashboard.today.returnsAmount, todayRow.returnsAmount);
      check("dashboard month.netSales = sales report (this month)", dashboard.month.netSales, month.totals.netSales);
      check("dashboard profit.today = sales report", dashboard.profit.today.grossProfit, todayRow.grossProfit ?? "0");
      check("dashboard profit.month = sales report", dashboard.profit.month.grossProfit, month.totals.grossProfit);
      dashboard.topProducts.forEach((product, index) => {
        check(`dashboard topProducts[${index}] netSales = report row`, product.netSales, month.rows[index].netSales);
      });
      check("dashboard money.receivables = 1103", dashboard.money.receivables, tbOf(trialBalance, "acc-1103"));
      check("dashboard money.payables = 2101", dashboard.money.payables, tbOf(trialBalance, "acc-2101"));
      for (const cash of dashboard.money.cash) check(`dashboard cash ${cash.code} = trial balance`, cash.balance, tbOf(trialBalance, cash.code));
      check("dashboard cashTotal = Σ cash", dashboard.money.cashTotal, add(...dashboard.money.cash.map((cash) => cash.balance)));
      check("dashboard lowStock.count = reorder rows", String(dashboard.lowStock.count), String(reorder.rows.length));
    }).toPass(AGREE);
  });
});
