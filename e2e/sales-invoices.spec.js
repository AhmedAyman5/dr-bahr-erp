// Sales invoices (فواتير البيع): the stock they move (TEMPORARY testing rule: only the risky parts).
// Docs: ../backend/doc/week3/sales-invoices.txt + week3flow.txt (W3-6 … W3-9, §6.2).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down. beforeEach creates, with a
// unique tag: a branch with ONE warehouse, a category, a piece unit and a STOCK product (wholesale 18) with an
// opening stock of 100 @ 10 in that warehouse. Tests post ONLY into their own warehouse with their own product.
// The customer is the PERMANENT test customer (getE2eCustomer, helpers.js): the backend never deletes a customer that
// has sales invoices, so it is reused by every run and never deleted here.
// An invoice that ends POSTED / CANCELLED (never deletable) is dated 2001 (TEST_DOC_DATE) and its notes contain
// "e2e-<tag>". afterEach: POSTED → cancelled (stays CANCELLED), DRAFT → deleted, then the tagged setup records.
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
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
  addDays,
} from "./helpers";

const CODE_PATTERN = /SI-\d{4}-\d{6}/;

test.use({ timezoneId: "Africa/Cairo" });

// Today as "DD/MM/YYYY" (the tests run in the Cairo time zone).
function typedToday() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

// Today / n days from today as "YYYY-MM-DD" (Cairo time zone).
function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// The red error text under a form field (not a Select's placeholder option with the same words).
function fieldError(page, text) {
  return page.locator("main p.text-red-600", { hasText: text });
}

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
  await expect(heading).toContainText(CODE_PATTERN);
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
  let soap;
  let defaultCurrency;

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

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    token = session.access_token;

    const currencies = await callApi(request, "GET", "/currency");
    defaultCurrency = currencies.find((currency) => currency.isDefault);
    expect(defaultCurrency, "a default currency (EGP) must exist").toBeTruthy();

    customer = await getE2eCustomer(request, token);
    branch = await createByApi(request, token, "/branch", { name: `فرع فواتير بيع ${tag}` });
    warehouse = await createByApi(request, token, `/inventory/branch/${branch.id}`, { name: `مخزن بيع ${tag}`, address: "عنوان المخزن" });
    piece = await createByApi(request, token, "/item-unit", { name: `قطعة ${tag}` });
    const category = await createByApi(request, token, "/categories", { name: `تصنيف فواتير بيع ${tag}` });
    soap = await createByApi(request, token, "/products", {
      name: `صابون بيع ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      retailPrice: 20,
      wholesalePrice: 18,
      bulkWholesalePrice: 16,
      taxPercent: 0, // Week 9: a known rate (the form fills each line's «الضريبة %» from it)
    });
    await createByApi(request, token, `/product-inventory/inventory/${warehouse.id}`, {
      productId: soap.id,
      quantity: 100,
      costPrice: 10,
    });

    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    // Invoices: POSTED → cancelled (they stay, CANCELLED); DRAFT → deleted.
    const response = await request.get(`${API_URL}/sales-invoices`, {
      headers: headers(),
      params: { search: tagText(), pageSize: 100 },
    });
    for (const invoice of (await response.json()).data?.items ?? []) {
      if (invoice.status === "POSTED") await request.post(`${API_URL}/sales-invoices/${invoice.id}/cancel`, { headers: headers() });
      if (invoice.status === "DRAFT") await request.delete(`${API_URL}/sales-invoices/${invoice.id}`, { headers: headers() });
    }
    // Sales quotations of the "converted draft" test (ACCEPTED again once its draft invoice is deleted).
    const quotations = await request.get(`${API_URL}/sales-quotations`, {
      headers: headers(),
      params: { search: tagText(), pageSize: 100 },
    });
    for (const quotation of (await quotations.json()).data?.items ?? []) {
      await request.delete(`${API_URL}/sales-quotations/${quotation.id}`, { headers: headers() });
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    // A tagged customer (list test: DRAFT invoices only, deleted above). The permanent test customer is never deleted.
    await deleteByTag(request, token, "/customer", tag);
    tag = undefined;
  });

  test("post and cancel: the price is suggested, the stock hint shows; posting takes 3 out at the average cost, cancel brings them back", async ({
    page,
    request,
  }) => {
    await page.goto("/sales-invoices/new");
    await expect(page.getByRole("heading", { name: "فاتورة بيع جديدة" })).toBeVisible();
    await expect(page.getByLabel("تاريخ الفاتورة")).toHaveValue(typedToday());
    await expect(page.getByLabel("فئة السعر").locator("option:checked")).toHaveText("جملة");

    await pickSearchOption(page, page.getByRole("combobox", { name: "العميل" }), customer.name, new RegExp(customer.name));
    await page.getByLabel("تاريخ الفاتورة").fill(typedDate(TEST_DOC_DATE)); // it will be posted: 2001
    await page.getByRole("radio", { name: /نقدي/ }).check();
    await page.getByLabel("الفرع").selectOption(branch.id);
    // The branch's only warehouse is chosen by itself.
    await expect(page.getByLabel("المخزن")).toHaveValue(warehouse.id);
    await page.getByLabel("ملاحظات").fill(`${tagText()} ترحيل وإلغاء`);

    await pickSearchOption(page, page.getByRole("combobox", { name: "الصنف — البند 1" }), soap.name, new RegExp(soap.name));
    // جملة: the wholesale price of one piece.
    await expect(page.getByLabel("سعر البيع — البند 1")).toHaveValue("18");
    await expect(page.getByText(`المتاح في المخزن: 100 قطعة ${tag}`)).toBeVisible();
    await page.getByLabel("الكمية — البند 1").fill("3");
    await expect(page.getByText("الكمية أكبر من المتاح في المخزن")).toHaveCount(0);

    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/sales-invoices` && req.method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const body = (await sent).postDataJSON();
    for (const field of ["code", "status", "paidAmount", "exchangeRate", "dueDate", "totalCost", "grossProfit"]) {
      expect(body, `body has no ${field}`).not.toHaveProperty(field);
    }
    expect(body).toMatchObject({
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CASH",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      currencyId: defaultCurrency.id,
      discountPercent: 0,
      discountValue: 0,
    });
    expect(body).not.toHaveProperty("taxPercent");
    expect(body.lines).toEqual([{ productId: soap.id, itemUnitId: piece.id, quantity: 3, unitPrice: 18, taxPercent: 0 }]);

    // Details (DRAFT): no cost card yet.
    await expect(page).toHaveURL(/\/sales-invoices\/[^/]+$/);
    const code = await headingCode(page);
    await expect(page.getByRole("alert").filter({ hasText: `تم إنشاء فاتورة البيع ${code}` })).toBeVisible();
    await expect(page.getByRole("heading", { name: "التكلفة والربح" })).toHaveCount(0);

    // ترحيل: the confirm names the warehouse.
    await page.getByRole("button", { name: "ترحيل", exact: true }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل الفاتورة" });
    await expect(postDialog).toContainText(`سيتم إخراج كميات البنود من «${warehouse.name}» بمتوسط التكلفة الحالي`);
    await postDialog.getByRole("button", { name: "ترحيل الفاتورة" }).click();

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText("مُرحّل");
    await expect(page.getByRole("alert").filter({ hasText: "تم ترحيل الفاتورة وإخراج الكميات من المخزن" })).toBeVisible();
    // Week 4: paid / remaining AT POSTING (a cash invoice: everything paid with it), the customer's balance + statement.
    const totals = page.getByRole("group", { name: "الإجماليات" });
    await expect(totals).toContainText("المدفوع مع الفاتورة");
    await expect(totals).toContainText("المتبقي وقت الترحيل");
    await expect(totals).not.toContainText("المتبقي على العميل");
    const customerBalance = page.locator("dl > div", { has: page.locator("dt", { hasText: "رصيد العميل الآن" }) }).locator("dd");
    await expect(customerBalance.locator("span[dir=ltr]").first()).toHaveText(/^[\d,]+\.\d{2}$/);
    await expect(customerBalance.getByRole("link", { name: "كشف الحساب" })).toHaveAttribute(
      "href",
      `/customers/${customer.id}/statement`,
    );
    // The cost the 3 pieces left with: 3 × 10 = 30; profit = 54 − 30 = 24 (green).
    const symbol = defaultCurrency.symbol || defaultCurrency.code;
    await expect(bodyRows(page).first()).toContainText(`تكلفة القطعة: 10.00 ${symbol}`);
    await expect(bodyRows(page).first()).toContainText(`تكلفة البند: 30.00 ${symbol}`);
    const costCard = page.locator("section", { has: page.getByRole("heading", { name: "التكلفة والربح" }) });
    await expect(costCard).toContainText("تكلفة البضاعة المباعة");
    await expect(costCard).toContainText(`30.00 ${symbol}`);
    await expect(costCard).toContainText("مجمل الربح");
    await expect(costCard.locator(".text-green-700")).toContainText(`24.00 ${symbol}`);

    // The stock went down by 3; the item card has the SALE row with this invoice's number.
    expect(await soapStock(request)).toBe(97);
    const afterPost = await itemCard(request);
    const sale = afterPost.movements.find((movement) => movement.type === "SALE");
    expect(sale).toMatchObject({ sourceType: "SI", sourceCode: code });
    expect(Number(sale.quantity)).toBe(-3);

    // إلغاء الفاتورة: the pieces come back.
    await page.getByRole("button", { name: "إلغاء الفاتورة" }).click();
    const cancelDialog = page.getByRole("dialog", { name: "إلغاء الفاتورة" });
    await expect(cancelDialog).toContainText(`سيتم إرجاع كميات الفاتورة إلى «${warehouse.name}» بنفس التكلفة التي خرجت بها`);
    await cancelDialog.getByRole("button", { name: "إلغاء الفاتورة" }).click();
    await expect(heading).toContainText("ملغي");
    await expect(page.getByRole("alert").filter({ hasText: "تم إلغاء الفاتورة وإرجاع كمياتها إلى المخزن" })).toBeVisible();
    await expect(costCard).toContainText("أُلغيت الفاتورة ورجعت البضاعة إلى المخزن بنفس تكلفتها");

    expect(await soapStock(request)).toBe(100);
    const afterCancel = await itemCard(request);
    const back = afterCancel.movements.find((movement) => movement.type === "SALE_CANCEL");
    expect(back).toMatchObject({ sourceType: "SI", sourceCode: code });
    expect(Number(back.quantity)).toBe(3);
  });

  test("short stock: a DRAFT that needs more pieces than the warehouse has → amber alert, ترحيل disabled with the reason", async ({
    page,
    request,
  }) => {
    // A DRAFT, never posted (afterEach deletes it).
    const invoice = await createByApi(request, token, "/sales-invoices", {
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CASH",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: 0,
      taxPercent: 0,
      lines: [{ productId: soap.id, itemUnitId: piece.id, quantity: 150, unitPrice: 18 }],
      notes: `${tagText()} رصيد غير كاف`,
    });

    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
    await expect(
      page.getByRole("alert").filter({ hasText: `الكمية المتاحة في «${warehouse.name}» الآن لا تكفي للبنود: 1.` }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "تعديل الفاتورة" })).toHaveAttribute("href", `/sales-invoices/${invoice.id}/edit`);
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toBeDisabled();
    const reason = "الكمية المتاحة في المخزن لا تكفي للبنود: 1 — لا يمكن الترحيل الآن";
    await expect(page.locator(`span[title="${reason}"]`)).toHaveCount(1);
    expect(await soapStock(request)).toBe(100);
  });

  // A DRAFT invoice through the API (notes carry the tag). Default: 2 pieces × 18 نقدي, the permanent customer, 2001.
  async function createDraft(request, overrides = {}) {
    return createByApi(request, token, "/sales-invoices", {
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CASH",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: 0,
      taxPercent: 0,
      lines: [{ productId: soap.id, itemUnitId: piece.id, quantity: 2, unitPrice: 18 }],
      ...overrides,
      notes: `${tagText()} ${overrides.notes ?? "فاتورة"}`,
    });
  }

  test("validation: customer, payment, warehouse, ≥ 1 line; due date, paid > net, a foreign currency without a rate; آجل preview", async ({
    page,
    request,
  }) => {
    let posts = 0;
    page.on("request", (req) => {
      if (req.url().startsWith(`${API_URL}/sales-invoices`) && req.method() === "POST") posts += 1;
    });
    const currencies = await callApi(request, "GET", "/currency");
    const foreign = currencies.find((currency) => !currency.isDefault);

    await page.goto("/sales-invoices/new");
    await expect(page.getByRole("heading", { name: "فاتورة بيع جديدة" })).toBeVisible();
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByRole("alert").first()).toContainText("راجع الحقول المحددة باللون الأحمر");
    for (const text of ["اختر العميل", "اختر طريقة الدفع", "اختر الفرع", "اختر المخزن"]) {
      await expect(fieldError(page, text)).toBeVisible();
    }
    await expect(page.getByText("يجب إضافة بند واحد على الأقل")).toBeVisible();

    // آجل: 3 × 18 = 54; paid 20 → المتبقي على العميل 34.
    await pickSearchOption(page, page.getByRole("combobox", { name: "العميل" }), customer.name, new RegExp(customer.name));
    await page.getByRole("radio", { name: /آجل/ }).check();
    await page.getByLabel("الفرع").selectOption(branch.id);
    await expect(page.getByLabel("المخزن")).toHaveValue(warehouse.id);
    await pickSearchOption(page, page.getByRole("combobox", { name: "الصنف — البند 1" }), soap.name, new RegExp(soap.name));
    await page.getByLabel("الكمية — البند 1").fill("3");
    const totals = page.getByRole("group", { name: "الإجماليات" });
    await totals.getByLabel("المدفوع").fill("20");
    await expect(totals).toContainText(/الصافي\s*54.00/);
    await expect(totals).toContainText(/المتبقي على العميل\s*34.00/);

    // Due date before the invoice date, paid more than the net, a foreign currency without its rate.
    await page.getByLabel("تاريخ الاستحقاق").fill(typedDate(day(-1)));
    await totals.getByLabel("المدفوع").fill("60");
    if (foreign) await page.getByLabel("العملة").selectOption(foreign.id);
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(fieldError(page, "تاريخ الاستحقاق لا يمكن أن يكون قبل تاريخ الفاتورة")).toBeVisible();
    await expect(totals).toContainText("المدفوع أكبر من صافي الفاتورة");
    if (foreign) {
      await expect(page.getByText(`1 ${foreign.name} =`)).toBeVisible();
      await expect(fieldError(page, "سعر الصرف مطلوب")).toBeVisible();
    }
    for (const text of ["اختر العميل", "اختر طريقة الدفع", "اختر المخزن"]) {
      await expect(fieldError(page, text)).toHaveCount(0);
    }
    expect(posts).toBe(0);
  });

  test("edit a DRAFT: نقدي → آجل with a paid amount, full lines; the server's remaining; a POSTED one is not editable", async ({
    page,
    request,
  }) => {
    const invoice = await createDraft(request, { notes: "تعديل" });
    await page.goto(`/sales-invoices/${invoice.id}/edit`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`تعديل فاتورة البيع ${invoice.code}`);
    await expect(page.getByRole("radio", { name: /نقدي/ })).toBeChecked();
    await expect(page.getByLabel("سعر البيع — البند 1")).toHaveValue("18");

    await page.getByLabel("الكمية — البند 1").fill("5");
    await page.getByRole("radio", { name: /آجل/ }).check();
    await page.getByRole("group", { name: "الإجماليات" }).getByLabel("المدفوع").fill("40");
    await page.getByLabel("تاريخ الاستحقاق").fill(typedDate(addDays(TEST_DOC_DATE, 30)));

    const patched = page.waitForRequest(
      (req) => req.url() === `${API_URL}/sales-invoices/${invoice.id}` && req.method() === "PATCH",
    );
    await page.getByRole("button", { name: "حفظ" }).click();
    const body = (await patched).postDataJSON();
    expect(body).toMatchObject({
      paymentType: "CREDIT",
      paidAmount: 40,
      dueDate: addDays(TEST_DOC_DATE, 30),
      discountPercent: 0,
      discountValue: 0,
    });
    expect(body).not.toHaveProperty("taxPercent");
    expect(body.lines).toEqual([{ productId: soap.id, itemUnitId: piece.id, quantity: 5, unitPrice: 18, taxPercent: 0 }]);

    // 5 × 18 = 90, paid 40 → 50 on the customer.
    await expect(page).toHaveURL(new RegExp(`/sales-invoices/${invoice.id}$`));
    await expect(page.getByRole("alert").filter({ hasText: "تم حفظ التعديلات" })).toBeVisible();
    const totals = page.getByRole("group", { name: "الإجماليات" });
    await expect(totals).toContainText(/الصافي\s*90.00/);
    await expect(totals).toContainText(/المتبقي على العميل\s*50.00/);

    // POSTED → the edit URL says why (afterEach cancels it: 2001, the permanent customer).
    await callApi(request, "POST", `/sales-invoices/${invoice.id}/post`);
    await page.goto(`/sales-invoices/${invoice.id}/edit`);
    await expect(page.getByText("لا يمكن تعديل هذه الفاتورة لأن حالتها «مُرحّل»")).toBeVisible();
    await page.getByRole("link", { name: "عرض التفاصيل" }).click();
    await expect(page).toHaveURL(new RegExp(`/sales-invoices/${invoice.id}$`));
    // The details themselves (a details-only button), before afterEach cancels it.
    await expect(page.getByRole("button", { name: "إلغاء الفاتورة" })).toBeVisible();
  });

  test("delete a converted DRAFT: the confirm + the list message say the quotation is «مقبول» again", async ({
    page,
    request,
  }) => {
    const quotation = await createByApi(request, token, "/sales-quotations", {
      quotationDate: TEST_DOC_DATE,
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: 0,
      taxPercent: 0,
      lines: [{ productId: soap.id, itemUnitId: piece.id, quantity: 1, unitPrice: 18 }],
      notes: `${tagText()} عرض للتحويل`,
    });
    for (const status of ["SENT", "ACCEPTED"]) {
      await callApi(request, "PATCH", `/sales-quotations/${quotation.id}/status`, { status });
    }
    const { invoice } = await callApi(request, "POST", `/sales-quotations/${quotation.id}/convert-to-invoice`, {
      paymentType: "CASH",
      invoiceDate: TEST_DOC_DATE,
    });

    await page.goto(`/sales-invoices/${invoice.id}`);
    await page.getByRole("button", { name: "حذف", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "حذف الفاتورة" });
    await expect(dialog).toContainText(`هل أنت متأكد من حذف فاتورة البيع ${invoice.code}؟`);
    await expect(dialog).toContainText(
      `سيتم حذف الفاتورة وإرجاع عرض السعر ${quotation.code} إلى حالة «مقبول» ليمكن تحويله مرة أخرى.`,
    );
    await dialog.getByRole("button", { name: "حذف الفاتورة" }).click();
    await expect(page).toHaveURL(/\/sales-invoices$/);
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: `تم حذف فاتورة البيع ${invoice.code} وعاد عرض السعر ${quotation.code} إلى حالة «مقبول»` }),
    ).toBeVisible();

    await page.goto(`/sales-quotations/${quotation.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مقبول");
    await expect(page.getByRole("button", { name: "تحويل لفاتورة" })).toBeVisible();
  });

  test("list: filters (customer, status, payment type) + search", async ({ page, request }) => {
    // A tagged customer with two DRAFTs (deleted by afterEach, then the customer) + a POSTED one of the permanent one.
    const other = await createByApi(request, token, "/customer", { name: `عميل قائمة فواتير ${tag}` });
    const cash = await createDraft(request, { notes: "نقدي", customerId: other.id, invoiceDate: day(0) });
    const credit = await createDraft(request, {
      notes: "آجل",
      customerId: other.id,
      paymentType: "CREDIT",
      paidAmount: 10,
      invoiceDate: day(0),
    });
    const posted = await createDraft(request, { notes: "مرحلة" });
    await callApi(request, "POST", `/sales-invoices/${posted.id}/post`);

    await page.goto("/sales-invoices");
    await expect(page.getByRole("heading", { name: "فواتير البيع" })).toBeVisible();
    const search = page.getByPlaceholder("بحث برقم الفاتورة أو اسم العميل أو الملاحظات");
    await search.fill(tagText());
    await expect(bodyRows(page)).toHaveCount(3);
    await expect(bodyRows(page).filter({ hasText: credit.code })).toContainText("آجل · المتبقي 26.00");
    await expect(page.getByRole("button", { name: `تعديل ${posted.code}` })).toBeDisabled();

    await page.getByLabel("الحالة").selectOption("POSTED");
    await expect(bodyRows(page)).toHaveCount(1);
    await expect(bodyRows(page).first()).toContainText(posted.code);
    await page.getByLabel("الحالة").selectOption("");
    await page.getByLabel("طريقة الدفع").selectOption("CREDIT");
    await expect(bodyRows(page)).toHaveCount(1);
    await expect(bodyRows(page).first()).toContainText(credit.code);
    await page.getByLabel("طريقة الدفع").selectOption("");
    await expect(bodyRows(page)).toHaveCount(3);

    // The customer filter alone (the search cleared): only its two invoices.
    await search.fill("");
    await pickSearchOption(page, page.getByRole("combobox", { name: "العميل" }), other.name, new RegExp(other.name));
    await expect(bodyRows(page)).toHaveCount(2);
    await expect(bodyRows(page).filter({ hasText: cash.code })).toContainText("نقدي");
    await expect(bodyRows(page).filter({ hasText: posted.code })).toHaveCount(0);
    await page.getByRole("button", { name: "مسح الفلاتر" }).first().click();
    await expect(page.getByRole("combobox", { name: "العميل" })).toHaveValue("كل العملاء");
  });

  test("credit limit: a CREDIT DRAFT above the customer's limit → the amber alert with the numbers, ترحيل disabled with the reason", async ({
    page,
    request,
  }) => {
    // A tagged customer (balance 0) with a limit of 100; the DRAFT leaves 150 to pay (3 × 50). Never posted: deleted
    // in afterEach, then the customer.
    const limited = await createByApi(request, token, "/customer", { name: `عميل حد ائتماني ${tag}`, creditLimit: 100 });
    const invoice = await createByApi(request, token, "/sales-invoices", {
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CREDIT",
      customerId: limited.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      currencyId: defaultCurrency.id,
      discountPercent: 0,
      discountValue: 0,
      taxPercent: 0,
      notes: `${tagText()} حد ائتماني`,
      lines: [{ productId: soap.id, itemUnitId: piece.id, quantity: 3, unitPrice: 50 }],
    });

    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
    const alert = page.getByRole("alert").filter({ hasText: "تجاوز الحد الائتماني للعميل" });
    await expect(alert).toContainText(`«${limited.name}»`);
    await expect(alert).toContainText("رصيده الآن 0.00 + المتبقي من هذه الفاتورة 150.00 = 150.00");
    await expect(alert).toContainText("أكبر من الحد الائتماني 100.00");
    await expect(alert).toHaveClass(/amber/);
    await expect(alert.getByRole("link", { name: "تعديل الفاتورة" })).toHaveAttribute("href", `/sales-invoices/${invoice.id}/edit`);
    const post = page.getByRole("button", { name: "ترحيل", exact: true });
    await expect(post).toBeDisabled();
    await expect(post.locator("xpath=..")).toHaveAttribute("title", "تجاوز الحد الائتماني للعميل — لا يمكن الترحيل الآن");
    // DRAFT labels (not "at posting").
    const totals = page.getByRole("group", { name: "الإجماليات" });
    await expect(totals).toContainText("المتبقي على العميل");
    await expect(totals).not.toContainText("المتبقي وقت الترحيل");
    // "رصيد العميل الآن" + its statement link.
    const customerBalance = page.locator("dl > div", { has: page.locator("dt", { hasText: "رصيد العميل الآن" }) }).locator("dd");
    await expect(customerBalance).toContainText("0.00");
    await customerBalance.getByRole("link", { name: "كشف الحساب" }).click();
    await expect(page).toHaveURL(new RegExp(`/customers/${limited.id}/statement$`));
    await expect(page.getByRole("heading", { name: `كشف حساب عميل: ${limited.name}` })).toBeVisible();
  });

  test.describe("expected API errors", () => {
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test("post refused by the server's credit limit (CREDIT_LIMIT_EXCEEDED, mocked answer) → the Arabic text, still DRAFT", async ({
      page,
      request,
    }) => {
      const invoice = await createByApi(request, token, "/sales-invoices", {
        invoiceDate: TEST_DOC_DATE,
        paymentType: "CREDIT",
        customerId: customer.id,
        branchId: branch.id,
        warehouseId: warehouse.id,
        currencyId: defaultCurrency.id,
        discountPercent: 0,
        discountValue: 0,
        taxPercent: 0,
        notes: `${tagText()} رفض الحد`,
        lines: [{ productId: soap.id, itemUnitId: piece.id, quantity: 1, unitPrice: 50 }],
      });
      // Only the post is mocked (nothing posts); the details stay real.
      await page.route(`${API_URL}/sales-invoices/${invoice.id}/post`, (route) =>
        route.fulfill({
          status: 400,
          headers: { "Access-Control-Allow-Origin": "*" },
          json: {
            statusCode: 400,
            message: "Credit limit exceeded: balance 79.76 + this invoice 974.70 = 1054.46 > limit 1000.00",
            error: "Bad Request",
            code: "CREDIT_LIMIT_EXCEEDED",
            field: "customerId",
          },
        }),
      );
      await page.goto(`/sales-invoices/${invoice.id}`);
      await page.getByRole("button", { name: "ترحيل", exact: true }).click();
      await page.getByRole("dialog", { name: "ترحيل الفاتورة" }).getByRole("button", { name: "ترحيل الفاتورة" }).click();
      await expect(
        page.getByRole("alert").filter({ hasText: "تم تجاوز الحد الائتماني للعميل، راجع رصيد العميل والمتبقي من الفاتورة" }),
      ).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
      expect((await callApi(request, "GET", `/sales-invoices/${invoice.id}`)).status).toBe("DRAFT");
    });

    test("post refused: the stock left after the draft was saved → INSUFFICIENT_STOCK, line red, then ترحيل disabled", async ({
      page,
      request,
    }) => {
      const invoice = await createDraft(request, {
        notes: "رصيد نقص بعد الحفظ",
        lines: [{ productId: soap.id, itemUnitId: piece.id, quantity: 50, unitPrice: 18 }],
      });
      await page.goto(`/sales-invoices/${invoice.id}`);
      const postButton = page.getByRole("button", { name: "ترحيل", exact: true });
      await expect(postButton).toBeEnabled();

      // Meanwhile the warehouse loses most of the pieces (تسوية 100 → 10).
      const rows = await callApi(request, "GET", `/product-inventory/inventory/${warehouse.id}`);
      const stockRow = rows.find((row) => row.productId === soap.id);
      await callApi(request, "PATCH", `/product-inventory/${stockRow.id}`, { quantity: 10, reason: `${tagText()} تسوية` });

      await postButton.click();
      await page.getByRole("dialog", { name: "ترحيل الفاتورة" }).getByRole("button", { name: "ترحيل الفاتورة" }).click();
      await expect(
        page.getByRole("alert").filter({ hasText: "البند رقم 1: الكمية المتاحة في المخزن غير كافية" }),
      ).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
      await expect(bodyRows(page).first()).toHaveClass(/bg-red-50/);
      // The silent refresh brings the warning: ترحيل disabled with the reason.
      await expect(
        page.getByRole("alert").filter({ hasText: `الكمية المتاحة في «${warehouse.name}» الآن لا تكفي للبنود: 1.` }),
      ).toBeVisible();
      await expect(postButton).toBeDisabled();
      expect(await soapStock(request)).toBe(10);
    });
  });
});
