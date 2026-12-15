// Week 9 (Prompt 91), REAL API: a tax rate per line, the week's money test. The numbers are week9flow's story
// (../backend/doc/week9/week9flow.txt W9-3 … W9-7, tax-per-line.txt worked examples 1, 2, 3, 4):
//   - a sales quotation typed on the SCREEN: brush 180 @14 + paste 4 × 35 @14 + electric 650 @0 + a service fee
//     150 whose product says 14 but the line is changed to 0, 5 % off → the preview = the server = the details screen:
//     1,120 / 56 / 42.56 / 1,106.56, taxes 760.00 @0 + 304.00 @14; convert → the invoice keeps the line rates; post;
//   - a sales return of 2 paste + 1 electric typed on the screen: the invoice lines' rates read only → 720 / 36 /
//     9.31 / 693.31, taxes 617.50 @0 + 66.50 @14;
//   - a purchase invoice typed on the screen: 12 paste × 20 @14 + 2 electric × 380 @0 → 1,000 / 33.60 / 1,033.60;
//     post → the average cost WITHOUT the tax (paste 28 @ 25 + 12 @ 20 = 23.5; electric 2 @ 400 + 2 @ 380 = 390), also
//     on the item card; a LINKED purchase return shows the invoice lines' rates read only;
//   - an old-style document (an API body with the header 14, like an old screen): one rate, the old numbers
//     (830 → 116.20 → 946.20), and a PATCH from the screen sends the stored line rates, never a header rate.
// The test's own branch / warehouse / products (tag in the names), the PERMANENT customer / supplier, documents dated
// 2001 with "e2e-tx-<tag>" in their notes. Cleanup: returns (DRAFT deleted, POSTED cancelled) before their invoices
// (POSTED cancelled, DRAFT deleted); quotations not converted are deleted (a CONVERTED one is an allowed leftover).
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  getE2eCustomer,
  getE2eSupplier,
  deleteByTag,
  deleteProductsByTag,
  randomTag,
  typedDate,
  API_DOWN_MESSAGE,
  API_URL,
  TEST_DOC_DATE,
} from "./helpers";
import { apiClient, screenTotals, totalsRow } from "./oracle-helpers";
import { formatMoney } from "../src/utils/format.js";

test.use({ timezoneId: "Africa/Cairo" });

const MULTIPLE = "الضريبة (متعددة)";

// A server taxes array → plain numbers (to compare with the doc's).
function taxesOf(document) {
  return (document.taxes ?? []).map((row) => [Number(row.taxPercent), Number(row.taxableAmount), Number(row.taxValue)]);
}

// The rows of the visible taxes table (role table "الضريبة حسب النسبة") inside the totals box → [["14%", "304.00", "42.56"], …].
async function screenTaxes(page) {
  const table = page
    .getByRole("group", { name: "الإجماليات" })
    .locator("visible=true")
    .first()
    .getByRole("table", { name: "الضريبة حسب النسبة" });
  await expect(table).toBeVisible();
  return table.locator("tbody tr").evaluateAll((rows) =>
    rows.map((row) => Array.from(row.querySelectorAll("td"), (cell) => cell.textContent.trim())),
  );
}

// The same rows as the screen should show them, from a server answer.
function expectedTaxRows(document) {
  return document.taxes.map((row) => [
    Number(row.taxPercent) === 0 ? "معفي (0%)" : `${Number(row.taxPercent)}%`,
    formatMoney(row.taxableAmount),
    formatMoney(row.taxValue),
  ]);
}

async function pickSearchOption(page, combobox, text) {
  await combobox.fill(text);
  await page.getByRole("listbox").getByRole("option", { name: new RegExp(text) }).first().click();
}

test.describe("with backend: a tax rate per line (Week 9)", () => {
  let tag;
  let session;
  let api;
  let customer;
  let supplier;
  let branch;
  let warehouse;
  let piece;
  const products = {};

  const tagText = () => `e2e-tx-${tag}`;

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    api = apiClient(request, session.access_token);
    customer = await getE2eCustomer(request, session.access_token);
    supplier = await getE2eSupplier(request, session.access_token);
    branch = await api.post("/branch", { name: `فرع ضريبة السطر ${tag}` });
    warehouse = await api.post(`/inventory/branch/${branch.id}`, { name: `مخزن ضريبة السطر ${tag}`, address: "عنوان" });
    piece = await api.post("/item-unit", { name: `قطعة ضريبة ${tag}` });
    const category = await api.post("/categories", { name: `تصنيف ضريبة السطر ${tag}` });
    const make = (key, name, price, taxPercent, extra = {}) =>
      api
        .post("/products", {
          name: `${name} ${tag}`,
          categoryId: category.id,
          primaryItemUnitId: piece.id,
          retailPrice: price,
          wholesalePrice: price,
          bulkWholesalePrice: price,
          taxPercent,
          ...extra,
        })
        .then((item) => (products[key] = item));
    await make("brush", "فرشة ضريبة", 180, 14);
    await make("paste", "معجون ضريبة", 35, 14);
    await make("electric", "كهربائية ضريبة", 650, 0);
    await make("fee", "أجرة ضريبة", 150, 14, { itemType: "SERVICE" });
    for (const [key, quantity, costPrice] of [
      ["brush", 46, 10.6818],
      ["paste", 28, 25],
      ["electric", 2, 400],
    ]) {
      await api.post(`/product-inventory/inventory/${warehouse.id}`, { productId: products[key].id, quantity, costPrice });
    }
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!tag || !api) return;
    const token = session.access_token;
    const search = `search=${encodeURIComponent(tagText())}&pageSize=100`;
    const salesInvoices = (await api.get(`/sales-invoices?${search}`)).items;
    for (const invoice of salesInvoices) {
      for (const item of (await api.get(`/sales-returns?salesInvoiceId=${invoice.id}&pageSize=100`)).items) {
        if (item.status === "POSTED") await api.tryCall("POST", `/sales-returns/${item.id}/cancel`);
        if (item.status === "DRAFT") await api.tryCall("DELETE", `/sales-returns/${item.id}`);
      }
    }
    for (const invoice of salesInvoices) {
      if (invoice.status === "POSTED") await api.tryCall("POST", `/sales-invoices/${invoice.id}/cancel`);
      if (invoice.status === "DRAFT") await api.tryCall("DELETE", `/sales-invoices/${invoice.id}`);
    }
    for (const quotation of (await api.get(`/sales-quotations?${search}`)).items) {
      if (quotation.status !== "CONVERTED") await api.tryCall("DELETE", `/sales-quotations/${quotation.id}`);
    }
    const purchaseInvoices = (await api.get(`/purchase-invoices?${search}`)).items;
    for (const invoice of purchaseInvoices) {
      for (const item of (await api.get(`/purchase-returns?purchaseInvoiceId=${invoice.id}&pageSize=100`)).items) {
        if (item.status === "POSTED") await api.tryCall("POST", `/purchase-returns/${item.id}/cancel`);
        if (item.status === "DRAFT") await api.tryCall("DELETE", `/purchase-returns/${item.id}`);
      }
    }
    for (const invoice of purchaseInvoices) {
      if (invoice.status === "POSTED") await api.tryCall("POST", `/purchase-invoices/${invoice.id}/cancel`);
      if (invoice.status === "DRAFT") await api.tryCall("DELETE", `/purchase-invoices/${invoice.id}`);
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  // Picks a product on line n of a LinesTable form (+ quantity / price).
  async function fillLine(page, n, product, quantity, price, priceLabel) {
    if (n > 1) await page.getByRole("button", { name: "إضافة بند" }).click();
    await pickSearchOption(page, page.getByRole("combobox", { name: `الصنف — البند ${n}` }), product.name);
    await page.getByLabel(`الكمية — البند ${n}`).fill(String(quantity));
    await page.getByLabel(`${priceLabel} — البند ${n}`).fill(String(price));
  }

  // The details screen's totals = the server's answer (every number formatted as the screen shows it).
  async function expectScreenTotals(page, document, taxLabel) {
    // The details page itself (a lazy page: the form stays on screen until it is ready), not a preview.
    await expect(page.getByRole("heading", { level: 1 })).toContainText(document.code);
    await expect(page.getByRole("group", { name: "الإجماليات" }).locator("visible=true").first()).not.toContainText("معاينة");
    const shown = await screenTotals(page);
    expect(totalsRow(shown, "الإجمالي")).toBe(formatMoney(document.subTotal));
    expect(totalsRow(shown, "الصافي")).toBe(formatMoney(document.netTotal));
    expect(shown[taxLabel], `${taxLabel} in ${JSON.stringify(shown)}`).toBe(formatMoney(document.taxValue));
    expect(await screenTaxes(page)).toEqual(expectedTaxRows(document));
  }

  test("sales: quotation 14 % + 0 % with 5 % off (preview = server = screen) → convert keeps the rates → post → return 693.31", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    // ---- the quotation, typed on the screen ----
    await page.goto("/sales-quotations/new");
    await expect(page.getByRole("heading", { name: "عرض سعر بيع جديد" })).toBeVisible();
    await expect(page.getByLabel("نسبة الضريبة %")).toHaveCount(0);
    await page.getByLabel("تاريخ العرض").fill(typedDate(TEST_DOC_DATE));
    await pickSearchOption(page, page.getByRole("combobox", { name: "العميل" }), customer.name);
    await page.getByLabel("الفرع").selectOption(branch.id);
    await page.getByLabel("المخزن").selectOption(warehouse.id);
    await page.getByLabel("ملاحظات").fill(`${tagText()} عرض بنسب مختلفة`);
    await fillLine(page, 1, products.brush, 1, 180, "سعر البيع");
    await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("14");
    await fillLine(page, 2, products.paste, 4, 35, "سعر البيع");
    await expect(page.getByLabel("الضريبة % — البند 2")).toHaveValue("14");
    await fillLine(page, 3, products.electric, 1, 650, "سعر البيع");
    await expect(page.getByLabel("الضريبة % — البند 3")).toHaveValue("0");
    await fillLine(page, 4, products.fee, 1, 150, "سعر البيع");
    await expect(page.getByLabel("الضريبة % — البند 4")).toHaveValue("14"); // the product's rate…
    await page.getByLabel("الضريبة % — البند 4").fill("0"); // …changed on the line (week9flow W9-3)
    await page.getByLabel("نسبة الخصم %").fill("5");

    // The preview (before saving): the doc's numbers.
    const preview = page.getByRole("group", { name: "الإجماليات" });
    await expect(preview).toContainText(/الإجمالي\s*1,120.00/);
    await expect(preview).toContainText("56.00");
    await expect(preview).toContainText(/الضريبة \(متعددة\)\s*42.56/);
    await expect(preview).toContainText(/الصافي\s*1,106.56/);
    expect(await screenTaxes(page)).toEqual([
      ["معفي (0%)", "760.00", "0.00"],
      ["14%", "304.00", "42.56"],
    ]);

    const created = page.waitForResponse((res) => res.url() === `${API_URL}/sales-quotations` && res.request().method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const body = response.request().postDataJSON();
    expect(body).not.toHaveProperty("taxPercent");
    expect(body.lines.map((line) => line.taxPercent)).toEqual([14, 14, 0, 0]);
    const quotation = (await response.json()).data;
    // The server = the preview.
    expect(Number(quotation.subTotal)).toBe(1120);
    expect(Number(quotation.discountValue)).toBe(56);
    expect(Number(quotation.taxValue)).toBe(42.56);
    expect(Number(quotation.netTotal)).toBe(1106.56);
    expect(quotation.taxPercent).toBeNull();
    expect(taxesOf(quotation)).toEqual([
      [0, 760, 0],
      [14, 304, 42.56],
    ]);
    expect(quotation.lines.map((line) => Number(line.taxPercent))).toEqual([14, 14, 0, 0]);
    // The details screen = the server.
    await expect(page).toHaveURL(new RegExp(`/sales-quotations/${quotation.id}$`));
    await expectScreenTotals(page, quotation, MULTIPLE);

    // ---- convert (nothing about the tax is sent) → the invoice keeps the quotation lines' rates ----
    await api.patch(`/sales-quotations/${quotation.id}/status`, { status: "SENT" });
    await api.patch(`/sales-quotations/${quotation.id}/status`, { status: "ACCEPTED" });
    const converted = await api.post(`/sales-quotations/${quotation.id}/convert-to-invoice`, {
      paymentType: "CREDIT",
      invoiceDate: TEST_DOC_DATE,
    });
    const draftInvoice = converted.invoice;
    expect(draftInvoice.notes).toContain(tagText());
    expect(draftInvoice.lines.map((line) => Number(line.taxPercent))).toEqual([14, 14, 0, 0]);
    expect(Number(draftInvoice.netTotal)).toBe(1106.56);
    await api.post(`/sales-invoices/${draftInvoice.id}/post`);
    const invoice = await api.get(`/sales-invoices/${draftInvoice.id}`);
    expect(invoice.status).toBe("POSTED");
    expect(taxesOf(invoice)).toEqual(taxesOf(quotation));

    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(invoice.code);
    await expectScreenTotals(page, invoice, MULTIPLE);
    const invoiceRows = page.locator("main table:visible").first().locator("tbody tr");
    await expect(invoiceRows.filter({ hasText: products.electric.name })).toContainText("معفي");
    await expect(invoiceRows.filter({ hasText: products.paste.name })).toContainText("14");

    // ---- the return, typed on the screen: the invoice lines' rates, read only ----
    await page.goto(`/sales-returns/new?invoice=${invoice.id}`);
    const returnRow = (product) => page.locator("main table:visible tbody tr").filter({ hasText: product.name });
    await expect(returnRow(products.paste).getByTestId("return-line-rate")).toHaveText("14");
    await expect(returnRow(products.electric).getByTestId("return-line-rate")).toHaveText("معفي");
    await expect(page.getByLabel(/^الضريبة % — البند/)).toHaveCount(0);
    await page.getByLabel("تاريخ المرتجع").fill(typedDate(TEST_DOC_DATE));
    await page.getByLabel("ملاحظات").fill(`${tagText()} مرتجع بنسب مختلفة`);
    await returnRow(products.paste).getByLabel(/كمية المرتجع/).fill("2");
    await returnRow(products.electric).getByLabel(/كمية المرتجع/).fill("1");
    const returnPreview = page.getByRole("group", { name: "الإجماليات" });
    await expect(returnPreview).toContainText(/الإجمالي\s*720.00/);
    await expect(returnPreview).toContainText(/من الفاتورة\s*36.00/);
    await expect(returnPreview).toContainText(/الضريبة \(متعددة\)\s*من الفاتورة\s*9.31/);
    await expect(returnPreview).toContainText(/الصافي\s*693.31/);
    expect(await screenTaxes(page)).toEqual([
      ["معفي (0%)", "617.50", "0.00"],
      ["14%", "66.50", "9.31"],
    ]);

    const returned = page.waitForResponse((res) => res.url() === `${API_URL}/sales-returns` && res.request().method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const returnResponse = await returned;
    expect(returnResponse.status()).toBe(201);
    for (const line of returnResponse.request().postDataJSON().lines) expect(line).not.toHaveProperty("taxPercent");
    const salesReturn = (await returnResponse.json()).data;
    expect(Number(salesReturn.subTotal)).toBe(720);
    expect(Number(salesReturn.discountValue)).toBe(36);
    expect(Number(salesReturn.taxValue)).toBe(9.31);
    expect(Number(salesReturn.netTotal)).toBe(693.31);
    expect(taxesOf(salesReturn)).toEqual([
      [0, 617.5, 0],
      [14, 66.5, 9.31],
    ]);
    await expect(page).toHaveURL(new RegExp(`/sales-returns/${salesReturn.id}$`));
    await expectScreenTotals(page, salesReturn, MULTIPLE);
  });

  test("purchases: invoice 14 % + 0 % (preview = server = screen), the average cost WITHOUT the tax, a linked return's rates read only", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.goto("/purchase-invoices/new");
    await expect(page.getByRole("heading", { name: "فاتورة شراء جديدة" })).toBeVisible();
    await expect(page.getByLabel("نسبة الضريبة %")).toHaveCount(0);
    await page.getByLabel("تاريخ الفاتورة").fill(typedDate(TEST_DOC_DATE));
    await pickSearchOption(page, page.getByRole("combobox", { name: "المورد" }), supplier.name);
    await page.getByRole("radio", { name: /آجل/ }).check();
    await page.getByLabel("الفرع").selectOption(branch.id);
    await page.getByLabel("المخزن").selectOption(warehouse.id);
    await page.getByLabel("ملاحظات").fill(`${tagText()} شراء بنسب مختلفة`);
    await fillLine(page, 1, products.paste, 12, 20, "سعر شراء الوحدة");
    await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("14");
    await fillLine(page, 2, products.electric, 2, 380, "سعر شراء الوحدة");
    await expect(page.getByLabel("الضريبة % — البند 2")).toHaveValue("0");

    const preview = page.getByRole("group", { name: "الإجماليات" });
    await expect(preview).toContainText(/الإجمالي\s*1,000.00/);
    await expect(preview).toContainText(/الضريبة \(متعددة\)\s*33.60/);
    await expect(preview).toContainText(/الصافي\s*1,033.60/);
    expect(await screenTaxes(page)).toEqual([
      ["معفي (0%)", "760.00", "0.00"],
      ["14%", "240.00", "33.60"],
    ]);

    const created = page.waitForResponse((res) => res.url() === `${API_URL}/purchase-invoices` && res.request().method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const body = response.request().postDataJSON();
    expect(body).not.toHaveProperty("taxPercent");
    expect(body.lines.map((line) => line.taxPercent)).toEqual([14, 0]);
    const draft = (await response.json()).data;
    expect(Number(draft.subTotal)).toBe(1000);
    expect(Number(draft.taxValue)).toBe(33.6);
    expect(Number(draft.netTotal)).toBe(1033.6);
    expect(draft.taxPercent).toBeNull();
    expect(taxesOf(draft)).toEqual([
      [0, 760, 0],
      [14, 240, 33.6],
    ]);
    await expect(page).toHaveURL(new RegExp(`/purchase-invoices/${draft.id}$`));
    await expectScreenTotals(page, draft, MULTIPLE);

    // ---- post: the stock cost never includes the tax ----
    await api.post(`/purchase-invoices/${draft.id}/post`);
    const stock = await api.get(`/product-inventory/inventory/${warehouse.id}`);
    const row = (product) => stock.find((item) => item.productId === product.id);
    expect(Number(row(products.paste).quantity)).toBe(40);
    expect(Number(row(products.paste).costPrice)).toBe(23.5); // (28 × 25 + 12 × 20) / 40, not 22.80 a piece
    expect(Number(row(products.electric).quantity)).toBe(4);
    expect(Number(row(products.electric).costPrice)).toBe(390); // (2 × 400 + 2 × 380) / 4
    await page.goto(`/item-card?product=${products.paste.id}&inventory=${warehouse.id}`);
    await expect(page.getByText("متوسط التكلفة").locator("..")).toContainText("23.50");

    // ---- a LINKED return: the invoice lines' rates, read only, never sent ----
    await page.goto(`/purchase-returns/new?invoice=${draft.id}`);
    const returnRow = (product) => page.locator("main table:visible tbody tr").filter({ hasText: product.name });
    await expect(returnRow(products.paste).getByTestId("return-line-rate")).toHaveText("14");
    await expect(returnRow(products.electric).getByTestId("return-line-rate")).toHaveText("معفي");
    await expect(page.getByLabel(/^الضريبة % — البند/)).toHaveCount(0);
    await page.getByLabel("تاريخ المرتجع").fill(typedDate(TEST_DOC_DATE));
    await page.getByLabel("ملاحظات").fill(`${tagText()} مرتجع شراء`);
    await returnRow(products.paste).getByLabel(/كمية المرتجع/).fill("2");
    const returnPreview = page.getByRole("group", { name: "الإجماليات" });
    // One rate returned → «الضريبة (14%)»: 40 × 14 % = 5.60.
    await expect(returnPreview).toContainText(/الضريبة \(14%\)\s*من الفاتورة\s*5.60/);
    await returnRow(products.electric).getByLabel(/كمية المرتجع/).fill("1");
    // 40 @14 + 380 @0 = 420 → 5.60 → 425.60, «متعددة».
    await expect(returnPreview).toContainText(/الضريبة \(متعددة\)\s*من الفاتورة\s*5.60/);
    await expect(returnPreview).toContainText(/الصافي\s*425.60/);

    const returned = page.waitForResponse((res) => res.url() === `${API_URL}/purchase-returns` && res.request().method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const returnResponse = await returned;
    expect(returnResponse.status()).toBe(201);
    const returnBody = returnResponse.request().postDataJSON();
    expect(returnBody).not.toHaveProperty("taxPercent");
    for (const line of returnBody.lines) expect(line).not.toHaveProperty("taxPercent");
    const purchaseReturn = (await returnResponse.json()).data;
    expect(Number(purchaseReturn.subTotal)).toBe(420);
    expect(Number(purchaseReturn.taxValue)).toBe(5.6);
    expect(Number(purchaseReturn.netTotal)).toBe(425.6);
    expect(taxesOf(purchaseReturn)).toEqual([
      [0, 380, 0],
      [14, 40, 5.6],
    ]);
    await expect(page).toHaveURL(new RegExp(`/purchase-returns/${purchaseReturn.id}$`));
    await expectScreenTotals(page, purchaseReturn, MULTIPLE);
  });

  test("an old-style document (header 14 sent): one rate, the old numbers; a PATCH from the screen sends the stored line rates", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const old = await api.post("/sales-invoices", {
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CASH",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: 0,
      taxPercent: 14,
      notes: `${tagText()} شاشة قديمة`,
      lines: [
        { productId: products.brush.id, itemUnitId: piece.id, quantity: 1, unitPrice: 180 },
        { productId: products.electric.id, itemUnitId: piece.id, quantity: 1, unitPrice: 650 },
      ],
    });
    // Every line got the header 14 (even the 0 % product): one group, the old 830 × 14 % = 116.20 → 946.20.
    expect(old.lines.map((line) => Number(line.taxPercent))).toEqual([14, 14]);
    expect(Number(old.taxPercent)).toBe(14);
    expect(Number(old.taxValue)).toBe(116.2);
    expect(Number(old.netTotal)).toBe(946.2);
    expect(taxesOf(old)).toEqual([[14, 830, 116.2]]);

    await page.goto(`/sales-invoices/${old.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(old.code);
    await expectScreenTotals(page, old, "الضريبة (14%)");

    await page.goto(`/sales-invoices/${old.id}/edit`);
    await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("14");
    await expect(page.getByLabel("الضريبة % — البند 2")).toHaveValue("14"); // stored, not the product's 0
    await page.getByLabel("ملاحظات").fill(`${tagText()} شاشة قديمة بعد التعديل`);
    const patched = page.waitForResponse(
      (res) => res.url() === `${API_URL}/sales-invoices/${old.id}` && res.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "حفظ" }).click();
    const response = await patched;
    expect(response.status()).toBe(200);
    const body = response.request().postDataJSON();
    expect(body).not.toHaveProperty("taxPercent");
    expect(body.lines.map((line) => line.taxPercent)).toEqual([14, 14]);
    const saved = (await response.json()).data;
    expect(Number(saved.netTotal)).toBe(946.2);
    expect(Number(saved.taxPercent)).toBe(14);
    await expect(page).toHaveURL(new RegExp(`/sales-invoices/${old.id}$`));
    await expectScreenTotals(page, saved, "الضريبة (14%)");
  });
});
