// أذون الهالك (scrap notes, SW, Week 8): the stock and money they move (TEMPORARY testing rule: only the risky part).
// Docs: ../backend/doc/week8/scrap-notes.txt + week8flow.txt (W8-16 … W8-18, §6.2).
//
// Mocked (no backend): the warehouse order (the damaged-goods warehouse FIRST), no SERVICE product, a product twice is
// refused before saving, the exact POST body, a post refused for stock (its Arabic text), the cost columns only with
// cost.view, and the buttons by key (أمين مخزن creates but never posts; the accountant posts but never edits).
// Real API ("with backend", skipped when it is down): beforeEach creates, with a unique tag, a branch + warehouse + a
// STOCK product with an opening stock of 10 pieces @ 10.5. The test scraps 2 pieces (dated 2001, notes "e2e-<tag>"):
// post → SCRAP movement −2, the entry 5103 Dr / 1104 Cr 21.00 at the average cost; cancel → the pieces back + the
// reversal. afterEach: POSTED → cancelled, DRAFT → deleted (found by ?warehouseId=), then the tagged setup records.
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
import { BRANCH, PRODUCT, SUPPLIER, WAREHOUSE } from "./fake-records";
import { ACCOUNTANT_USER, CORS, STOREKEEPER_USER, mockGet, openMocked } from "./permission-fixtures";

// Answers one method of <pathname> (the other methods go on to the earlier mocks) and keeps every body sent.
async function mockWrite(page, method, pathname, status, data) {
  const bodies = [];
  await page.route(
    (url) => url.pathname === pathname,
    (route) => {
      if (route.request().method() !== method) return route.fallback();
      bodies.push(route.request().postDataJSON());
      const json = status < 300 ? { message: "ok", data } : data;
      return route.fulfill({ status, headers: CORS, json });
    },
  );
  return bodies;
}

async function chooseProduct(page, row, name) {
  const box = page.getByRole("combobox", { name: `الصنف — البند ${row}` });
  await box.fill(name);
  await page.getByRole("listbox").getByRole("option", { name: new RegExp(name) }).first().click();
}

test.describe("mocked", () => {
  test.use({ allowedConsoleErrors: [/status of (400|404)/] });

  const DAMAGED = { id: "wd", name: "تالف - فرع القاهرة", branchId: BRANCH.id, isDamaged: true };
  const NORMAL = { ...WAREHOUSE, isDamaged: false };
  const SERVICE = { ...PRODUCT, id: "p2", code: "PRD-000002", name: "أجرة صيانة", itemType: "SERVICE" };
  const PIECE_UNITS = [{ id: null, itemUnitId: "unit1", itemUnit: { id: "unit1", name: "قطعة" }, factor: "1", isPrimary: true }];

  function scrapNote(status, { withCost = true } = {}) {
    const cost = withCost && status !== "DRAFT" ? { unitCost: "400", totalCost: "400" } : {};
    return {
      id: "sw1",
      code: "SW-2026-000001",
      scrapDate: "2026-12-07T00:00:00.000Z",
      status,
      branchId: BRANCH.id,
      branch: BRANCH,
      warehouseId: DAMAGED.id,
      warehouse: { id: DAMAGED.id, name: DAMAGED.name, isDamaged: true },
      notes: null,
      journalEntry: status === "DRAFT" ? null : { id: "je1", code: "JE-2026-000037" },
      _count: { lines: 1 },
      lines: [
        {
          id: "swl1",
          productId: PRODUCT.id,
          itemUnitId: "unit1",
          quantity: "1",
          baseQuantity: "1",
          reason: "DEFECT",
          supplierId: SUPPLIER.id,
          notes: null,
          product: { id: PRODUCT.id, code: PRODUCT.code, name: PRODUCT.name },
          itemUnit: { id: "unit1", code: "unit-1", name: "قطعة" },
          supplier: { id: SUPPLIER.id, code: SUPPLIER.code, name: SUPPLIER.name },
          ...cost,
        },
      ],
      createdDate: "2026-12-07T08:00:00.000Z",
      createdByUser: { id: "u1", username: "admin" },
    };
  }

  async function openForm(page) {
    await openMocked(page, "/scrap-notes/new", async () => {
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/inventory", [NORMAL, DAMAGED]);
      await mockGet(page, "/products", [PRODUCT, SERVICE]);
      await mockGet(page, "/supplier", [SUPPLIER]);
      await mockGet(page, `/products/${PRODUCT.id}/units`, PIECE_UNITS);
      await mockGet(page, `/product-inventory/inventory/${DAMAGED.id}`, [{ productId: PRODUCT.id, quantity: "1", costPrice: "400" }]);
    });
    await expect(page.getByRole("heading", { level: 1, name: "إذن هالك جديد" })).toBeVisible();
  }

  test("form: the damaged warehouse first, no SERVICE, a product twice refused, the exact body", async ({ page }) => {
    await openForm(page);
    const warehouse = page.getByLabel(/^المخزن\*?$/);
    await expect(warehouse.locator("option")).toHaveCount(3);
    const texts = (await warehouse.locator("option").allTextContents()).map((text) => text.trim());
    expect(texts.slice(1)).toEqual([DAMAGED.name, `${NORMAL.name} — ${BRANCH.name}`]);
    await warehouse.selectOption(DAMAGED.id);
    await expect(page.getByText("هنا بتدخل البضاعة اللي رجعت «تالف» من مرتجعات البيع")).toBeVisible();

    // A SERVICE product is not offered.
    const productBox = page.getByRole("combobox", { name: "الصنف — البند 1" });
    await productBox.fill(SERVICE.name);
    await expect(page.getByRole("listbox").getByRole("option", { name: new RegExp(SERVICE.name) })).toHaveCount(0);
    await chooseProduct(page, 1, PRODUCT.name);
    await page.getByLabel("الكمية — البند 1").fill("2");
    // The stock hint: 1 piece only → amber (a warning, never blocks).
    await expect(page.getByText("المتاح في المخزن: 1 قطعة")).toBeVisible();
    await expect(page.getByText("الكمية أكبر من المتاح في المخزن")).toBeVisible();
    await page.getByLabel("الكمية — البند 1").fill("1");
    await expect(page.getByText("الكمية أكبر من المتاح في المخزن")).toHaveCount(0);

    // The reason is required; the same product on a 2nd line is refused before saving (nothing sent).
    const posted = await mockWrite(page, "POST", "/scrap-notes", 201, scrapNote("DRAFT"));
    await page.getByRole("button", { name: "إضافة بند" }).click();
    await chooseProduct(page, 2, PRODUCT.name);
    await page.getByLabel("الكمية — البند 2").fill("1");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByText("الصنف ده متكرر في الإذن")).toBeVisible();
    await expect(page.getByText("اختار السبب").first()).toBeVisible();
    expect(posted).toHaveLength(0);

    await page.getByRole("button", { name: "حذف البند رقم 2" }).click();
    await page.getByRole("dialog", { name: "حذف البند" }).getByRole("button", { name: "حذف البند" }).click();
    await page.getByLabel("السبب — البند 1").selectOption("DEFECT");
    await mockGet(page, "/scrap-notes/sw1", scrapNote("DRAFT"));
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page).toHaveURL(/\/scrap-notes\/sw1$/);
    expect(posted).toHaveLength(1);
    // Never branchId / code / status / costs; no empty supplier or notes.
    expect(posted[0]).toEqual({
      scrapDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      warehouseId: DAMAGED.id,
      lines: [{ productId: PRODUCT.id, itemUnitId: "unit1", quantity: 1, reason: "DEFECT" }],
    });
  });

  test("a post refused for stock → «البند رقم 1: الكمية في المخزن مش كفاية»", async ({ page }) => {
    await openMocked(page, "/scrap-notes/sw1", async () => {
      await mockGet(page, "/scrap-notes/sw1", scrapNote("DRAFT"));
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, `/product-inventory/inventory/${DAMAGED.id}`, [{ productId: PRODUCT.id, quantity: "5", costPrice: "400" }]);
      await page.route(
        (url) => url.pathname === "/scrap-notes/sw1/post",
        (route) =>
          route.fulfill({
            status: 400,
            headers: CORS,
            json: { statusCode: 400, message: "x", error: "Bad Request", code: "INSUFFICIENT_STOCK", field: "lines.0.quantity" },
          }),
      );
    });
    await page.getByRole("button", { name: "ترحيل", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "ترحيل الإذن" });
    await expect(dialog).toContainText(`البضاعة هتخرج من «${DAMAGED.name}» بمتوسط التكلفة`);
    await dialog.getByRole("button", { name: "ترحيل الإذن" }).click();
    await expect(page.getByText("البند رقم 1: الكمية في المخزن مش كفاية")).toBeVisible();
  });

  test("the admin on a POSTED one: the cost columns, «إلغاء الإذن», «عرض القيد»", async ({ page }) => {
    // The admin, POSTED: «تكلفة القطعة» + «التكلفة» + «إلغاء الإذن».
    await openMocked(page, "/scrap-notes/sw1", async () => {
      await mockGet(page, "/scrap-notes/sw1", scrapNote("POSTED"));
      await mockGet(page, "/products", [PRODUCT]);
    });
    await expect(page.getByRole("columnheader", { name: "تكلفة القطعة" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "التكلفة", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "إلغاء الإذن" })).toBeVisible();
    await expect(page.getByRole("link", { name: "عرض القيد" })).toHaveAttribute(
      "href",
      "/journal-entries?sourceType=SW&sourceCode=SW-2026-000001",
    );
  });

  test("the storekeeper (no cost.view): no cost column; a DRAFT: تعديل + حذف, no ترحيل", async ({ page }) => {
    await openMocked(
      page,
      "/scrap-notes/sw1",
      async () => {
        // The server leaves the cost keys OUT for him (absent, not null).
        await mockGet(page, "/scrap-notes/sw1", scrapNote("POSTED", { withCost: false }));
        await mockGet(page, "/products", [PRODUCT]);
      },
      STOREKEEPER_USER,
    );
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مُرحّل");
    await expect(page.getByRole("columnheader", { name: "تكلفة القطعة" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "التكلفة", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "إلغاء الإذن" })).toHaveCount(0);

    await mockGet(page, "/scrap-notes/sw1", scrapNote("DRAFT"));
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
    await expect(page.getByRole("link", { name: "تعديل", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "حذف", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toHaveCount(0);
  });

  test("the accountant: a DRAFT shows ترحيل, never تعديل / حذف", async ({ page }) => {
    await openMocked(
      page,
      "/scrap-notes/sw1",
      async () => {
        await mockGet(page, "/scrap-notes/sw1", scrapNote("DRAFT"));
        await mockGet(page, "/products", [PRODUCT]);
      },
      ACCOUNTANT_USER,
    );
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "تعديل", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "حذف", exact: true })).toHaveCount(0);
  });
});

test.describe("with backend", () => {
  test.use({ timezoneId: "Africa/Cairo" });

  let token;
  let tag;
  let warehouse;
  let piece;
  let brush;
  let request;

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-${tag}`;
  const toCents = (value) => Math.round(Number(value) * 100);

  async function callApi(method, path, data) {
    const response = await request.fetch(`${API_URL}${path}`, { method, headers: headers(), data });
    const details = response.ok() ? "" : ` (${response.status()} ${await response.text()})`;
    expect(response.ok(), `${method} ${path} failed${details}`).toBeTruthy();
    return method === "DELETE" ? null : (await response.json()).data;
  }

  async function brushStock() {
    const rows = await callApi("GET", `/product-inventory/inventory/${warehouse.id}`);
    return Number(rows.find((row) => row.productId === brush.id)?.quantity ?? 0);
  }

  async function entryLines(code) {
    const { items } = await callApi("GET", `/journal-entries?sourceType=SW&sourceCode=${code}&pageSize=10`);
    return items;
  }

  test.beforeEach(async ({ page, request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    request = apiRequest;
    tag = randomTag();
    const session = await apiLogin(apiRequest);
    token = session.access_token;

    const branch = await createByApi(apiRequest, token, "/branch", { name: `فرع هالك ${tag}` });
    warehouse = await createByApi(apiRequest, token, `/inventory/branch/${branch.id}`, { name: `مخزن هالك ${tag}`, address: "عنوان" });
    piece = await createByApi(apiRequest, token, "/item-unit", { name: `قطعة ${tag}` });
    const category = await createByApi(apiRequest, token, "/categories", { name: `تصنيف هالك ${tag}` });
    brush = await createByApi(apiRequest, token, "/products", {
      name: `فرشة هالك ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      retailPrice: 15,
      wholesalePrice: 13,
      bulkWholesalePrice: 12,
    });
    await createByApi(apiRequest, token, `/product-inventory/inventory/${warehouse.id}`, {
      productId: brush.id,
      quantity: 10,
      costPrice: 10.5,
    });
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    if (!token || !tag) return;
    if (warehouse) {
      const { items } = await callApi("GET", `/scrap-notes?warehouseId=${warehouse.id}&pageSize=100`);
      for (const note of items ?? []) {
        if (note.status === "POSTED") await request.post(`${API_URL}/scrap-notes/${note.id}/cancel`, { headers: headers() });
        if (note.status === "DRAFT") await request.delete(`${API_URL}/scrap-notes/${note.id}`, { headers: headers() });
      }
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  test("2 broken pieces: post → SCRAP −2, 5103 Dr / 1104 Cr 21.00 at the average; cancel → back + the reversal", async ({
    page,
  }) => {
    await page.goto("/scrap-notes");
    await page.getByRole("link", { name: "إذن هالك جديد" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "إذن هالك جديد" })).toBeVisible();
    await page.getByLabel(/^التاريخ\*?$/).fill(typedDate(TEST_DOC_DATE)); // it will be posted: 2001
    await page.getByLabel(/^المخزن\*?$/).selectOption(warehouse.id);
    await page.getByLabel(/^ملاحظات$/).first().fill(`${tagText()} ترحيل وإلغاء`);
    await chooseProduct(page, 1, brush.name);
    await page.getByLabel("الكمية — البند 1").fill("2");
    await page.getByLabel("السبب — البند 1").selectOption("BROKEN");
    await expect(page.getByText(`المتاح في المخزن: 10 قطعة ${tag}`)).toBeVisible();
    await page.getByRole("button", { name: "حفظ" }).click();

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(/SW-2001-\d{6}/);
    await expect(heading).toContainText("مسودة");
    const code = (await heading.locator("span[dir=ltr]").first().textContent()).trim();

    await page.getByRole("button", { name: "ترحيل", exact: true }).click();
    await page.getByRole("dialog", { name: "ترحيل الإذن" }).getByRole("button", { name: "ترحيل الإذن" }).click();
    await expect(heading).toContainText("مُرحّل");
    // The lines: the warehouse's average 10.5 → 2 × 10.5 = 21.00 (the server's numbers).
    const row = page.locator("main table:visible tbody tr").first();
    await expect(row).toContainText("كسر");
    await expect(row).toContainText("10.50");
    await expect(row).toContainText("21.00");

    expect(await brushStock()).toBe(8);
    const card = await callApi("GET", `/stock-movements/item-card?productId=${brush.id}&warehouseId=${warehouse.id}`);
    const scrap = card.movements.find((movement) => movement.type === "SCRAP");
    expect(scrap).toMatchObject({ sourceType: "SW", sourceCode: code });
    expect(Math.abs(Number(scrap.quantity))).toBe(2);

    const [entryRow] = await entryLines(code);
    const entry = await callApi("GET", `/journal-entries/${entryRow.id}`);
    const lines = entry.lines
      .map((line) => ({ accountId: line.accountId, debit: toCents(line.debit), credit: toCents(line.credit) }))
      .sort((a, b) => a.accountId.localeCompare(b.accountId));
    expect(lines).toEqual([
      { accountId: "acc-1104", debit: 0, credit: 2100 },
      { accountId: "acc-5103", debit: 2100, credit: 0 },
    ]);

    // إلغاء الإذن: the 2 pieces come back at the same cost; the entry is reversed.
    await page.getByRole("button", { name: "إلغاء الإذن" }).click();
    await page.getByRole("dialog", { name: "إلغاء الإذن" }).getByRole("button", { name: "إلغاء الإذن" }).click();
    await expect(heading).toContainText("ملغي");
    await expect(page.getByRole("link", { name: "عرض القيود" })).toBeVisible();
    expect(await brushStock()).toBe(10);
    expect(await entryLines(code)).toHaveLength(2);
    const cardAfter = await callApi("GET", `/stock-movements/item-card?productId=${brush.id}&warehouseId=${warehouse.id}`);
    expect(cardAfter.movements.some((movement) => movement.type === "SCRAP_CANCEL")).toBe(true);
  });
});
