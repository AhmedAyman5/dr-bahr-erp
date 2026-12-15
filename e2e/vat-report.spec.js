// Week 9 (Prompt 92): تقرير الضريبة with the exempt part and the tax per rate (FRONTEND_WEEK9_READ_FIRST 0.13 +
// PART 4 A, ../backend/doc/week6/accounting-reports.txt 3), week9flow W9-10).
//   - mocked: the W9-10 answer → the 7 cards, «حسب نسبة الضريبة» (incl. «معفي (0%)»), the «معفي» column, a negative
//     return, the gray line under the documents, the print and the Excel sections, then a matchesLedger false answer;
//   - REAL (read only on the report): a sales invoice of the test's own SERVICE products (304 @ 14 + 760 @ 0, like
//     SI-2026-000008) posted on its own 2001 day → the API lists it 304.00 / 760.00 / 42.56, its exempt part is in
//     exemptSales and the 0% row, the rows with a rate > 0 add up to taxableSales / outputTax (the test sums, never
//     the screen), and the screen shows exactly the API's numbers. Cleanup: the invoice cancelled (net 0), the rest
//     deleted (a CANCELLED e2e invoice is an allowed leftover).
import { readFile } from "node:fs/promises";
import {
  test,
  expect,
  API_URL,
  API_DOWN_MESSAGE,
  isApiUp,
  apiLogin,
  setSession,
  getE2eCustomer,
  deleteByTag,
  deleteProductsByTag,
  randomTag,
  typedDate,
} from "./helpers";
import { CORS, openMocked } from "./permission-fixtures";
import { apiClient } from "./oracle-helpers";
import { excelSections, rateLabel } from "../src/pages/VatReport/vatReportRows.js";
import { formatMoney } from "../src/utils/format.js";

test.use({ timezoneId: "Africa/Cairo" });

// W9-10 (07/12/2026), the doc's answer (ids added).
const W9_10 = {
  dateFrom: "2026-12-07",
  dateTo: "2026-12-07",
  outputTax: "244.65",
  inputTax: "33.60",
  netVat: "211.05",
  taxableSales: "1747.50",
  taxablePurchases: "240.00",
  exemptSales: "142.50",
  exemptPurchases: "760.00",
  byRate: [
    { taxPercent: "0", taxableSales: "142.50", salesTax: "0.00", taxablePurchases: "760.00", purchasesTax: "0.00" },
    { taxPercent: "14", taxableSales: "1747.50", salesTax: "244.65", taxablePurchases: "240.00", purchasesTax: "33.60" },
  ],
  documents: [
    { type: "PI", id: "pi2", code: "PI-2026-000002", date: "2026-12-07", taxableAmount: "240.00", exemptAmount: "760.00", taxValue: "33.60" },
    { type: "SI", id: "si5", code: "SI-2026-000005", date: "2026-12-07", taxableAmount: "710.00", exemptAmount: "0.00", taxValue: "99.40" },
    { type: "SI", id: "si6", code: "SI-2026-000006", date: "2026-12-07", taxableAmount: "1300.00", exemptAmount: "0.00", taxValue: "182.00" },
    { type: "SI", id: "si7", code: "SI-2026-000007", date: "2026-12-07", taxableAmount: "150.00", exemptAmount: "0.00", taxValue: "21.00" },
    { type: "SI", id: "si8", code: "SI-2026-000008", date: "2026-12-07", taxableAmount: "304.00", exemptAmount: "760.00", taxValue: "42.56" },
    { type: "SR", id: "sr2", code: "SR-2026-000002", date: "2026-12-07", taxableAmount: "-650.00", exemptAmount: "0.00", taxValue: "-91.00" },
    { type: "SR", id: "sr3", code: "SR-2026-000003", date: "2026-12-07", taxableAmount: "-66.50", exemptAmount: "-617.50", taxValue: "-9.31" },
  ],
  matchesLedger: true,
};
const EXEMPT_NOTE = "المستندات اللي كل أصنافها معفية مش بتظهر هنا، بس قيمتها محسوبة في «المعفاة»";

async function mockVat(page, answer) {
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/reports/vat",
    (route) => route.fulfill({ headers: CORS, json: { message: "ok", data: answer } }),
  );
}

const rowOf = (page, text) => page.locator("main").getByRole("row").filter({ hasText: text });
// The two tables of the report: «حسب نسبة الضريبة» first, then «المستندات».
const rateTable = (page) => page.locator("main table:visible").nth(0);
const documentsTable = (page) => page.locator("main table:visible").nth(1);

// A visible table's body → [[cell text, …], …].
function tableRows(table) {
  return table
    .locator("tbody tr")
    .evaluateAll((rows) => rows.map((row) => Array.from(row.querySelectorAll("td"), (cell) => cell.textContent.trim())));
}

test("W9-10 mocked: 7 cards, «حسب نسبة الضريبة» with «معفي (0%)», the «معفي» column, a negative return, the gray line", async ({
  page,
}) => {
  await openMocked(page, "/reports/vat", () => mockVat(page, W9_10));
  await expect(page.getByRole("region", { name: "صافي الضريبة" })).toContainText("211.05");

  const cards = {
    "ضريبة المبيعات (مخرجات)": "244.65",
    "ضريبة المشتريات (مدخلات)": "33.60",
    "المبيعات الخاضعة": "1,747.50",
    "المبيعات المعفاة": "142.50",
    "المشتريات الخاضعة": "240.00",
    "المشتريات المعفاة": "760.00",
  };
  for (const [title, value] of Object.entries(cards)) {
    await expect(page.getByRole("region", { name: title })).toContainText(value);
  }

  await expect(page.getByRole("heading", { name: "حسب نسبة الضريبة" })).toBeVisible();
  await expect(rateTable(page).locator("thead")).toContainText("النسبة");
  expect(await tableRows(rateTable(page))).toEqual([
    ["معفي (0%)", "142.50", "0.00", "760.00", "0.00"],
    ["14%", "1,747.50", "244.65", "240.00", "33.60"],
  ]);

  const headers = await documentsTable(page).locator("thead th").allTextContents();
  expect(headers.map((text) => text.trim())).toEqual(["النوع", "الرقم", "التاريخ", "الخاضع للضريبة", "معفي", "الضريبة"]);
  await expect(documentsTable(page).locator("tbody tr")).toHaveCount(7);
  const invoice = await rowOf(page, "SI-2026-000008").locator("td").allTextContents();
  expect(invoice.slice(3)).toEqual(["304.00", "760.00", "42.56"]);
  const ret = await rowOf(page, "SR-2026-000003").locator("td").allTextContents();
  expect(ret.slice(3)).toEqual(["-66.50", "-617.50", "-9.31"]);
  await expect(rowOf(page, "SR-2026-000003").getByRole("link", { name: "SR-2026-000003" })).toHaveAttribute(
    "href",
    "/sales-returns/sr3",
  );
  await expect(page.locator("main").getByText(EXEMPT_NOTE)).toBeVisible();
  await expect(page.getByText(/مش مطابقة للقيود/)).toHaveCount(0);

  // The table fits 1280 (sidebar open): no sideways scroll.
  await page.setViewportSize({ width: 1280, height: 720 });
  const wrapper = documentsTable(page).locator("xpath=..");
  expect(await wrapper.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);

  // The print: the new cards, the rates table, the column and the gray line are on the printed page.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("region", { name: "المبيعات المعفاة" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "حسب نسبة الضريبة" })).toBeVisible();
  await expect(rateTable(page)).toContainText("معفي (0%)");
  await expect(documentsTable(page).locator("thead")).toContainText("معفي");
  await expect(page.locator("main").getByText(EXEMPT_NOTE)).toBeVisible();
  await page.emulateMedia({ media: "screen" });

  // The Excel file downloads (its sections: the Node test below).
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير Excel" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^تقرير الضريبة \d{4}-\d{2}-\d{2}\.xlsx$/);
  expect((await readFile(await file.path())).subarray(0, 2).toString()).toBe("PK");
});

test("W9-10 mocked: matchesLedger false → the same amber warning", async ({ page }) => {
  await openMocked(page, "/reports/vat", () => mockVat(page, { ...W9_10, matchesLedger: false }));
  await expect(page.getByText(/^الضريبة في المستندات مش مطابقة للقيود/)).toBeVisible();
  await expect(page.getByRole("region", { name: "المبيعات المعفاة" })).toContainText("142.50");
});

test("Excel sections (Node): the 2 exempt rows, «حسب نسبة الضريبة», the «معفي» column", () => {
  const sections = excelSections(W9_10);
  expect(sections.map((section) => section.title)).toEqual(["الملخص", "حسب نسبة الضريبة", "المستندات"]);
  const summary = sections[0].rows.map((row) => [row.label, row.amount ?? null]);
  expect(summary).toContainEqual(["المبيعات المعفاة", "142.50"]);
  expect(summary).toContainEqual(["المشتريات المعفاة", "760.00"]);
  const rates = sections[1];
  expect(rates.columns.map((column) => column.header)).toEqual([
    "النسبة",
    "المبيعات الخاضعة",
    "ضريبة المبيعات",
    "المشتريات الخاضعة",
    "ضريبة المشتريات",
  ]);
  expect(rates.rows.map((row) => rates.columns.map((column) => column.value(row)))).toEqual([
    ["معفي (0%)", "142.50", "0.00", "760.00", "0.00"],
    ["14%", "1747.50", "244.65", "240.00", "33.60"],
  ]);
  const documents = sections[2];
  expect(documents.columns.map((column) => column.header)).toEqual(["النوع", "الرقم", "التاريخ", "الخاضع للضريبة", "معفي", "الضريبة"]);
  const sr3 = documents.rows.find((row) => row.code === "SR-2026-000003");
  expect(documents.columns.slice(3).map((column) => column.value(sr3))).toEqual(["-66.50", "-617.50", "-9.31"]);
  expect([rateLabel("0"), rateLabel("14"), rateLabel("12.50")]).toEqual(["معفي (0%)", "14%", "12.5%"]);
});

// ---------------------------------------------------------------- real API

// Its own day (no other spec posts on it): the report of that day holds only this test's invoice.
const VAT_DAY = "2001-06-17";

test.describe("with backend: the VAT report = the API (exempt part + rates)", () => {
  let tag;
  let session;
  let api;

  test.beforeEach(async ({ request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    api = apiClient(request, session.access_token);
  });

  test.afterEach(async ({ request }) => {
    if (!tag || !api) return;
    const token = session.access_token;
    const items = (await api.get(`/sales-invoices?search=${encodeURIComponent(`e2e-vat-${tag}`)}&pageSize=100`)).items;
    for (const invoice of items) {
      if (invoice.status === "POSTED") await api.tryCall("POST", `/sales-invoices/${invoice.id}/cancel`);
      if (invoice.status === "DRAFT") await api.tryCall("DELETE", `/sales-invoices/${invoice.id}`);
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  test("a posted 14 % + 0 % invoice: listed 304 / 760 / 42.56, its exempt part in exemptSales + the 0% row, screen = API", async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    const customer = await getE2eCustomer(request, session.access_token);
    const branch = await api.post("/branch", { name: `فرع تقرير الضريبة ${tag}` });
    const warehouse = await api.post(`/inventory/branch/${branch.id}`, { name: `مخزن تقرير الضريبة ${tag}`, address: "عنوان" });
    const piece = await api.post("/item-unit", { name: `قطعة تقرير الضريبة ${tag}` });
    const category = await api.post("/categories", { name: `تصنيف تقرير الضريبة ${tag}` });
    const service = (name, price, taxPercent) =>
      api.post("/products", {
        name: `${name} ${tag}`,
        categoryId: category.id,
        primaryItemUnitId: piece.id,
        retailPrice: price,
        wholesalePrice: price,
        bulkWholesalePrice: price,
        taxPercent,
        itemType: "SERVICE",
      });
    const taxed = await service("خدمة خاضعة", 304, 14);
    const exempt = await service("خدمة معفية", 760, 0);
    const draft = await api.post("/sales-invoices", {
      invoiceDate: VAT_DAY,
      paymentType: "CASH",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: 0,
      notes: `e2e-vat-${tag} تقرير الضريبة`,
      lines: [
        { productId: taxed.id, itemUnitId: piece.id, quantity: 1, unitPrice: 304, taxPercent: 14 },
        { productId: exempt.id, itemUnitId: piece.id, quantity: 1, unitPrice: 760, taxPercent: 0 },
      ],
    });
    const invoice = await api.post(`/sales-invoices/${draft.id}/post`);
    expect(invoice.status).toBe("POSTED");

    await setSession(page, session.access_token, session.user);
    await page.goto("/reports/vat");
    await expect(page.getByRole("region", { name: "صافي الضريبة" })).toBeVisible();
    const answered = page.waitForResponse(
      (res) => res.url().startsWith(`${API_URL}/reports/vat?`) && res.url().includes(`dateFrom=${VAT_DAY}`) && res.url().includes(`dateTo=${VAT_DAY}`),
    );
    await page.getByLabel("من تاريخ").fill(typedDate(VAT_DAY));
    await page.getByLabel("إلى تاريخ").fill(typedDate(VAT_DAY));
    const data = (await (await answered).json()).data;

    // The API: the invoice split 304 / 760 / 42.56; its 760 inside exemptSales and the 0% row.
    const listed = data.documents.find((row) => row.code === invoice.code);
    expect(listed, `${invoice.code} in ${JSON.stringify(data.documents)}`).toMatchObject({
      type: "SI",
      taxableAmount: "304.00",
      exemptAmount: "760.00",
      taxValue: "42.56",
    });
    const zero = data.byRate.find((row) => Number(row.taxPercent) === 0);
    expect(zero, JSON.stringify(data.byRate)).toBeTruthy();
    expect(Number(data.exemptSales)).toBeGreaterThanOrEqual(760);
    expect(zero.taxableSales).toBe(data.exemptSales);
    expect(zero.salesTax).toBe("0.00");
    // The rows with a rate > 0 add up to the summary (the test sums in cents; the screen never does).
    const cents = (value) => Math.round(Number(value) * 100);
    const taxedRows = data.byRate.filter((row) => Number(row.taxPercent) > 0);
    expect(taxedRows.reduce((sum, row) => sum + cents(row.taxableSales), 0)).toBe(cents(data.taxableSales));
    expect(taxedRows.reduce((sum, row) => sum + cents(row.salesTax), 0)).toBe(cents(data.outputTax));
    expect(taxedRows.reduce((sum, row) => sum + cents(row.taxablePurchases), 0)).toBe(cents(data.taxablePurchases));
    expect(taxedRows.reduce((sum, row) => sum + cents(row.purchasesTax), 0)).toBe(cents(data.inputTax));
    expect(data.matchesLedger).toBe(true);

    // The screen = the API, exactly.
    for (const [title, key] of [
      ["المبيعات الخاضعة", "taxableSales"],
      ["المبيعات المعفاة", "exemptSales"],
      ["المشتريات الخاضعة", "taxablePurchases"],
      ["المشتريات المعفاة", "exemptPurchases"],
      ["ضريبة المبيعات (مخرجات)", "outputTax"],
      ["صافي الضريبة", "netVat"],
    ]) {
      await expect(page.getByRole("region", { name: title })).toContainText(formatMoney(data[key]));
    }
    expect(await tableRows(rateTable(page))).toEqual(
      data.byRate.map((row) => [
        rateLabel(row.taxPercent),
        formatMoney(row.taxableSales),
        formatMoney(row.salesTax),
        formatMoney(row.taxablePurchases),
        formatMoney(row.purchasesTax),
      ]),
    );
    const cells = await rowOf(page, invoice.code).locator("td").allTextContents();
    expect(cells.slice(3)).toEqual(["304.00", "760.00", "42.56"]);
    console.log(`VAT ${VAT_DAY}: ${JSON.stringify({ ...data, documents: data.documents.map((row) => row.code) })}`);
  });
});
