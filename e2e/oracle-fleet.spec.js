// MONEY ORACLE 5 (prompt 73): the fleet on the PERMANENT van (getE2eVehicle, never a new vehicle: custody codes are
// never given again). Every number is computed by the TEST (e2e/oracle-math.js) from the Week 7 docs:
//   doc/week7/vehicle-days.txt (expected = the custody balance up to dayDate = opening + in − out; cashShortage =
//   expected − handed; driverCharge = max(cashShortage, 0) + goodsShortageAmount; the 8-line settlement entry; km =
//   end − start), week7flow §9 (the custody after closing = 0.00; the odometer only goes up), vehicle-expenses.txt
//   (the type's account Dr / the cash account or 2101 Cr), fleet-reports.txt (fuel 5202, maintenance 5203, km = the
//   highest − the lowest reading of the period, liters = the posted fills, fuelPer100Km "fill to fill" = the litres of
//   every fill but the first ÷ (last − first odometer) × 100, costPerKm = totalExpenses ÷ km), vouchers (EMPLOYEE).
// The story: 2001-09-10 (its own month: the other van specs use January 2001), the custody gets 1,500 (PV from 1101)
// + a 200 collection (RV from the permanent customer INTO the custody); fuel 455.55 / 35.5 L at 100,000 km from the
// custody, fuel 321.10 / 25.25 L at 100,240 km from 1101, maintenance 450 at 100,240 km on credit to the permanent
// supplier; the day (a tagged driver of the van's branch, 100,000 → 100,240 km) is closed with handed 1,200 < expected
// + a goods shortage 12.34; the driver pays his debt with an RV «موظف». Readings far below the van's 900,000: the van
// never changes. Everything is cancelled / deleted at the end (custody back where it was, the driver deleted).
// The permanent van's days are shared with vehicle-days.spec.js: lockPermanentVan() (helpers.js).
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  getE2eCustomer,
  getE2eSupplier,
  getE2eVehicle,
  lockPermanentVan,
  unlockPermanentVan,
  randomTag,
  API_DOWN_MESSAGE,
  typedDate,
} from "./helpers";
import { apiClient, infoValue, linesOf } from "./oracle-helpers";
import { add, createLedgerLog, d, div, max, mul, neg, same, s2, s4, sub } from "./oracle-math";
import { formatMoney } from "../src/utils/format.js";

test.use({ timezoneId: "Africa/Cairo" });

const DAY = "2001-09-10";
const MONTH = { dateFrom: "2001-09-01", dateTo: "2001-09-30" };
const CUSTODY_MONEY = "1500";
const COLLECTION = "200";
const FUEL_FROM_CUSTODY = { amount: "455.55", liters: "35.5", odometer: 100000 };
const FUEL_FROM_CASH = { amount: "321.1", liters: "25.25", odometer: 100240 };
const MAINTENANCE = { amount: "450", odometer: 100240 };
const DAY_ODOMETER = { start: 100000, end: 100240 };
const HANDED = "1200";
const GOODS_SHORTAGE = "12.34";

test.describe("with backend: the fleet money of one van day = the oracle", () => {
  let tag;
  let session;
  let api;
  let vehicle;
  let driver;

  const tagText = () => `e2e-or-${tag}`;

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    test.setTimeout(330_000); // the lock may wait for the vehicle-days spec (4 min max) + this test
    await lockPermanentVan();
    tag = randomTag();
    session = await apiLogin(request);
    api = apiClient(request, session.access_token);
    vehicle = await getE2eVehicle(request, session.access_token);
    driver = await api.post(`/employees/branch/${vehicle.branchId}`, { fullName: `سواق أوراكل ${tag}`, jobTitle: "سواق" });
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    try {
      if (!tag || !api) return;
      const search = `search=${encodeURIComponent(tagText())}&pageSize=100`;
      const undo = async (path, items) => {
        for (const item of items) {
          if (item.status === "POSTED") await api.tryCall("POST", `${path}/${item.id}/cancel`);
          if (item.status === "DRAFT") await api.tryCall("DELETE", `${path}/${item.id}`);
        }
      };
      await undo("/receipt-vouchers", (await api.get(`/receipt-vouchers?${search}`)).items);
      const days = (await api.get(`/vehicle-days?vehicleId=${vehicle.id}&pageSize=100`)).items;
      await undo("/vehicle-days", days.filter((day) => String(day.notes ?? "").includes(tagText())));
      await undo("/vehicle-expenses", (await api.get(`/vehicle-expenses?${search}`)).items);
      await undo("/payment-vouchers", (await api.get(`/payment-vouchers?${search}`)).items);
      if (driver) {
        // Deletable only with a 0 balance on 1107 (every document above is cancelled now).
        expect(await api.tryCall("DELETE", `/employees/${driver.id}`), "cleanup: the tagged driver is deleted").toBe(200);
      }
    } finally {
      tag = undefined;
      unlockPermanentVan();
    }
  });

  // The custody's ledger of ONE day: { openingBalance (before it), totalDebit, totalCredit, closingBalance }.
  async function custodyOn(day) {
    return api.get(`/accounts/${vehicle.custodyAccountId}/ledger?dateFrom=${day}&dateTo=${day}`);
  }

  // The custody's balance up to a day (its ledger's closing balance, ASSET: debit − credit).
  async function custodyUpTo(day) {
    return (await api.get(`/accounts/${vehicle.custodyAccountId}/ledger?dateTo=${day}`)).closingBalance;
  }

  async function post(path, body) {
    const draft = await api.post(path, { ...body, notes: `${tagText()} ${body.notes ?? ""}`.trim() });
    return api.post(`${path}/${draft.id}/post`);
  }

  test("custody PV + RV, fuel from the custody / from 1101, maintenance on credit; the day: expected, shortage, settlement, driver debt → RV «موظف»; fleet costs", async ({
    page,
    request,
  }) => {
    const log = createLedgerLog("fleet: one van day (2001-09-10)");
    const compare = (label, oracle, apiValue) => {
      log.add(label, oracle, apiValue);
      expect(same(apiValue, oracle), `${label}: oracle ${s4(oracle)} / API ${apiValue}`).toBe(true);
    };
    const screen = (label, text, apiValue) => {
      const row = log.rows.find((item) => item[0] === label);
      if (row) row[3] = text;
      expect(text, `${label} on the screen`).toBe(formatMoney(apiValue));
    };
    const customer = await getE2eCustomer(request, session.access_token);
    const supplier = await getE2eSupplier(request, session.access_token);
    // Before this test: the custody up to the day before. Earlier runs left CANCELLED documents on 2001-09-10 (each
    // with its reversal, same date): the day's summary hides such a pair (SMALL_EDITS_AFTER_WEEK7 edit 1), so in / out
    // = this test's live documents only, and opening + in − out = expected.
    const before = await custodyOn(DAY);
    const opening = d(before.openingBalance);
    // The earlier cancelled pairs net to 0 on the day: the balance at its end = the opening.
    compare("custody balance at the end of the day before the test (cancelled pairs net 0)", opening, before.closingBalance);

    // ---- the documents of the day ----
    const custodyVoucher = await post("/payment-vouchers", {
      voucherDate: DAY,
      branchId: vehicle.branchId,
      cashAccountId: "acc-1101",
      partyType: "ACCOUNT",
      accountId: vehicle.custodyAccountId,
      amount: Number(CUSTODY_MONEY),
      notes: "عهدة الصبح",
    });
    const collection = await post("/receipt-vouchers", {
      voucherDate: DAY,
      branchId: vehicle.branchId,
      cashAccountId: vehicle.custodyAccountId,
      partyType: "CUSTOMER",
      customerId: customer.id,
      amount: Number(COLLECTION),
      notes: "تحصيل",
    });
    const expense = (type, values, payment) =>
      post("/vehicle-expenses", {
        vehicleId: vehicle.id,
        expenseDate: DAY,
        type,
        amount: Number(values.amount),
        ...(values.liters ? { liters: Number(values.liters) } : {}),
        odometer: values.odometer,
        ...payment,
        driverId: driver.id,
      });
    const fuel1 = await expense("FUEL", FUEL_FROM_CUSTODY, { cashAccountId: vehicle.custodyAccountId });
    const fuel2 = await expense("FUEL", FUEL_FROM_CASH, { cashAccountId: "acc-1101" });
    const maintenance = await expense("MAINTENANCE", MAINTENANCE, { supplierId: supplier.id });

    // The expense entries: the type's account Dr (with the vehicle) / the payer Cr. The fleet accounts by their FIXED
    // ids (week7flow 3.3): their codes differ per database (here an account added under 52 took 5202 before Week 7).
    for (const [label, item, account, payer] of [
      ["VX fuel (custody)", fuel1, "acc-5202", vehicle.custodyAccountId],
      ["VX fuel (1101)", fuel2, "acc-5202", "acc-1101"],
      ["VX maintenance (credit)", maintenance, "acc-5203", "acc-2101"],
    ]) {
      const entry = await api.get(`/journal-entries/${item.journalEntry.id}`);
      const debit = entry.lines.find((line) => line.debit !== "0" && Number(line.debit) > 0);
      const credit = entry.lines.find((line) => Number(line.credit) > 0);
      compare(`${label} entry ${account} Dr`, d(item.amount), debit.debit);
      expect(debit.account.id, `${label}: the type's account`).toBe(account);
      expect(debit.vehicleId, `${label}: the line carries the vehicle`).toBe(vehicle.id);
      compare(`${label} entry payer Cr`, d(item.amount), credit.credit);
      expect(credit.account.id, `${label}: the payer`).toBe(payer);
    }
    expect(maintenance.supplierId).toBe(supplier.id);

    // ---- the day: the summary collects them ----
    const opened = await api.post("/vehicle-days", {
      vehicleId: vehicle.id,
      dayDate: DAY,
      driverId: driver.id,
      odometerStart: DAY_ODOMETER.start,
      notes: `${tagText()} يومية الأوراكل`,
    });
    const custodyIn = add(CUSTODY_MONEY, COLLECTION);
    const custodyOut = d(FUEL_FROM_CUSTODY.amount);
    const expected = sub(add(opening, custodyIn), custodyOut);
    const custody = opened.summary.custody;
    compare("day summary custody.opening", opening, custody.opening);
    compare("day summary custody.in (PV + RV: live documents only)", custodyIn, custody.in);
    compare("day summary custody.out (fuel from the custody: live only)", custodyOut, custody.out);
    compare("day summary custody.expected", expected, custody.expected);
    expect(custody.lines, "only the 3 live documents (cancelled pairs hidden)").toHaveLength(3);
    for (const [code, side, amount] of [
      [custodyVoucher.code, "in", CUSTODY_MONEY],
      [collection.code, "in", COLLECTION],
      [fuel1.code, "out", FUEL_FROM_CUSTODY.amount],
    ]) {
      const lines = custody.lines.filter((line) => line.sourceCode === code);
      expect(lines, `the custody line of ${code}`).toHaveLength(1);
      compare(`day summary line ${code} ${side}`, d(amount), lines[0][side]);
    }
    expect(opened.summary.km, "no end odometer yet").toBeNull();

    // ---- close: handed < expected + a goods shortage ----
    const cashShortage = sub(expected, HANDED);
    const driverCharge = add(max(cashShortage, 0n), GOODS_SHORTAGE);
    await api.patch(`/vehicle-days/${opened.id}`, {
      odometerEnd: DAY_ODOMETER.end,
      handedAmount: Number(HANDED),
      goodsShortageAmount: Number(GOODS_SHORTAGE),
      cashAccountId: "acc-1101",
    });
    const closed = await api.post(`/vehicle-days/${opened.id}/post`);
    compare("day expectedAmount", expected, closed.expectedAmount);
    compare("day handedAmount", d(HANDED), closed.handedAmount);
    compare("day cashShortage", cashShortage, closed.cashShortage);
    compare("day goodsShortageAmount", d(GOODS_SHORTAGE), closed.goodsShortageAmount);
    compare("day summary.driverCharge", driverCharge, closed.summary.driverCharge);
    compare("day summary.km", d(DAY_ODOMETER.end - DAY_ODOMETER.start), String(closed.summary.km));

    // The settlement entry (vehicle-days.txt): 1101 Dr handed, custody Cr expected, 1107 Dr shortage (عجز نقدية),
    // 1107 Dr goods (عجز بضاعة), 5102 Cr goods. Balanced.
    const settlement = await api.get(`/journal-entries/${closed.journalEntry.id}`);
    const sideOf = (accountId, side, employeeId) =>
      settlement.lines
        .filter((line) => line.account.id === accountId && (!employeeId || line.employeeId === employeeId))
        .reduce((sum, line) => add(sum, line[side]), 0n);
    compare("settlement 1101 Dr (handed)", d(HANDED), sideOf("acc-1101", "debit"));
    compare("settlement custody Cr (expected)", expected, sideOf(vehicle.custodyAccountId, "credit"));
    compare("settlement 1107 Dr (driver: cash + goods)", driverCharge, sideOf("acc-1107", "debit", driver.id));
    compare("settlement 5102 Cr (goods)", d(GOODS_SHORTAGE), sideOf("acc-5102", "credit"));
    const settlementTotal = add(HANDED, driverCharge);
    compare("settlement totalDebit", settlementTotal, settlement.totalDebit);
    compare("settlement totalCredit", settlementTotal, settlement.totalCredit);
    compare("custody balance up to the day after closing", 0n, await custodyUpTo(DAY));
    expect((await api.get(`/vehicles/${vehicle.id}`)).currentOdometer, "lower readings never change the van").toBe(
      vehicle.currentOdometer,
    );

    // ---- the driver's debt: GET balance = his statement = the drivers report ----
    compare("employee balance after closing", driverCharge, (await api.get(`/employees/${driver.id}`)).balance);
    compare("employee statement closing", driverCharge, (await api.get(`/employees/${driver.id}/statement`)).closingBalance);
    const driversReport = await api.get(`/reports/fleet-drivers?asOf=${DAY}`);
    compare(
      "fleet-drivers row (asOf the day)",
      driverCharge,
      driversReport.rows.find((row) => row.employee.id === driver.id)?.balance ?? "0",
    );

    // ---- screens: the closed day + the employee statement ----
    await page.goto(`/vehicle-days/${closed.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(closed.code) })).toBeVisible();
    screen("day expectedAmount", await infoValue(page, "المتوقع (المفروض معاه)"), closed.expectedAmount);
    screen("day handedAmount", await infoValue(page, "سلّم"), closed.handedAmount);
    screen("day cashShortage", await infoValue(page, "العجز"), closed.cashShortage);
    screen("day goodsShortageAmount", await infoValue(page, "عجز بضاعة على السواق"), closed.goodsShortageAmount);
    screen("day summary.driverCharge", await infoValue(page, "المطلوب من السواق"), closed.summary.driverCharge);

    await page.goto(`/employees/${driver.id}/statement`);
    const statementRows = page.locator("main table:visible tbody tr").filter({ hasText: closed.code });
    await expect(statementRows).toHaveCount(2); // «عجز نقدية» + «عجز بضاعة»
    await expect(statementRows.filter({ hasText: formatMoney(s2(cashShortage)) })).toHaveCount(1);
    await expect(statementRows.filter({ hasText: formatMoney(GOODS_SHORTAGE) })).toHaveCount(1);
    log.rows.find((row) => row[0] === "employee statement closing")[3] = "VD rows " + formatMoney(s2(cashShortage)) + " + " + formatMoney(GOODS_SHORTAGE);

    // ---- the driver pays: RV «موظف» of his debt → 0 ----
    const payback = await post("/receipt-vouchers", {
      voucherDate: DAY,
      branchId: vehicle.branchId,
      cashAccountId: "acc-1101",
      partyType: "EMPLOYEE",
      employeeId: driver.id,
      amount: Number(s2(driverCharge)),
      notes: "سداد عجز السواق",
    });
    compare("RV «موظف» amount", driverCharge, payback.amount);
    const paybackEntry = await api.get(`/journal-entries/${payback.journalEntry.id}`);
    const paybackOn1107 = paybackEntry.lines.find((line) => line.account.id === "acc-1107");
    compare("RV «موظف» entry 1107 Cr", driverCharge, paybackOn1107.credit);
    expect(paybackOn1107.employeeId).toBe(driver.id);
    compare("employee balance after the RV", 0n, (await api.get(`/employees/${driver.id}`)).balance);
    const statement = await api.get(`/employees/${driver.id}/statement`);
    compare("employee statement closing after the RV", 0n, statement.closingBalance);
    compare("employee statement lines of the RV", neg(driverCharge), linesOf(statement, payback.id).reduce((s, l) => add(s, sub(l.debit, l.credit)), 0n));

    // ---- fleet costs of the van, September 2001 ----
    const fuel = add(FUEL_FROM_CUSTODY.amount, FUEL_FROM_CASH.amount);
    const totalExpenses = add(fuel, MAINTENANCE.amount);
    const readings = [FUEL_FROM_CUSTODY.odometer, FUEL_FROM_CASH.odometer, MAINTENANCE.odometer, DAY_ODOMETER.start, DAY_ODOMETER.end];
    const km = d(Math.max(...readings) - Math.min(...readings));
    // Fill to fill: the litres of every fill but the first ÷ (last − first odometer) × 100.
    const fills = [FUEL_FROM_CUSTODY, FUEL_FROM_CASH].sort((a, b) => a.odometer - b.odometer);
    const fillDistance = d(fills.at(-1).odometer - fills[0].odometer);
    const fuelPer100Km = div(mul(add(...fills.slice(1).map((fill) => fill.liters)), "100"), fillDistance, 2);
    const costPerKm = div(totalExpenses, km, 2);
    const costs = await api.get(`/reports/fleet-costs?dateFrom=${MONTH.dateFrom}&dateTo=${MONTH.dateTo}&vehicleId=${vehicle.id}`);
    const row = costs.rows.find((item) => item.vehicle.id === vehicle.id);
    compare("fleet-costs fuel (5202)", fuel, row.fuel);
    compare("fleet-costs maintenance (5203)", d(MAINTENANCE.amount), row.maintenance);
    compare("fleet-costs licenses", 0n, row.licenses);
    compare("fleet-costs other", 0n, row.other);
    compare("fleet-costs totalExpenses", totalExpenses, row.totalExpenses);
    compare("fleet-costs km", km, String(row.km));
    compare("fleet-costs liters", add(FUEL_FROM_CUSTODY.liters, FUEL_FROM_CASH.liters), row.liters);
    compare("fleet-costs fuelPer100Km (fill to fill)", fuelPer100Km, row.fuelPer100Km);
    compare("fleet-costs costPerKm", costPerKm, row.costPerKm);
    compare("fleet-costs netSales (no van sale)", 0n, row.netSales);
    compare("fleet-costs totals.totalExpenses", totalExpenses, costs.totals.totalExpenses);

    // The screen: the costs tab with the same period + van shows the same row.
    await page.goto("/reports/fleet?tab=costs");
    const main = page.getByRole("main");
    await main.getByLabel("من تاريخ").fill(typedDate(MONTH.dateFrom));
    await main.getByLabel("إلى تاريخ").fill(typedDate(MONTH.dateTo));
    const vanCombo = main.getByRole("combobox", { name: /^العربية/ });
    await vanCombo.fill(vehicle.plateNumber);
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(vehicle.plateNumber) }).first().click();
    const vanRow = main.locator("table:visible tbody tr").filter({ hasText: vehicle.plateNumber });
    await expect(vanRow).toHaveCount(1);
    for (const [label, value] of [
      ["fleet-costs fuel (5202)", row.fuel],
      ["fleet-costs maintenance (5203)", row.maintenance],
      ["fleet-costs totalExpenses", row.totalExpenses],
      ["fleet-costs fuelPer100Km (fill to fill)", row.fuelPer100Km],
      ["fleet-costs costPerKm", row.costPerKm],
    ]) {
      await expect(vanRow, label).toContainText(formatMoney(value));
      log.rows.find((item) => item[0] === label)[3] = formatMoney(value);
    }
    await expect(vanRow).toContainText(`${row.km} كم`);
    await expect(vanRow).toContainText(`${formatMoney(row.liters)} لتر`);

    // ---- cancel everything: the custody goes back to where it was ----
    await api.post(`/receipt-vouchers/${payback.id}/cancel`);
    await api.post(`/vehicle-days/${closed.id}/cancel`);
    for (const item of [fuel1, fuel2, maintenance]) await api.post(`/vehicle-expenses/${item.id}/cancel`);
    await api.post(`/receipt-vouchers/${collection.id}/cancel`);
    await api.post(`/payment-vouchers/${custodyVoucher.id}/cancel`);
    compare("custody balance up to the day after every cancel", d(before.closingBalance), await custodyUpTo(DAY));
    compare("employee balance after every cancel", 0n, (await api.get(`/employees/${driver.id}`)).balance);
    log.print();
  });
});
