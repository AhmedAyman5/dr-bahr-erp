// Sales returns (مرتجعات البيع): the stock and the money of a return (TEMPORARY testing rule: only the risky parts).
// Docs: ../backend/doc/week3/sales-returns.txt + week3flow.txt (W3-11 … W3-14, §6.3, §9).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down. beforeEach creates, with a
// unique tag: a branch with ONE warehouse, a category, item units (piece, carton), a STOCK product (wholesale 18,
// carton = 12 pieces) with an opening stock of 100 @ 10 in that warehouse. The customer is the PERMANENT test
// customer (getE2eCustomer, helpers.js), never deleted here.
// The invoice and the return end POSTED / CANCELLED (never deletable): both are dated 2001 (TEST_DOC_DATE) and their
// notes contain "e2e-<tag>". afterEach (returns have no ?search=: found by the test's own invoices): POSTED returns
// → cancelled, DRAFT returns → deleted; then the invoices (POSTED → cancelled, DRAFT → deleted); then the setup.
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  createByApi,
  deleteByTag,
  deleteProductsByTag,
  getE2eCustomer,
  randomTag,
  addDays,
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";

const RETURN_CODE = /SR-\d{4}-\d{6}/;
const SAVED_URL = /\/sales-returns\/(?!new$)[^/?]+$/;
const RETURN_DAY = addDays(TEST_DOC_DATE, 5);

test.use({ timezoneId: "Africa/Cairo" });

// The screen's table rows: a details page also holds the printed sheet's table (hidden on screen, prompt 55).
// The visible tables' rows, without the taxes table under the totals (Week 9: one row per rate).
function bodyRows(page) {
  return page.locator('main table:visible:not([aria-label="الضريبة حسب النسبة"]) tbody tr');
}

// Chooses an option of a SearchSelect (combobox) by typing.
async function pickSearchOption(page, combobox, text, optionName) {
  await combobox.fill(text);
  await page.getByRole("listbox").getByRole("option", { name: optionName }).click();
}

async function headingCode(page) {
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toContainText(RETURN_CODE);
  return (await heading.locator("span[dir=ltr]").first().textContent()).trim();
}

test.describe("with backend", () => {
  let token;
  let tag;
  let session;
  let customer;
  let branch;
  let warehouse;
  let piece;
  let carton;
  let soap;

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-${tag}`;

  async function callApi(request, method, path, data) {
    const response = await request.fetch(`${API_URL}${path}`, { method, headers: headers(), data });
    const details = response.ok() ? "" : ` (${response.status()} ${await response.text()})`;
    expect(response.ok(), `${method} ${path} failed${details}`).toBeTruthy();
    return method === "DELETE" ? null : (await response.json()).data;
  }

  // The pieces of the test product in the test warehouse now.
  async function soapStock(request) {
    const rows = await callApi(request, "GET", `/product-inventory/inventory/${warehouse.id}`);
    return Number(rows.find((row) => row.productId === soap.id)?.quantity ?? 0);
  }

  async function itemCard(request) {
    return callApi(request, "GET", `/stock-movements/item-card?productId=${soap.id}&warehouseId=${warehouse.id}`);
  }

  async function taggedInvoices(request) {
    const response = await request.get(`${API_URL}/sales-invoices`, {
      headers: headers(),
      params: { search: tagText(), pageSize: 100 },
    });
    return (await response.json()).data?.items ?? [];
  }

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    token = session.access_token;

    customer = await getE2eCustomer(request, token);
    branch = await createByApi(request, token, "/branch", { name: `فرع مرتجعات بيع ${tag}` });
    warehouse = await createByApi(request, token, `/inventory/branch/${branch.id}`, {
      name: `مخزن مرتجعات بيع ${tag}`,
      address: "عنوان المخزن",
    });
    piece = await createByApi(request, token, "/item-unit", { name: `قطعة ${tag}` });
    carton = await createByApi(request, token, "/item-unit", { name: `كرتونة ${tag}` });
    const category = await createByApi(request, token, "/categories", { name: `تصنيف مرتجعات بيع ${tag}` });
    soap = await createByApi(request, token, "/products", {
      name: `صابون مرتجع ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      retailPrice: 20,
      wholesalePrice: 18,
      bulkWholesalePrice: 16,
    });
    await createByApi(request, token, `/products/${soap.id}/units`, { itemUnitId: carton.id, factor: 12 });
    await createByApi(request, token, `/product-inventory/inventory/${warehouse.id}`, {
      productId: soap.id,
      quantity: 100,
      costPrice: 10,
    });

    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    const invoices = await taggedInvoices(request);
    // Returns first (a POSTED return blocks the invoice cancel): POSTED → cancelled, DRAFT → deleted.
    for (const invoice of invoices) {
      const response = await request.get(`${API_URL}/sales-returns`, {
        headers: headers(),
        params: { salesInvoiceId: invoice.id, pageSize: 100 },
      });
      for (const item of (await response.json()).data?.items ?? []) {
        if (item.status === "POSTED") await request.post(`${API_URL}/sales-returns/${item.id}/cancel`, { headers: headers() });
        if (item.status === "DRAFT") await request.delete(`${API_URL}/sales-returns/${item.id}`, { headers: headers() });
      }
    }
    for (const invoice of invoices) {
      if (invoice.status === "POSTED") await request.post(`${API_URL}/sales-invoices/${invoice.id}/cancel`, { headers: headers() });
      if (invoice.status === "DRAFT") await request.delete(`${API_URL}/sales-invoices/${invoice.id}`, { headers: headers() });
    }
    // Product units of the tagged product, then the setup records (reverse order).
    const unitsResponse = await request.get(`${API_URL}/products/${soap?.id}/units`, { headers: headers() });
    for (const unit of (await unitsResponse.json()).data ?? []) {
      if (unit.id) await request.delete(`${API_URL}/product-units/${unit.id}`, { headers: headers() });
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    // A tagged customer of the picker test (no invoices). The permanent test customer is never deleted.
    await deleteByTag(request, token, "/customer", tag);
    tag = undefined;
  });

  test("عمل مرتجع: invoice locked, discount share + tax preview, body; post → +12 at the sale cost, invoice cancel blocked; cancel → −12", async ({
    page,
    request,
  }) => {
    // A POSTED invoice (2001, default currency): 2 cartons × 216, 10 % + 14 % → subTotal 432, discount 43.20.
    const draft = await createByApi(request, token, "/sales-invoices", {
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CASH",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 10,
      discountValue: 0,
      taxPercent: 14,
      lines: [{ productId: soap.id, itemUnitId: carton.id, quantity: 2, unitPrice: 216 }],
      notes: `${tagText()} فاتورة المرتجع`,
    });
    const invoice = await callApi(request, "POST", `/sales-invoices/${draft.id}/post`);
    const invoiceLine = invoice.lines[0];
    expect(await soapStock(request)).toBe(76);

    // The invoice's details → "عمل مرتجع".
    await page.goto(`/sales-invoices/${invoice.id}`);
    await page.getByRole("link", { name: "عمل مرتجع" }).click();
    await expect(page).toHaveURL(new RegExp(`/sales-returns/new\\?invoice=${invoice.id}$`));
    await expect(page.getByRole("heading", { name: "مرتجع بيع جديد" })).toBeVisible();

    // The invoice is locked: no picker, a link to it + its customer.
    await expect(page.getByRole("combobox", { name: "فاتورة البيع" })).toHaveCount(0);
    await expect(page.locator("main").getByRole("link", { name: invoice.code })).toHaveAttribute(
      "href",
      `/sales-invoices/${invoice.id}`,
    );
    await expect(page.locator("main")).toContainText(customer.name);

    const row = bodyRows(page).first();
    await expect(row).toContainText("متاح للإرجاع 2");
    await expect(row).toContainText("بيع 2");
    // No stock hint: the goods come IN.
    await expect(row).not.toContainText("المتاح في المخزن");

    await page.getByLabel("كمية المرتجع — البند 1").fill("1");
    await expect(row).toContainText(`= 12 قطعة ${tag}`);

    // Week 9: the line's rate = the invoice line's (14: the API sent the header 14), read only (no input).
    await expect(row.getByTestId("return-line-rate")).toHaveText("14");
    await expect(row.getByTestId("return-line-rate").locator("input")).toHaveCount(0);

    // Preview as the server computes it: 216; discount share 216 × 43.20 / 432 = 21.60; tax 14 % of 194.40 = 27.22.
    const totals = page.getByRole("group", { name: "الإجماليات" });
    await expect(totals).toContainText(/الإجمالي\s*216.00/);
    await expect(totals).toContainText(/الخصم \(10%\)\s*من الفاتورة\s*21.60/);
    await expect(totals).toContainText(/الضريبة \(14%\)\s*من الفاتورة\s*27.22/);
    await expect(totals).toContainText(/الصافي\s*221.62/);
    await expect(totals.getByLabel("المبلغ المردود للعميل")).toHaveValue("0");

    await page.getByLabel("تاريخ المرتجع").fill(typedDate(RETURN_DAY));
    await page.getByRole("button", { name: "تالف" }).click();
    await page.getByLabel("ملاحظات").fill(`${tagText()} مرتجع`);

    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/sales-returns` && req.method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    // Only the documented fields: never customer / branch / warehouse / product / unit / price / discounts / tax.
    expect((await sent).postDataJSON()).toEqual({
      returnDate: RETURN_DAY,
      salesInvoiceId: invoice.id,
      reason: "تالف",
      notes: `${tagText()} مرتجع`,
      refundAmount: 0,
      condition: "SOUND", // Week 8: always sent (the default سليم); never a warehouseId
      lines: [{ salesInvoiceLineId: invoiceLine.id, quantity: 1 }],
    });

    // Details (DRAFT): the server's totals = the preview.
    await expect(page).toHaveURL(SAVED_URL);
    const code = await headingCode(page);
    await expect(page.getByRole("alert").filter({ hasText: `تم إنشاء مرتجع البيع ${code}` })).toBeVisible();
    await expect(page.getByRole("group", { name: "الإجماليات" })).toContainText(/الصافي\s*221.62/);
    expect(await soapStock(request)).toBe(76);

    // ترحيل: the confirm names the warehouse; +12 pieces at the cost they left with.
    await page.getByRole("button", { name: "ترحيل", exact: true }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل المرتجع" });
    await expect(postDialog).toContainText(`سيتم إرجاع كميات البنود إلى «${warehouse.name}»`);
    await postDialog.getByRole("button", { name: "ترحيل المرتجع" }).click();
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText("مُرحّل");
    await expect(page.getByRole("alert").filter({ hasText: "تم ترحيل المرتجع وإرجاع الكميات إلى المخزن" })).toBeVisible();
    await expect(page.locator("main")).toContainText("تكلفة البضاعة الراجعة");

    expect(await soapStock(request)).toBe(88);
    const afterPost = await itemCard(request);
    const back = afterPost.movements.find((movement) => movement.type === "SALE_RETURN");
    expect(back).toMatchObject({ sourceType: "SR", sourceCode: code });
    expect(Number(back.quantity)).toBe(12);
    expect(Number(back.unitCost)).toBe(Number(invoiceLine.stockUnitCost));

    // Back on the invoice: cancel blocked while the return is POSTED; the return number is a link.
    const returnUrl = page.url();
    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByRole("button", { name: "إلغاء الفاتورة" })).toBeDisabled();
    await expect(page.locator('span[title="عليها مرتجع مُرحّل، ألغِ المرتجع أولًا"]')).toHaveCount(1);
    await expect(page.locator("main").getByRole("link", { name: code })).toHaveAttribute(
      "href",
      new URL(returnUrl).pathname,
    );

    // Cancel the return: the 12 pieces go out again.
    await page.locator("main").getByRole("link", { name: code }).click();
    await page.getByRole("button", { name: "إلغاء المرتجع" }).click();
    const cancelDialog = page.getByRole("dialog", { name: "إلغاء المرتجع" });
    await expect(cancelDialog).toContainText(`سيتم إخراج كميات المرتجع من «${warehouse.name}» مرة أخرى`);
    await cancelDialog.getByRole("button", { name: "إلغاء المرتجع" }).click();
    await expect(heading).toContainText("ملغي");
    await expect(page.getByRole("alert").filter({ hasText: "تم إلغاء المرتجع وإخراج كمياته من المخزن" })).toBeVisible();
    expect(await soapStock(request)).toBe(76);
  });

  // A POSTED invoice (2001, the permanent customer): 2 cartons × 216, no discount / tax.
  async function postedInvoice(request) {
    const draft = await createByApi(request, token, "/sales-invoices", {
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CASH",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: 0,
      taxPercent: 0,
      lines: [{ productId: soap.id, itemUnitId: carton.id, quantity: 2, unitPrice: 216 }],
      notes: `${tagText()} فاتورة`,
    });
    return callApi(request, "POST", `/sales-invoices/${draft.id}/post`);
  }

  // A DRAFT return of `quantity` cartons of the invoice's line (2001 + 5 days).
  async function draftReturn(request, invoice, quantity, notes) {
    return createByApi(request, token, "/sales-returns", {
      returnDate: RETURN_DAY,
      salesInvoiceId: invoice.id,
      refundAmount: 0,
      lines: [{ salesInvoiceLineId: invoice.lines[0].id, quantity }],
      notes: `${tagText()} ${notes}`,
    });
  }

  test("picker (the customer narrows it), الكل, client errors (quantity, date, refund); save, edit, delete a DRAFT", async ({
    page,
    request,
  }) => {
    const invoice = await postedInvoice(request);
    const other = await createByApi(request, token, "/customer", { name: `عميل بلا فواتير ${tag}` });
    let posts = 0;
    page.on("request", (req) => {
      if (req.url() === `${API_URL}/sales-returns` && req.method() === "POST") posts += 1;
    });

    await page.goto("/sales-returns/new");
    await expect(page.getByRole("heading", { name: "مرتجع بيع جديد" })).toBeVisible();
    const picker = page.getByRole("combobox", { name: "فاتورة البيع" });
    const customerFilter = page.getByRole("combobox", { name: "العميل" });
    const listOption = page.getByRole("listbox").getByRole("option", { name: new RegExp(invoice.code) });

    // A customer without POSTED invoices: the picker asks for his only → the invoice is not offered.
    const otherLoaded = page.waitForResponse(
      (res) => res.url().includes("/sales-invoices?") && res.url().includes(`customerId=${other.id}`),
    );
    await pickSearchOption(page, customerFilter, other.name, new RegExp(other.name));
    await otherLoaded;
    await picker.fill(invoice.code);
    await expect(page.getByRole("listbox")).toContainText("لا توجد نتائج");
    await expect(listOption).toHaveCount(0);

    // The invoice's customer: offered.
    const ownLoaded = page.waitForResponse(
      (res) => res.url().includes("/sales-invoices?") && res.url().includes(`customerId=${customer.id}`),
    );
    await pickSearchOption(page, customerFilter, customer.name, new RegExp(customer.name));
    await ownLoaded;
    await pickSearchOption(page, picker, invoice.code, new RegExp(invoice.code));
    const row = bodyRows(page).first();
    await expect(row).toContainText("متاح للإرجاع 2");

    // "الكل" fills what is left; then too much, a date before the invoice, a refund above the net.
    await page.getByRole("button", { name: "الكل — البند 1" }).click();
    await expect(page.getByLabel("كمية المرتجع — البند 1")).toHaveValue("2");
    await page.getByLabel("كمية المرتجع — البند 1").fill("3");
    await page.getByLabel("تاريخ المرتجع").fill(typedDate(addDays(TEST_DOC_DATE, -1)));
    const totals = page.getByRole("group", { name: "الإجماليات" });
    await totals.getByLabel("المبلغ المردود للعميل").fill("99999");
    await page.getByLabel("ملاحظات").fill(`${tagText()} مرتجع مسودة`);
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByText("الكمية أكبر من المتاح للإرجاع (2)")).toBeVisible();
    await expect(page.getByText("تاريخ المرتجع لا يمكن أن يكون قبل تاريخ الفاتورة")).toBeVisible();
    await expect(page.getByText("المبلغ المردود أكبر من صافي المرتجع")).toBeVisible();
    expect(posts).toBe(0);

    // Fixed → saved as a DRAFT.
    await page.getByLabel("كمية المرتجع — البند 1").fill("1");
    await page.getByLabel("تاريخ المرتجع").fill(typedDate(RETURN_DAY));
    await totals.getByLabel("المبلغ المردود للعميل").fill("0");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page).toHaveURL(SAVED_URL);
    const code = await headingCode(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
    expect(posts).toBe(1);

    // Edit: the invoice is fixed; الكل → 2, the full lines + the invoice again in the body.
    await page.getByRole("link", { name: "تعديل", exact: true }).click();
    await expect(page.getByText("الفاتورة ثابتة بعد الإنشاء: لتغييرها احذف المسودة وأنشئ مرتجعًا جديدًا")).toBeVisible();
    await expect(page.getByRole("combobox", { name: "فاتورة البيع" })).toHaveCount(0);
    await expect(page.getByLabel("كمية المرتجع — البند 1")).toHaveValue("1");
    await page.getByRole("button", { name: "الكل — البند 1" }).click();
    const patched = page.waitForRequest((req) => req.url().includes("/sales-returns/") && req.method() === "PATCH");
    await page.getByRole("button", { name: "حفظ" }).click();
    expect((await patched).postDataJSON()).toMatchObject({
      salesInvoiceId: invoice.id,
      lines: [{ salesInvoiceLineId: invoice.lines[0].id, quantity: 2 }],
    });
    await expect(page.getByRole("alert").filter({ hasText: "تم حفظ التعديلات" })).toBeVisible();
    await expect(page.getByRole("group", { name: "الإجماليات" })).toContainText(/الصافي\s*432.00/);

    // Delete the DRAFT → the list with the message.
    await page.getByRole("button", { name: "حذف", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "حذف المرتجع" });
    await expect(dialog).toContainText(`هل أنت متأكد من حذف مرتجع البيع ${code}؟`);
    await dialog.getByRole("button", { name: "حذف المرتجع" }).click();
    await expect(page).toHaveURL(/\/sales-returns$/);
    await expect(page.getByRole("alert").filter({ hasText: `تم حذف مرتجع البيع ${code}` })).toBeVisible();
  });

  test.describe("expected API errors", () => {
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test("post: another return posted meanwhile → QUANTITY_EXCEEDED on the line; the list ?invoice chip", async ({
      page,
      request,
    }) => {
      const invoice = await postedInvoice(request);
      const first = await draftReturn(request, invoice, 2, "الأول");
      const second = await draftReturn(request, invoice, 2, "الثاني");
      await callApi(request, "POST", `/sales-returns/${second.id}/post`);

      await page.goto(`/sales-returns/${first.id}`);
      await page.getByRole("button", { name: "ترحيل", exact: true }).click();
      await page.getByRole("dialog", { name: "ترحيل المرتجع" }).getByRole("button", { name: "ترحيل المرتجع" }).click();
      await expect(
        page
          .getByRole("alert")
          .filter({ hasText: "البند رقم 1: الكمية أكبر من المسموح بإرجاعه — تم ترحيل مرتجع آخر على نفس البند" }),
      ).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
      await expect(bodyRows(page).first()).toHaveClass(/bg-red-50/);
      // Nothing came back in: only the posted return's 24 pieces (100 − 24 sold + 24 returned).
      expect(await soapStock(request)).toBe(100);

      // The list from a link: only this invoice's returns, a removable chip.
      await page.goto(`/sales-returns?invoice=${invoice.id}`);
      await expect(page.locator("main bdi", { hasText: `فاتورة ${invoice.code}` })).toBeVisible();
      await expect(bodyRows(page)).toHaveCount(2);
      await expect(bodyRows(page).filter({ hasText: first.code })).toContainText("مسودة");
      await expect(bodyRows(page).filter({ hasText: second.code })).toContainText("مُرحّل");
      await page.getByRole("button", { name: "إزالة فلتر الفاتورة" }).click();
      await expect(page).toHaveURL(/\/sales-returns$/);
      await expect(page.locator("main bdi", { hasText: `فاتورة ${invoice.code}` })).toHaveCount(0);
    });
  });
});
