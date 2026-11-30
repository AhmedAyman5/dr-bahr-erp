// Stock counts (الجرد): the stock they set and the DRAFT → POSTED state machine (TEMPORARY testing rule: only the
// risky part). Docs: ../backend/doc/week3/stock-counts.txt + week3flow.txt (W3-18 … W3-21, §6.5).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down. beforeEach creates, with a
// unique tag: a branch with ONE warehouse holding 2 STOCK products (opening 100 @ 10 and 50 @ 5). The test counts
// ONLY its own warehouse. A POSTED count can never be cancelled or deleted: it is dated 2001 (TEST_DOC_DATE) and its
// notes contain "e2e-<tag>" (an allowed leftover, global-setup.js). afterEach: DRAFT counts of the warehouse →
// deleted (the list has no search: ?warehouseId=), then the tagged setup records.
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
  addDays,
} from "./helpers";

const CODE_PATTERN = /SC-2001-\d{6}/;

test.use({ timezoneId: "Africa/Cairo" });

// Today as "DD/MM/YYYY" (the tests run in the Cairo time zone).
function typedToday() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

test.describe("with backend", () => {
  let token;
  let tag;
  let branch;
  let warehouse;
  let piece;
  let soap;
  let shampoo;

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-${tag}`;

  async function callApi(request, method, path, data) {
    const response = await request.fetch(`${API_URL}${path}`, { method, headers: headers(), data });
    const details = response.ok() ? "" : ` (${response.status()} ${await response.text()})`;
    expect(response.ok(), `${method} ${path} failed${details}`).toBeTruthy();
    return method === "DELETE" ? null : (await response.json()).data;
  }

  async function stockRow(request, product) {
    const rows = await callApi(request, "GET", `/product-inventory/inventory/${warehouse.id}`);
    return rows.find((row) => row.productId === product.id);
  }

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    const session = await apiLogin(request);
    token = session.access_token;

    branch = await createByApi(request, token, "/branch", { name: `فرع جرد ${tag}` });
    warehouse = await createByApi(request, token, `/inventory/branch/${branch.id}`, { name: `مخزن جرد ${tag}`, address: "عنوان" });
    piece = await createByApi(request, token, "/item-unit", { name: `قطعة ${tag}` });
    const category = await createByApi(request, token, "/categories", { name: `تصنيف جرد ${tag}` });
    const prices = { retailPrice: 20, wholesalePrice: 18, bulkWholesalePrice: 16 };
    soap = await createByApi(request, token, "/products", {
      name: `صابون جرد ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      ...prices,
    });
    shampoo = await createByApi(request, token, "/products", {
      name: `شامبو جرد ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      ...prices,
    });
    const opening = [
      [soap, 100, 10],
      [shampoo, 50, 5],
    ];
    for (const [product, quantity, costPrice] of opening) {
      await createByApi(request, token, `/product-inventory/inventory/${warehouse.id}`, {
        productId: product.id,
        quantity,
        costPrice,
      });
    }

    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    // Counts of the test warehouse: DRAFT → deleted; a POSTED one stays (no cancel, no delete).
    const response = await request.get(`${API_URL}/stock-counts`, {
      headers: headers(),
      params: { warehouseId: warehouse.id, pageSize: 100 },
    });
    for (const count of (await response.json()).data?.items ?? []) {
      if (count.status === "DRAFT") await request.delete(`${API_URL}/stock-counts/${count.id}`, { headers: headers() });
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  test("open → count 98 / مطابق → save (reload keeps it) → stock changes outside → post: the counted number wins (98)", async ({
    page,
    request,
  }) => {
    await page.goto("/stock-counts");
    await expect(page.getByRole("heading", { name: "الجرد", exact: true })).toBeVisible();

    // فتح جرد جديد: today by default; this one will be posted → 2001.
    await page.getByRole("button", { name: "فتح جرد جديد" }).first().click();
    const dialog = page.getByRole("dialog", { name: "فتح جرد جديد" });
    await expect(dialog).toContainText("لا يتغير أي رصيد حتى الترحيل");
    await expect(dialog.getByLabel("تاريخ الجرد")).toHaveValue(typedToday());
    await dialog.getByLabel("تاريخ الجرد").fill(typedDate(TEST_DOC_DATE));
    await dialog.getByLabel("المخزن").selectOption(warehouse.id);
    await dialog.getByLabel("ملاحظات").fill(`${tagText()} جرد`);

    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/stock-counts` && req.method() === "POST");
    await dialog.getByRole("button", { name: "فتح الجرد" }).click();
    expect((await sent).postDataJSON()).toEqual({
      countDate: TEST_DOC_DATE,
      warehouseId: warehouse.id,
      notes: `${tagText()} جرد`,
    });

    // The sheet: one line per product of the warehouse, with its quantity now.
    await expect(page).toHaveURL(/\/stock-counts\/[^/]+$/);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(CODE_PATTERN);
    const code = (await heading.locator("span[dir=ltr]").first().textContent()).trim();
    await expect(page.getByRole("alert").filter({ hasText: `تم فتح الجرد ${code}` })).toBeVisible();
    const rows = page.locator("main table tbody tr");
    await expect(rows).toHaveCount(2);
    const soapRow = rows.filter({ hasText: soap.name });
    const shampooRow = rows.filter({ hasText: shampoo.name });
    await expect(soapRow).toContainText(`100 ${piece.name}`);
    await expect(shampooRow).toContainText(`50 ${piece.name}`);

    // Keyboard: Enter in row 1 → row 2's input, nothing saved (the values below overwrite this one).
    let patchSent = false;
    page.on("request", (req) => {
      if (req.url().endsWith("/lines") && req.method() === "PATCH") patchSent = true;
    });
    await rows.nth(0).getByRole("textbox").fill("7");
    await rows.nth(0).getByRole("textbox").press("Enter");
    await expect(rows.nth(1).getByRole("textbox")).toBeFocused();
    await expect(page.getByText("1 تعديل غير محفوظ")).toBeVisible();
    expect(patchSent).toBe(false);

    // Count: 98 typed, "مطابق" fills 50 → the preview difference.
    await page.getByLabel(`الكمية الفعلية — ${soap.name}`).fill("98");
    await page.getByRole("button", { name: `مطابق — ${shampoo.name}` }).click();
    await expect(page.getByLabel(`الكمية الفعلية — ${shampoo.name}`)).toHaveValue("50");
    await expect(soapRow.locator("td").nth(4)).toHaveText("عجز 2");
    await expect(shampooRow.locator("td").nth(4)).toHaveText("مطابق");
    await expect(page.getByText("2 تعديل غير محفوظ")).toBeVisible();
    // ترحيل waits for the save.
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toBeDisabled();

    const saved = page.waitForRequest((req) => req.url().endsWith("/lines") && req.method() === "PATCH");
    await page.getByRole("button", { name: "حفظ العد" }).click();
    const lines = (await saved).postDataJSON().lines;
    expect(lines.map((line) => line.countedQuantity).sort((a, b) => a - b)).toEqual([50, 98]);
    expect(Object.keys(lines[0]).sort()).toEqual(["countedQuantity", "lineId"]);
    await expect(page.getByRole("alert").filter({ hasText: "تم حفظ العد (2 بند)" })).toBeVisible();
    await expect(page.getByText("كل الكميات محفوظة")).toBeVisible();

    // Saved on the server: a reload shows the same values. The stock did not move yet.
    await page.reload();
    await expect(page.getByLabel(`الكمية الفعلية — ${soap.name}`)).toHaveValue("98");
    await expect(page.getByLabel(`الكمية الفعلية — ${shampoo.name}`)).toHaveValue("50");
    expect(Number((await stockRow(request, soap)).quantity)).toBe(100);

    // Meanwhile the balance changes outside the count: an adjustment of −5 (100 → 95).
    const row = await stockRow(request, soap);
    await callApi(request, "PATCH", `/product-inventory/${row.id}`, { quantity: 95, reason: `${tagText()} تسوية` });

    // ترحيل: the confirm says it is final.
    await page.getByRole("button", { name: "ترحيل", exact: true }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل الجرد" });
    await expect(postDialog).toContainText(`«${warehouse.name}»`);
    await expect(postDialog).toContainText("الترحيل نهائي ولا يمكن إلغاؤه");
    await postDialog.getByRole("button", { name: "ترحيل نهائي" }).click();

    await expect(heading).toContainText("مُرحّل");
    await expect(page.getByRole("alert").filter({ hasText: "تم ترحيل الجرد وضبط أرصدة 2 صنف" })).toBeVisible();

    // The counted number wins (98, not 95 − 2 = 93): an ADJUSTMENT +3 from the count; 50 = 50 → no movement.
    expect(Number((await stockRow(request, soap)).quantity)).toBe(98);
    expect(Number((await stockRow(request, shampoo)).quantity)).toBe(50);
    const card = await callApi(request, "GET", `/stock-movements/item-card?productId=${soap.id}&warehouseId=${warehouse.id}`);
    const fromCount = card.movements.filter((movement) => movement.sourceType === "SC");
    expect(fromCount).toHaveLength(1);
    expect(fromCount[0]).toMatchObject({ type: "ADJUSTMENT", sourceCode: code });
    expect(Number(fromCount[0].quantity)).toBe(3);
    const shampooCard = await callApi(request, "GET", `/stock-movements/item-card?productId=${shampoo.id}&warehouseId=${warehouse.id}`);
    expect(shampooCard.movements.filter((movement) => movement.sourceType === "SC")).toHaveLength(0);

    // POSTED: the server's final difference, no inputs, no cancel / edit / delete.
    await expect(soapRow.locator("td").nth(4)).toHaveText("زيادة 3");
    await expect(shampooRow.locator("td").nth(4)).toHaveText("مطابق");
    await expect(page.locator("main table input")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /إلغاء|حذف|تعديل|ترحيل/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "حفظ العد" })).toHaveCount(0);
  });

  test.describe("expected API errors", () => {
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test("open: a warehouse with no stock rows → لا توجد أصناف في هذا المخزن للجرد (the modal stays)", async ({
      page,
      request,
    }) => {
      const empty = await createByApi(request, token, `/inventory/branch/${branch.id}`, {
        name: `مخزن فارغ ${tag}`,
        address: "عنوان",
      });
      await page.goto("/stock-counts");
      await page.getByRole("button", { name: "فتح جرد جديد" }).first().click();
      const dialog = page.getByRole("dialog", { name: "فتح جرد جديد" });
      await dialog.getByLabel("المخزن").selectOption(empty.id);
      await dialog.getByRole("button", { name: "فتح الجرد" }).click();
      await expect(dialog.locator("p.text-red-600", { hasText: "لا توجد أصناف في هذا المخزن للجرد" })).toBeVisible();
      await expect(page).toHaveURL(/\/stock-counts$/);
    });
  });

  test("DRAFT sheet: the open-draft note, search / filter, −1 blocks حفظ العد, the unsaved guard, تعديل البيانات, delete", async ({
    page,
    request,
  }) => {
    const count = await createByApi(request, token, "/stock-counts", {
      countDate: TEST_DOC_DATE,
      warehouseId: warehouse.id,
      notes: `${tagText()} مسودة`,
    });

    // Opening another count on the same warehouse: the amber note links to the open draft.
    await page.goto("/stock-counts");
    await page.getByRole("button", { name: "فتح جرد جديد" }).first().click();
    const openDialog = page.getByRole("dialog", { name: "فتح جرد جديد" });
    await openDialog.getByLabel("المخزن").selectOption(warehouse.id);
    const note = openDialog.getByRole("alert").filter({ hasText: "يوجد جرد مسودة مفتوح لهذا المخزن" });
    await expect(note).toContainText("يمكنك إكماله بدل فتح جرد جديد");
    await note.getByRole("link", { name: count.code }).click();
    await expect(page).toHaveURL(new RegExp(`/stock-counts/${count.id}$`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(count.code);

    // Search + filter (client side, on the SAVED values).
    const rows = page.locator("main table tbody tr");
    await expect(rows).toHaveCount(2);
    await page.getByPlaceholder("بحث باسم الصنف أو الكود").fill("شامبو");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(shampoo.name);
    await expect(page.getByText("يظهر 1 من 2")).toBeVisible();
    await page.getByPlaceholder("بحث باسم الصنف أو الكود").fill("");
    await page.getByRole("combobox", { name: "عرض" }).selectOption({ label: "غير المعدود" });
    await expect(rows).toHaveCount(2);
    await page.getByRole("combobox", { name: "عرض" }).selectOption({ label: "المعدود" });
    await expect(page.getByText("يظهر 0 من 2")).toBeVisible();
    await page.getByRole("combobox", { name: "عرض" }).selectOption({ label: "الكل" });

    // A negative count: the red message, حفظ العد disabled.
    const soapInput = page.getByLabel(`الكمية الفعلية — ${soap.name}`);
    await soapInput.fill("-1");
    await expect(page.getByText("القيمة يجب ألا تقل عن 0")).toBeVisible();
    await expect(page.getByText("صحّح الكميات المظللة بالأحمر أولًا")).toBeVisible();
    await expect(page.getByRole("button", { name: "حفظ العد" })).toBeDisabled();
    await soapInput.fill("98");
    await expect(page.getByRole("button", { name: "حفظ العد" })).toBeEnabled();

    // Leaving with typed counts asks; "البقاء في الصفحة" keeps them.
    await page.getByRole("navigation").getByRole("link", { name: "الجرد" }).click();
    const guard = page.getByRole("dialog", { name: "تجاهل التغييرات" });
    await expect(guard).toContainText("لديك تغييرات غير محفوظة");
    await guard.getByRole("button", { name: "البقاء في الصفحة" }).click();
    await expect(page).toHaveURL(new RegExp(`/stock-counts/${count.id}$`));
    await expect(soapInput).toHaveValue("98");

    // تعديل البيانات: date + notes (the warehouse is read only).
    await page.getByRole("button", { name: "تعديل البيانات" }).click();
    const editDialog = page.getByRole("dialog", { name: "تعديل بيانات الجرد" });
    await expect(editDialog.getByLabel("المخزن")).toHaveAttribute("readonly", "");
    await editDialog.getByLabel("تاريخ الجرد").fill(typedDate(addDays(TEST_DOC_DATE, 1)));
    await editDialog.getByLabel("ملاحظات").fill(`${tagText()} ملاحظة معدلة`);
    const patched = page.waitForRequest((req) => req.url() === `${API_URL}/stock-counts/${count.id}` && req.method() === "PATCH");
    await editDialog.getByRole("button", { name: "حفظ" }).click();
    expect((await patched).postDataJSON()).toEqual({
      countDate: addDays(TEST_DOC_DATE, 1),
      notes: `${tagText()} ملاحظة معدلة`,
    });
    await expect(editDialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "تم حفظ بيانات الجرد" })).toBeVisible();
    await expect(page.locator("main dl")).toContainText(`${tagText()} ملاحظة معدلة`);
    // The typed count is still there (not saved).
    await expect(soapInput).toHaveValue("98");

    // Delete the DRAFT (no question about the typed counts) → the list with the message; no stock changed.
    await page.getByRole("button", { name: "حذف", exact: true }).click();
    const deleteDialog = page.getByRole("dialog", { name: "حذف الجرد" });
    await expect(deleteDialog).toContainText(`هل أنت متأكد من حذف الجرد ${count.code}؟ لن يتغير أي رصيد.`);
    await deleteDialog.getByRole("button", { name: "حذف الجرد" }).click();
    await expect(page).toHaveURL(/\/stock-counts$/);
    await expect(page.getByRole("alert").filter({ hasText: `تم حذف الجرد ${count.code}` })).toBeVisible();
    expect(Number((await stockRow(request, soap)).quantity)).toBe(100);
  });
});
