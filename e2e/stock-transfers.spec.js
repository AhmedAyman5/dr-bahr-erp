// Stock transfers (التحويلات المخزنية): the stock they move (TEMPORARY testing rule: only the risky part).
// Docs: ../backend/doc/week3/stock-transfers.txt + week3flow.txt (W3-15 … W3-17, §6.4).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down. beforeEach creates, with a
// unique tag: branch A with warehouse A (an opening stock of 100 pieces @ 10 of a STOCK product with a carton of 12)
// and branch B with an empty warehouse B, + a SERVICE product (never offered on a transfer line). The test moves ONLY
// its own product between its own warehouses.
// A transfer that ends POSTED / CANCELLED (never deletable) is dated 2001 (TEST_DOC_DATE) and its notes contain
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
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";

const CODE_PATTERN = /ST-\d{4}-\d{6}/;

test.use({ timezoneId: "Africa/Cairo" });

// Today as "DD/MM/YYYY" (the tests run in the Cairo time zone).
function typedToday() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

// The red error text under a form field (not a Select's placeholder option with the same words).
function fieldError(page, text) {
  return page.locator("main p.text-red-600", { hasText: text });
}

function bodyRows(page) {
  return page.locator("main table tbody tr");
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
  let warehouseA;
  let warehouseB;
  let piece;
  let carton;
  let soap;
  let service;
  let defaultCurrency;

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-${tag}`;

  async function callApi(request, method, path, data) {
    const response = await request.fetch(`${API_URL}${path}`, { method, headers: headers(), data });
    const details = response.ok() ? "" : ` (${response.status()} ${await response.text()})`;
    expect(response.ok(), `${method} ${path} failed${details}`).toBeTruthy();
    return method === "DELETE" ? null : (await response.json()).data;
  }

  // The pieces of the test product in a warehouse now.
  async function soapStock(request, warehouse) {
    const rows = await callApi(request, "GET", `/product-inventory/inventory/${warehouse.id}`);
    return Number(rows.find((row) => row.productId === soap.id)?.quantity ?? 0);
  }

  async function itemCard(request, warehouse) {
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

    const branchA = await createByApi(request, token, "/branch", { name: `فرع تحويل أ ${tag}` });
    const branchB = await createByApi(request, token, "/branch", { name: `فرع تحويل ب ${tag}` });
    warehouseA = await createByApi(request, token, `/inventory/branch/${branchA.id}`, { name: `مخزن تحويل أ ${tag}`, address: "عنوان أ" });
    warehouseB = await createByApi(request, token, `/inventory/branch/${branchB.id}`, { name: `مخزن تحويل ب ${tag}`, address: "عنوان ب" });
    piece = await createByApi(request, token, "/item-unit", { name: `قطعة ${tag}` });
    carton = await createByApi(request, token, "/item-unit", { name: `كرتونة ${tag}` });
    const category = await createByApi(request, token, "/categories", { name: `تصنيف تحويلات ${tag}` });
    const prices = { retailPrice: 20, wholesalePrice: 18, bulkWholesalePrice: 16 };
    soap = await createByApi(request, token, "/products", {
      name: `صابون تحويل ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      ...prices,
    });
    service = await createByApi(request, token, "/products", {
      name: `خدمة تحويل ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      itemType: "SERVICE",
      ...prices,
    });
    await createByApi(request, token, `/products/${soap.id}/units`, { itemUnitId: carton.id, factor: 12 });
    await createByApi(request, token, `/product-inventory/inventory/${warehouseA.id}`, {
      productId: soap.id,
      quantity: 100,
      costPrice: 10,
    });

    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    // Transfers: POSTED → cancelled (they stay, CANCELLED); DRAFT → deleted.
    const response = await request.get(`${API_URL}/stock-transfers`, {
      headers: headers(),
      params: { search: tagText(), pageSize: 100 },
    });
    for (const transfer of (await response.json()).data?.items ?? []) {
      if (transfer.status === "POSTED") await request.post(`${API_URL}/stock-transfers/${transfer.id}/cancel`, { headers: headers() });
      if (transfer.status === "DRAFT") await request.delete(`${API_URL}/stock-transfers/${transfer.id}`, { headers: headers() });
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
    tag = undefined;
  });

  test("2 cartons A → B: no SERVICE, A hidden in إلى مخزن, the hint; post → A −24, B +24 at A's average; cancel → back", async ({
    page,
    request,
  }) => {
    await page.goto("/stock-transfers/new");
    await expect(page.getByRole("heading", { name: "تحويل مخزني جديد" })).toBeVisible();
    await expect(page.getByLabel("تاريخ التحويل")).toHaveValue(typedToday());
    await page.getByLabel("تاريخ التحويل").fill(typedDate(TEST_DOC_DATE)); // it will be posted: 2001

    // "إلى مخزن" never lists the chosen "من مخزن".
    const toSelect = page.getByLabel("إلى مخزن");
    await expect(toSelect.locator(`option[value="${warehouseA.id}"]`)).toHaveCount(1);
    await page.getByLabel("من مخزن").selectOption(warehouseA.id);
    await expect(toSelect.locator(`option[value="${warehouseA.id}"]`)).toHaveCount(0);
    await toSelect.selectOption(warehouseB.id);
    await page.getByLabel("ملاحظات").fill(`${tagText()} ترحيل وإلغاء`);

    // No price / discount / total columns on a transfer.
    await expect(page.getByRole("columnheader", { name: "الإجمالي" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "خصم البند" })).toHaveCount(0);

    // A SERVICE product is not offered; the STOCK one is.
    const productBox = page.getByRole("combobox", { name: "الصنف — البند 1" });
    await productBox.fill(service.name);
    await expect(page.getByRole("listbox").getByRole("option", { name: new RegExp(service.name) })).toHaveCount(0);
    await productBox.fill(soap.name);
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(soap.name) }).click();

    await page.getByLabel("الوحدة — البند 1").selectOption(carton.id);
    await page.getByLabel("الكمية — البند 1").fill("2");
    await expect(page.getByText(`= 24 قطعة ${tag}`)).toBeVisible();
    // The stock of "من مخزن" under the product (24 ≤ 100: no amber warning).
    await expect(page.getByText(`المتاح في المخزن: 100 قطعة ${tag}`)).toBeVisible();
    await expect(page.getByText("الكمية أكبر من المتاح في المخزن")).toHaveCount(0);

    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/stock-transfers` && req.method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const body = (await sent).postDataJSON();
    expect(body).toEqual({
      transferDate: TEST_DOC_DATE,
      fromWarehouseId: warehouseA.id,
      toWarehouseId: warehouseB.id,
      notes: `${tagText()} ترحيل وإلغاء`,
      lines: [{ productId: soap.id, itemUnitId: carton.id, quantity: 2 }],
    });

    // Details (DRAFT): no value yet, the stock did not move.
    await expect(page).toHaveURL(/\/stock-transfers\/[^/]+$/);
    const code = await headingCode(page);
    await expect(page.getByRole("alert").filter({ hasText: `تم إنشاء التحويل ${code}` })).toBeVisible();
    await expect(page.getByText("قيمة التحويل")).toHaveCount(0);
    expect(await soapStock(request, warehouseA)).toBe(100);

    // ترحيل: the confirm names both warehouses.
    await page.getByRole("button", { name: "ترحيل", exact: true }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل التحويل" });
    await expect(postDialog).toContainText(`سيتم إخراج كميات البنود من «${warehouseA.name}» وإدخالها إلى «${warehouseB.name}»`);
    await postDialog.getByRole("button", { name: "ترحيل التحويل" }).click();

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText("مُرحّل");
    await expect(page.getByRole("alert").filter({ hasText: "تم ترحيل التحويل ونقل الكميات" })).toBeVisible();
    // 24 pieces at A's average 10 → قيمة التحويل 240.00; تكلفة القطعة 10.00.
    const symbol = defaultCurrency.symbol || defaultCurrency.code;
    await expect(page.getByText("قيمة التحويل")).toBeVisible();
    await expect(page.getByText(`240.00 ${symbol}`)).toBeVisible();
    await expect(page.locator("main table tbody tr").first()).toContainText(`10.00 ${symbol}`);

    expect(await soapStock(request, warehouseA)).toBe(76);
    expect(await soapStock(request, warehouseB)).toBe(24);
    const cardB = await itemCard(request, warehouseB);
    const transferIn = cardB.movements.find((movement) => movement.type === "TRANSFER_IN");
    expect(transferIn).toMatchObject({ sourceType: "ST", sourceCode: code });
    expect(Number(transferIn.quantity)).toBe(24);
    expect(Number(transferIn.unitCost)).toBe(10);

    // إلغاء التحويل: the pieces go back to A.
    await page.getByRole("button", { name: "إلغاء التحويل" }).click();
    const cancelDialog = page.getByRole("dialog", { name: "إلغاء التحويل" });
    await expect(cancelDialog).toContainText(`ستعود الكميات من «${warehouseB.name}» إلى «${warehouseA.name}»`);
    await cancelDialog.getByRole("button", { name: "إلغاء التحويل" }).click();
    await expect(heading).toContainText("ملغي");
    await expect(page.getByRole("alert").filter({ hasText: `تم إلغاء التحويل وإرجاع الكميات إلى «${warehouseA.name}»` })).toBeVisible();

    expect(await soapStock(request, warehouseA)).toBe(100);
    expect(await soapStock(request, warehouseB)).toBe(0);
  });

  // A DRAFT transfer through the API (notes carry the tag). Default: A → B, 10 pieces, 2001.
  async function createTransfer(request, overrides = {}) {
    return createByApi(request, token, "/stock-transfers", {
      transferDate: TEST_DOC_DATE,
      fromWarehouseId: warehouseA.id,
      toWarehouseId: warehouseB.id,
      lines: [{ productId: soap.id, itemUnitId: piece.id, quantity: 10 }],
      ...overrides,
      notes: `${tagText()} ${overrides.notes ?? "تحويل"}`,
    });
  }

  test("validation: from / to required, a matching من clears إلى, ≥ 1 line → nothing sent", async ({ page }) => {
    let posts = 0;
    page.on("request", (req) => {
      if (req.url() === `${API_URL}/stock-transfers` && req.method() === "POST") posts += 1;
    });
    await page.goto("/stock-transfers/new");
    await expect(page.getByRole("heading", { name: "تحويل مخزني جديد" })).toBeVisible();
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByRole("alert").first()).toContainText("راجع الحقول المحددة باللون الأحمر");
    await expect(fieldError(page, "اختر المخزن المحوَّل منه")).toBeVisible();
    await expect(fieldError(page, "اختر المخزن المحوَّل إليه")).toBeVisible();
    await expect(page.getByText("يجب إضافة بند واحد على الأقل")).toBeVisible();

    // إلى = B, then من = B too → إلى is cleared (the two can never be the same).
    await page.getByLabel("إلى مخزن").selectOption(warehouseB.id);
    await page.getByLabel("من مخزن").selectOption(warehouseB.id);
    await expect(page.getByLabel("إلى مخزن")).toHaveValue("");
    await expect(page.getByLabel("إلى مخزن").locator(`option[value="${warehouseB.id}"]`)).toHaveCount(0);
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(fieldError(page, "اختر المخزن المحوَّل إليه")).toBeVisible();
    await expect(fieldError(page, "اختر المخزن المحوَّل منه")).toHaveCount(0);
    expect(posts).toBe(0);
  });

  test("DRAFT short stock: amber alert + ترحيل disabled; edit the quantity → can post; delete the DRAFT", async ({
    page,
    request,
  }) => {
    const transfer = await createTransfer(request, {
      notes: "رصيد غير كاف",
      lines: [{ productId: soap.id, itemUnitId: piece.id, quantity: 150 }],
    });
    await page.goto(`/stock-transfers/${transfer.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
    await expect(
      page.getByRole("alert").filter({ hasText: `الكمية المتاحة في «${warehouseA.name}» الآن لا تكفي للبنود: 1.` }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toBeDisabled();
    const reason = "الكمية المتاحة في المخزن المحوَّل منه لا تكفي للبنود: 1 — لا يمكن الترحيل الآن";
    await expect(page.locator(`span[title="${reason}"]`)).toHaveCount(1);

    // Edit: 150 → 5 (amber hint while 150, gone at 5); the full lines are sent.
    await page.getByRole("link", { name: "تعديل التحويل" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`تعديل التحويل المخزني ${transfer.code}`);
    await expect(page.getByText("الكمية أكبر من المتاح في المخزن")).toBeVisible();
    await page.getByLabel("الكمية — البند 1").fill("5");
    await expect(page.getByText("الكمية أكبر من المتاح في المخزن")).toHaveCount(0);
    const patched = page.waitForRequest(
      (req) => req.url() === `${API_URL}/stock-transfers/${transfer.id}` && req.method() === "PATCH",
    );
    await page.getByRole("button", { name: "حفظ" }).click();
    expect((await patched).postDataJSON().lines).toEqual([{ productId: soap.id, itemUnitId: piece.id, quantity: 5 }]);
    await expect(page.getByRole("alert").filter({ hasText: "تم حفظ التعديلات" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "لا تكفي للبنود" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toBeEnabled();

    // Delete the DRAFT → the list with the message; nothing moved.
    await page.getByRole("button", { name: "حذف", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "حذف التحويل" });
    await expect(dialog).toContainText(`هل أنت متأكد من حذف التحويل ${transfer.code}؟`);
    await dialog.getByRole("button", { name: "حذف التحويل" }).click();
    await expect(page).toHaveURL(/\/stock-transfers$/);
    await expect(page.getByRole("alert").filter({ hasText: `تم حذف التحويل ${transfer.code}` })).toBeVisible();
    expect(await soapStock(request, warehouseA)).toBe(100);
  });

  test("list: filters (from, to, status) + search", async ({ page, request }) => {
    const draftAB = await createTransfer(request, { notes: "مسودة أ ب" });
    const draftBA = await createTransfer(request, {
      notes: "مسودة ب أ",
      fromWarehouseId: warehouseB.id,
      toWarehouseId: warehouseA.id,
    });
    const posted = await createTransfer(request, { notes: "مرحل" });
    await callApi(request, "POST", `/stock-transfers/${posted.id}/post`);

    await page.goto("/stock-transfers");
    await expect(page.getByRole("heading", { name: "التحويلات المخزنية" })).toBeVisible();
    const search = page.getByPlaceholder("بحث برقم التحويل أو الملاحظات");
    await search.fill(tagText());
    await expect(bodyRows(page)).toHaveCount(3);
    await expect(page.getByRole("button", { name: `تعديل ${posted.code}` })).toBeDisabled();

    await page.getByLabel("من مخزن").selectOption(warehouseB.id);
    await expect(bodyRows(page)).toHaveCount(1);
    await expect(bodyRows(page).first()).toContainText(draftBA.code);
    await page.getByLabel("من مخزن").selectOption("");
    await page.getByLabel("إلى مخزن").selectOption(warehouseB.id);
    await expect(bodyRows(page)).toHaveCount(2);
    await expect(bodyRows(page).filter({ hasText: draftBA.code })).toHaveCount(0);
    await page.getByLabel("الحالة").selectOption("POSTED");
    await expect(bodyRows(page)).toHaveCount(1);
    await expect(bodyRows(page).first()).toContainText(posted.code);
    await expect(bodyRows(page).first()).toContainText("مُرحّل");
    await page.getByLabel("الحالة").selectOption("DRAFT");
    await expect(bodyRows(page)).toHaveCount(1);
    await expect(bodyRows(page).first()).toContainText(draftAB.code);

    await page.getByRole("button", { name: "مسح الفلاتر" }).first().click();
    await expect(search).toHaveValue("");
    await expect(page.getByLabel("إلى مخزن")).toHaveValue("");
    await expect(page.getByRole("button", { name: "مسح الفلاتر" })).toBeHidden();
  });

  test.describe("expected API errors", () => {
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test("cancel refused: the destination no longer has the goods → INSUFFICIENT_STOCK message, still POSTED", async ({
      page,
      request,
    }) => {
      const transfer = await createTransfer(request, { notes: "إلغاء مرفوض" });
      await callApi(request, "POST", `/stock-transfers/${transfer.id}/post`);
      expect(await soapStock(request, warehouseB)).toBe(10);
      // B sold / used most of them (تسوية 10 → 4).
      const rowsB = await callApi(request, "GET", `/product-inventory/inventory/${warehouseB.id}`);
      const rowB = rowsB.find((row) => row.productId === soap.id);
      await callApi(request, "PATCH", `/product-inventory/${rowB.id}`, { quantity: 4, reason: `${tagText()} تسوية` });

      await page.goto(`/stock-transfers/${transfer.id}`);
      await page.getByRole("button", { name: "إلغاء التحويل" }).click();
      await page.getByRole("dialog", { name: "إلغاء التحويل" }).getByRole("button", { name: "إلغاء التحويل" }).click();
      await expect(
        page.getByRole("alert").filter({
          hasText: `البند رقم 1: الكمية المتاحة في المخزن غير كافية — البضاعة لم تعد موجودة كلها في «${warehouseB.name}» (تم بيعها أو تحويلها)`,
        }),
      ).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("مُرحّل");
      await expect(page.locator("main table tbody tr").first()).toHaveClass(/bg-red-50/);
      expect(await soapStock(request, warehouseA)).toBe(90);

      // Back to 10 in B so afterEach can cancel it.
      await callApi(request, "PATCH", `/product-inventory/${rowB.id}`, { quantity: 10, reason: `${tagText()} تسوية` });
    });
  });
});
