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
  getE2eCustomer,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";

const CODE_PATTERN = /SI-\d{4}-\d{6}/;

test.use({ timezoneId: "Africa/Cairo" });

// Today as "DD/MM/YYYY" (the tests run in the Cairo time zone).
function typedToday() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function bodyRows(page) {
  return page.locator("main table tbody tr");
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
    await deleteByTag(request, token, "/products", tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    // The permanent test customer is never deleted.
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
      taxPercent: 0,
    });
    expect(body.lines).toEqual([{ productId: soap.id, itemUnitId: piece.id, quantity: 3, unitPrice: 18 }]);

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
});
