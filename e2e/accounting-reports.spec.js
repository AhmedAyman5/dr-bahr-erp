// Week 6 accounting reports (reports.accounts, NOT branch-scoped): قائمة الدخل, الميزانية, تقرير الضريبة, أعمار الديون
// + a statement opened from a link with its dates. All mocked (no backend): the fixtures are the REAL answers of
// ../backend/doc/week6/accounting-reports.txt (W6-11, W6-13, W6-14, W6-15); the mocks echo the dates they were asked
// for (like the server), so the links built from the answer can be checked against the request.
import { readFile } from "node:fs/promises";
import { test, expect, FAKE_USER, API_URL, allowConsoleErrorOnce } from "./helpers";
import { NO_PAGE_PERMISSION, openAllSidebarGroups } from "./session-helpers";
import { CORS, SALES_USER, mockGet, mockStatus, openMocked } from "./permission-fixtures";
import { BRANCH } from "./fake-records";
import { addDaysToDay, monthStartDay, todayDay } from "../src/utils/dates.js";

const TODAY = todayDay();
const CURRENT_MONTH = { dateFrom: monthStartDay(TODAY), dateTo: TODAY };
const LAST_MONTH_END = addDaysToDay(monthStartDay(TODAY), -1);
const LAST_MONTH = { dateFrom: monthStartDay(LAST_MONTH_END), dateTo: LAST_MONTH_END };

const account = (id, name, amount) => ({ accountId: `acc-${id}`, code: id, name, amount });

// W6-11 (November); the dates / branch are echoed from the request.
const INCOME = {
  revenue: { accounts: [account("4101", "المبيعات", "1539.00"), account("4102", "مردودات المبيعات", "-171.00")], total: "1368.00" },
  costOfSales: {
    accounts: [account("5101", "تكلفة البضاعة المباعة", "1025.46"), account("5102", "فروق وتسويات المخزون", "10.68")],
    total: "1036.14",
  },
  grossIncome: "331.86",
  operatingExpenses: { accounts: [account("5201", "مصروفات عامة", "250.00")], total: "250.00" },
  netProfit: "81.86",
};
const INCOME_LOSS = {
  ...INCOME,
  operatingExpenses: { accounts: [account("5201", "مصروفات عامة", "451.86")], total: "451.86" },
  netProfit: "-120.00",
};

// W6-13; asOf echoed.
const BALANCE = {
  assets: {
    accounts: [
      account("1101", "الخزنة الرئيسية", "9300.88"),
      account("1103", "العملاء", "859.52"),
      account("1104", "المخزون", "2966.14"),
      account("1105", "ضريبة المشتريات (مدخلات)", "189.00"),
    ],
    total: "13315.54",
  },
  liabilities: {
    accounts: [account("2101", "الموردين", "0.00"), account("2102", "ضريبة المبيعات (مخرجات)", "239.40")],
    total: "239.40",
  },
  equity: {
    accounts: [account("3101", "رأس المال", "10000.00"), account("3102", "أرصدة افتتاحية", "2930.00")],
    retainedEarnings: "0.00",
    currentYearProfit: "146.14",
    total: "13076.14",
  },
  totalLiabilitiesAndEquity: "13315.54",
  balanced: true,
};

// W6-14 (November) with the Week 9 keys (accounting-reports.txt 3): one-rate documents, nothing exempt); dates echoed.
// The W9-10 answer (exempt parts, «حسب نسبة الضريبة») is tested in vat-report.spec.js.
const VAT = {
  outputTax: "191.52",
  inputTax: "189.00",
  netVat: "2.52",
  taxableSales: "1368.00",
  taxablePurchases: "1350.00",
  exemptSales: "0.00",
  exemptPurchases: "0.00",
  byRate: [{ taxPercent: "14", taxableSales: "1368.00", salesTax: "191.52", taxablePurchases: "1350.00", purchasesTax: "189.00" }],
  documents: [
    { type: "PI", id: "pi1", code: "PI-2026-000001", date: "2026-11-24", taxableAmount: "1350.00", exemptAmount: "0.00", taxValue: "189.00" },
    { type: "SI", id: "si1", code: "SI-2026-000001", date: "2026-11-27", taxableAmount: "855.00", exemptAmount: "0.00", taxValue: "119.70" },
    { type: "SR", id: "sr1", code: "SR-2026-000001", date: "2026-11-27", taxableAmount: "-171.00", exemptAmount: "0.00", taxValue: "-23.94" },
    { type: "SI", id: "si3", code: "SI-2026-000003", date: "2026-11-30", taxableAmount: "684.00", exemptAmount: "0.00", taxValue: "95.76" },
  ],
  matchesLedger: true,
};

// W6-15 (customers); type + asOf echoed. Suppliers: rows [] (W6-15b).
const CUSTOMER = { id: "c1", code: "CUS-741586", name: "صيدلية الشفاء" };
const SUPPLIER = { id: "s1", code: "SUP-369831", name: "النيل" };
const AGING_ROW = {
  partyId: "c1",
  code: "CUS-741586",
  name: "صيدلية الشفاء",
  balance: "859.52",
  d0_30: "779.76",
  d31_60: "79.76",
  d61_90: "0.00",
  over90: "0.00",
  advance: "0.00",
  oldestDocument: "SI-2026-000001",
  oldestDays: 31,
};
const AGING_TOTALS = { balance: "859.52", d0_30: "779.76", d31_60: "79.76", d61_90: "0.00", over90: "0.00", advance: "0.00" };
const ZERO_TOTALS = { balance: "0.00", d0_30: "0.00", d31_60: "0.00", d61_90: "0.00", over90: "0.00", advance: "0.00" };

// GET <pathname> → build(params) (a later route wins: a test may answer another fixture from then on).
async function mockReport(page, pathname, build) {
  await page.route(
    (url) => url.origin === API_URL && url.pathname === pathname,
    (route) => {
      const params = Object.fromEntries(new URL(route.request().url()).searchParams);
      return route.fulfill({ headers: CORS, json: { message: "ok", data: build(params) } });
    },
  );
}

const incomeAnswer = (fixture) => (params) => ({
  dateFrom: params.dateFrom ?? null,
  dateTo: params.dateTo ?? null,
  branchId: params.branchId ?? null,
  ...fixture,
});
const balanceAnswer = (fixture) => (params) => ({ asOf: params.asOf ?? TODAY, ...fixture });
const vatAnswer = (fixture) => (params) => ({ dateFrom: params.dateFrom ?? null, dateTo: params.dateTo ?? null, ...fixture });
const agingAnswer = (params) => ({
  type: params.type,
  asOf: params.asOf ?? TODAY,
  rows: params.type === "customers" ? [AGING_ROW] : [],
  totals: params.type === "customers" ? AGING_TOTALS : ZERO_TOTALS,
});

// Records every GET of the paths: { path, params }.
function recordRequests(page, prefix) {
  const requests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === API_URL && url.pathname.startsWith(prefix)) {
      requests.push({ path: url.pathname, params: Object.fromEntries(url.searchParams) });
    }
  });
  return requests;
}

async function openReports(page, path, user = FAKE_USER) {
  await openMocked(
    page,
    path,
    async () => {
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/customer", [CUSTOMER]);
      await mockGet(page, "/supplier", [SUPPLIER]);
      await mockReport(page, "/reports/income-statement", incomeAnswer(INCOME));
      await mockReport(page, "/reports/balance-sheet", balanceAnswer(BALANCE));
      await mockReport(page, "/reports/vat", vatAnswer(VAT));
      await mockReport(page, "/reports/aging", agingAnswer);
    },
    user,
  );
}

const rowOf = (page, text) => page.locator("main").getByRole("row").filter({ hasText: text });

test("قائمة الدخل: this month by default, the W6-11 numbers, the ledger link, presets, includeZero, a loss in red", async ({
  page,
}) => {
  const requests = recordRequests(page, "/reports/");
  await openAllSidebarGroups(page);
  await openReports(page, "/");
  await page.getByRole("navigation").getByRole("link", { name: "قائمة الدخل" }).click();
  await expect(page.getByRole("heading", { name: "قائمة الدخل" })).toBeVisible();
  const main = page.locator("main");

  await expect(rowOf(page, "صافي الربح")).toContainText("81.86");
  expect(requests[0]).toEqual({ path: "/reports/income-statement", params: CURRENT_MONTH });

  await expect(rowOf(page, "إجمالي الإيرادات")).toContainText("1,368.00");
  await expect(rowOf(page, "إجمالي تكلفة المبيعات")).toContainText("1,036.14");
  await expect(rowOf(page, "مجمل الربح")).toContainText("331.86");
  await expect(rowOf(page, "إجمالي المصروفات")).toContainText("250.00");
  await expect(rowOf(page, "مردودات المبيعات")).toContainText("-171.00");
  await expect(rowOf(page, "صافي الربح")).toHaveClass(/text-green-700/);
  await expect(main.getByText(/^صافي الربح 81\.86/)).toBeVisible();
  await expect(main.getByRole("link", { name: "المبيعات", exact: true })).toHaveAttribute(
    "href",
    `/accounts/acc-4101/ledger?dateFrom=${CURRENT_MONTH.dateFrom}&dateTo=${CURRENT_MONTH.dateTo}`,
  );
  await expect(page.getByRole("button", { name: "الشهر ده" })).toHaveAttribute("aria-pressed", "true");

  // الشهر اللي فات → its 1st → its last day.
  await page.getByRole("button", { name: "الشهر اللي فات" }).click();
  await expect.poll(() => requests.at(-1)).toEqual({ path: "/reports/income-statement", params: LAST_MONTH });
  await expect(page.getByRole("button", { name: "الشهر اللي فات" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("إلى تاريخ")).toHaveValue(LAST_MONTH.dateTo.split("-").reverse().join("/"));

  // includeZero → "true", sent only when checked.
  await page.getByLabel("إظهار الحسابات بدون حركة").check();
  await expect
    .poll(() => requests.at(-1))
    .toEqual({ path: "/reports/income-statement", params: { ...LAST_MONTH, includeZero: "true" } });

  // A loss: "صافي الخسارة" in red, the server's minus kept.
  await mockReport(page, "/reports/income-statement", incomeAnswer(INCOME_LOSS));
  await page.getByLabel("إظهار الحسابات بدون حركة").uncheck();
  await expect(rowOf(page, "صافي الخسارة")).toContainText("-120.00");
  await expect(rowOf(page, "صافي الخسارة")).toHaveClass(/text-red-700/);
  await expect(main.getByText(/^صافي الخسارة -120\.00/)).toBeVisible();
  await expect(rowOf(page, "صافي الربح")).toHaveCount(0);
});

test("الميزانية: asOf = today, the W6-13 totals + the two profit rows, balanced ✓, then a not-balanced answer", async ({
  page,
}) => {
  const requests = recordRequests(page, "/reports/");
  await openReports(page, "/reports/balance-sheet");
  await expect(page.getByText(/^الميزانية متوازنة ✓/)).toContainText("13,315.54");
  expect(requests[0]).toEqual({ path: "/reports/balance-sheet", params: { asOf: TODAY } });

  await expect(rowOf(page, "إجمالي الأصول")).toContainText("13,315.54");
  await expect(rowOf(page, "إجمالي الخصوم").first()).toContainText("239.40");
  await expect(rowOf(page, "إجمالي حقوق الملكية")).toContainText("13,076.14");
  await expect(rowOf(page, "أرباح مرحلة (السنين اللي فاتت)")).toContainText("0.00");
  await expect(rowOf(page, "ربح السنة الحالية")).toContainText("146.14");
  await expect(rowOf(page, "إجمالي الخصوم وحقوق الملكية")).toContainText("13,315.54");
  await expect(page.locator("main").getByRole("link", { name: "الخزنة الرئيسية" })).toHaveAttribute(
    "href",
    `/accounts/acc-1101/ledger?dateTo=${TODAY}`,
  );

  await mockReport(page, "/reports/balance-sheet", balanceAnswer({ ...BALANCE, balanced: false }));
  await page.getByLabel("إظهار الحسابات بدون حركة").check();
  await expect.poll(() => requests.at(-1)).toEqual({ path: "/reports/balance-sheet", params: { asOf: TODAY, includeZero: "true" } });
  await expect(page.getByText(/الميزانية مش متوازنة: بلّغ الدعم الفني/)).toBeVisible();
  await expect(page.getByRole("link", { name: "فتح فحص السلامة" })).toHaveAttribute("href", "/integrity-check");
  await expect(page.getByText(/^الميزانية متوازنة ✓/)).toHaveCount(0);
});

test("تقرير الضريبة: the W6-14 cards, the SR row negative + its link, then a matchesLedger false answer", async ({ page }) => {
  const requests = recordRequests(page, "/reports/");
  await openReports(page, "/reports/vat");
  const net = page.getByRole("region", { name: "صافي الضريبة" });
  await expect(net).toContainText("2.52");
  await expect(net).toContainText("مستحقة لمصلحة الضرائب");
  expect(requests[0]).toEqual({ path: "/reports/vat", params: CURRENT_MONTH });

  await expect(page.getByRole("region", { name: "ضريبة المبيعات (مخرجات)" })).toContainText("191.52");
  await expect(page.getByRole("region", { name: "ضريبة المشتريات (مدخلات)" })).toContainText("189.00");
  await expect(page.getByRole("region", { name: "المبيعات الخاضعة" })).toContainText("1,368.00");
  await expect(page.getByRole("region", { name: "المشتريات الخاضعة" })).toContainText("1,350.00");

  const returnRow = rowOf(page, "SR-2026-000001");
  await expect(returnRow).toContainText("مرتجع بيع");
  await expect(returnRow).toContainText("-171.00");
  await expect(returnRow).toContainText("-23.94");
  await expect(returnRow.getByRole("link", { name: "SR-2026-000001" })).toHaveAttribute("href", "/sales-returns/sr1");
  await expect(page.getByText(/مش مطابقة للقيود/)).toHaveCount(0);

  await mockReport(page, "/reports/vat", vatAnswer({ ...VAT, matchesLedger: false }));
  await page.getByRole("button", { name: "الشهر اللي فات" }).click();
  await expect.poll(() => requests.at(-1)).toEqual({ path: "/reports/vat", params: LAST_MONTH });
  await expect(page.getByText(/^الضريبة في المستندات مش مطابقة للقيود/)).toBeVisible();
});

test("أعمار الديون: customers + today by default, the W6-15 row + totals, the statement link, suppliers, a bad type", async ({
  page,
}) => {
  const requests = recordRequests(page, "/reports/");
  await openReports(page, "/reports/aging");
  const row = rowOf(page, "صيدلية الشفاء");
  await expect(row).toContainText("859.52");
  expect(requests[0]).toEqual({ path: "/reports/aging", params: { type: "customers", asOf: TODAY } });

  await expect(row).toContainText("779.76");
  await expect(row).toContainText("79.76");
  await expect(row).toContainText("SI-2026-000001");
  await expect(row).toContainText("من 31 يوم");
  await expect(row.getByRole("link", { name: "صيدلية الشفاء" })).toHaveAttribute(
    "href",
    `/customers/c1/statement?dateTo=${TODAY}`,
  );
  const totalRow = rowOf(page, "الإجمالي");
  await expect(totalRow).toContainText("859.52");
  await expect(totalRow).toContainText("779.76");
  await expect(page.getByText("1 عميل")).toBeVisible();

  // A customer filter → customerId; switching to الموردين clears it and sends type=suppliers only.
  await page.getByRole("combobox", { name: "العميل" }).click();
  await page.getByRole("option", { name: /صيدلية الشفاء/ }).click();
  await expect.poll(() => requests.at(-1)?.params.customerId).toBe("c1");
  await page.getByRole("radio", { name: /^الموردين/ }).check();
  await expect.poll(() => requests.at(-1)).toEqual({ path: "/reports/aging", params: { type: "suppliers", asOf: TODAY } });
  await expect(page.getByText("مفيش ديون للموردين في التاريخ ده")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "المورد" })).toHaveValue("كل الموردين");
  await expect(page.getByRole("combobox", { name: "العميل" })).toHaveCount(0);

  // A VALIDATION_FAILED type → the page's own text.
  allowConsoleErrorOnce(page, /status of 400/);
  await mockStatus(page, "/reports/aging", 400, {
    statusCode: 400,
    message: ["type must be one of the following values: customers, suppliers"],
    error: "Bad Request",
    code: "VALIDATION_FAILED",
    field: "type",
  });
  await page.getByRole("radio", { name: /^العملاء/ }).check();
  await expect(page.getByText("اختار عملاء أو موردين")).toBeVisible();
});

test("a statement opened from a link starts on its dates; the first change clears the query", async ({ page }) => {
  const requests = recordRequests(page, "/customer/c1/statement");
  await openMocked(page, "/customers/c1/statement?dateTo=2026-12-28", async () => {
    await mockGet(page, "/customer/c1/statement", {
      customer: { ...CUSTOMER, creditLimit: "0.00", balance: "859.52" },
      openingBalance: "0.00",
      lines: [],
      totalDebit: "0.00",
      totalCredit: "0.00",
      closingBalance: "859.52",
    });
  });
  await expect(page.getByRole("heading", { name: /كشف حساب عميل/ })).toBeVisible();
  expect(requests[0]).toEqual({ path: "/customer/c1/statement", params: { dateTo: "2026-12-28" } });
  await expect(page.getByLabel("إلى تاريخ")).toHaveValue("28/12/2026");

  await page.getByLabel("من تاريخ").fill("01/12/2026");
  await expect
    .poll(() => requests.at(-1))
    .toEqual({ path: "/customer/c1/statement", params: { dateFrom: "2026-12-01", dateTo: "2026-12-28" } });
  await expect(page).toHaveURL(/\/customers\/c1\/statement$/);
});

test("بياع: none of the 4 links in الحسابات, and /reports/vat by URL is refused", async ({ page }) => {
  await openAllSidebarGroups(page);
  await openMocked(page, "/", async () => {}, SALES_USER);
  const nav = page.getByRole("navigation");
  await expect(nav.getByRole("link", { name: "الرئيسية" })).toBeVisible();
  for (const name of ["قائمة الدخل", "الميزانية", "تقرير الضريبة", "أعمار الديون"]) {
    await expect(nav.getByRole("link", { name }), name).toHaveCount(0);
  }
  await page.goto("/reports/vat");
  await expect(page.getByRole("heading", { name: NO_PAGE_PERMISSION })).toBeVisible();
});

test("تصدير Excel downloads «قائمة الدخل <today>.xlsx»", async ({ page }) => {
  await openReports(page, "/reports/income-statement");
  await expect(rowOf(page, "صافي الربح")).toContainText("81.86");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير Excel" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`قائمة الدخل ${TODAY}.xlsx`);
  const bytes = await readFile(await file.path());
  expect(bytes.subarray(0, 2).toString()).toBe("PK");
  await expect(page.getByText("تعذر تصدير الملف، حاول تاني")).toHaveCount(0);
});
