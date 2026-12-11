// Week 8 PART 0 (Prompt 80, FRONTEND_WEEK8_READ_FIRST 0.4 / 0.6 / 0.8 / 0.12): the changes to old screens that carry
// a real risk. All mocked (no backend: a damaged-goods warehouse exists only after a damaged return, and these bodies
// must be exact): a fake session + every other API call 404 (mockOtherApi).
// - the sales return form: «حالة البضاعة» تالف → condition DAMAGED, never a warehouseId; the amber hints;
// - the damaged-goods warehouse (isDamaged) is NOT offered by the sales / purchase invoice forms, but IS by a transfer;
// - the warehouse delete refusal "still has stock" → its Arabic text (the vehicle's text stays for the other one);
// - the product form's «مدة الضمان (شهور)»: a number on create, null when emptied on edit, 0 – 120 checked first.
import { test, expect } from "./helpers";
import { BRANCH, CUSTOMER, EGP, PRODUCT, SUPPLIER, WAREHOUSE, salesInvoice } from "./fake-records";
import { CORS, mockGet, openMocked } from "./permission-fixtures";

test.use({ allowedConsoleErrors: [/status of (400|404)/] });

const DAMAGED_WAREHOUSE = { id: "wd", name: "تالف - فرع القاهرة", branchId: "b1", isDamaged: true };
const NORMAL_WAREHOUSE = { ...WAREHOUSE, isDamaged: false };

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

// The option texts of a native <select> (the warehouse dropdowns).
async function optionTexts(select) {
  return (await select.locator("option").allTextContents()).map((text) => text.trim());
}

test.describe("sales return: «حالة البضاعة»", () => {
  // A POSTED invoice with one line: 10 pieces at 100.
  const INVOICE = {
    ...salesInvoice("POSTED"),
    salesReturns: [],
    lines: [
      {
        id: "sil1",
        productId: "p1",
        product: { id: "p1", code: PRODUCT.code, name: PRODUCT.name, itemType: "STOCK" },
        itemUnitId: "unit1",
        itemUnit: { id: "unit1", name: "قطعة" },
        unitFactor: "1",
        quantity: "10",
        unitPrice: "100",
        discountPercent: "0",
        discountValue: "0",
        lineTotal: "1000",
      },
    ],
  };
  const RETURNABLE = {
    invoiceId: "si1",
    lines: [{ lineId: "sil1", productId: "p1", quantity: "10", returnedQuantity: "0", remainingQuantity: "10" }],
  };

  async function openNewReturn(page) {
    let posted = [];
    await openMocked(page, "/sales-returns/new?invoice=si1", async () => {
      await mockGet(page, "/customer", [CUSTOMER]);
      await mockGet(page, "/currency", [EGP]);
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/sales-invoices/si1", INVOICE);
      await mockGet(page, "/sales-invoices/si1/returnable", RETURNABLE);
      // The created DRAFT, as the server answers it: the damaged-goods warehouse it chose.
      posted = await mockWrite(page, "POST", "/sales-returns", 201, { id: "sr9", code: "SR-2026-000009" });
    });
    await expect(page.getByRole("heading", { name: "مرتجع بيع جديد" })).toBeVisible();
    await expect(page.getByLabel("كمية المرتجع — البند 1")).toBeVisible();
    return posted;
  }

  test("تالف → condition DAMAGED and no warehouseId; the hints; سليم (the default) → SOUND", async ({ page }) => {
    const posted = await openNewReturn(page);
    const sound = page.getByRole("radio", { name: /سليم/ });
    const damaged = page.getByRole("radio", { name: /تالف/ });
    await expect(sound).toBeChecked();
    await expect(page.getByText("البضاعة هتدخل مخزن التالف")).toHaveCount(0);

    await damaged.check();
    await expect(page.getByText("البضاعة هتدخل مخزن التالف")).toBeVisible();
    await page.getByLabel("كمية المرتجع — البند 1").fill("2");
    // A refund of a damaged return comes from the branch's cash box: its note shows once a refund is typed.
    await expect(page.getByText("المبلغ المردود بيطلع من خزنة الفرع")).toHaveCount(0);
    await page.getByRole("group", { name: "الإجماليات" }).getByLabel("المبلغ المردود للعميل").fill("50");
    await expect(page.getByText("المبلغ المردود بيطلع من خزنة الفرع")).toBeVisible();

    await mockGet(page, "/sales-returns/sr9", { id: "sr9" }); // the details page after the save (not checked here)
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect.poll(() => posted.length).toBe(1);
    const body = posted[0];
    expect(body.condition).toBe("DAMAGED");
    expect(body).not.toHaveProperty("warehouseId");
    expect(body.refundAmount).toBe(50);
    expect(body.lines).toEqual([{ salesInvoiceLineId: "sil1", quantity: 2 }]);
  });

  test("the default سليم sends condition SOUND (a PATCH back to سليم must say so)", async ({ page }) => {
    const posted = await openNewReturn(page);
    await page.getByLabel("كمية المرتجع — البند 1").fill("1");
    await mockGet(page, "/sales-returns/sr9", { id: "sr9" });
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect.poll(() => posted.length).toBe(1);
    expect(posted[0].condition).toBe("SOUND");
    expect(posted[0]).not.toHaveProperty("warehouseId");
  });

  test("the server's two damaged-warehouse refusals are Arabic", async ({ page }) => {
    await openNewReturn(page);
    await page.route(
      (url) => url.pathname === "/sales-returns",
      (route) =>
        route.fulfill({
          status: 400,
          headers: CORS,
          json: {
            statusCode: 400,
            message: "warehouseId must be the branch's damaged-goods warehouse",
            error: "Bad Request",
            code: "BAD_REQUEST",
            field: "warehouseId",
          },
        }),
    );
    await page.getByRole("radio", { name: /تالف/ }).check();
    await page.getByLabel("كمية المرتجع — البند 1").fill("1");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByText("المرتجع التالف بيدخل مخزن التالف بتاع الفرع بس", { exact: false })).toBeVisible();
  });
});

test.describe("the damaged-goods warehouse in the warehouse dropdowns", () => {
  test("a sales invoice and a purchase invoice don't offer it; a stock transfer does (from and to)", async ({ page }) => {
    await openMocked(page, "/sales-invoices/new", async () => {
      await mockGet(page, "/customer", [CUSTOMER]);
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/inventory", [NORMAL_WAREHOUSE, DAMAGED_WAREHOUSE]);
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/currency", [EGP]);
      await mockGet(page, "/supplier", [SUPPLIER]);
    });
    await expect(page.getByRole("heading", { name: "فاتورة بيع جديدة" })).toBeVisible();
    const salesWarehouse = page.getByRole("combobox", { name: "المخزن*" });
    // The only branch is chosen by itself, and its only usable warehouse too (the damaged one doesn't count).
    await expect(salesWarehouse).toHaveValue("w1");
    expect(await optionTexts(salesWarehouse)).not.toContain(DAMAGED_WAREHOUSE.name);

    await page.goto("/purchase-invoices/new");
    await expect(page.getByRole("heading", { name: "فاتورة شراء جديدة" })).toBeVisible();
    const purchaseWarehouse = page.getByRole("combobox", { name: "المخزن*" });
    await expect(purchaseWarehouse).toHaveValue("w1");
    expect(await optionTexts(purchaseWarehouse)).not.toContain(DAMAGED_WAREHOUSE.name);

    await page.goto("/stock-transfers/new");
    await expect(page.getByRole("heading", { name: "تحويل مخزني جديد" })).toBeVisible();
    const from = await optionTexts(page.getByLabel("من مخزن"));
    expect(from.some((text) => text.startsWith(DAMAGED_WAREHOUSE.name))).toBe(true);
    await page.getByLabel("من مخزن").selectOption("w1");
    const to = await optionTexts(page.getByLabel("إلى مخزن"));
    expect(to.some((text) => text.startsWith(DAMAGED_WAREHOUSE.name))).toBe(true);
  });

  test("the warehouses list: a «تالف» badge; a delete with stock → its Arabic text, a van's warehouse keeps its own", async ({
    page,
  }) => {
    await openMocked(page, "/inventories", async () => {
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/inventory", [NORMAL_WAREHOUSE, DAMAGED_WAREHOUSE]);
    });
    const damagedRow = page.getByRole("row").filter({ hasText: DAMAGED_WAREHOUSE.name });
    await expect(damagedRow.getByText("تالف", { exact: true })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: NORMAL_WAREHOUSE.name }).getByText("تالف", { exact: true })).toHaveCount(0);

    const refusal = (message) => ({ statusCode: 400, message, error: "Bad Request", code: "BAD_REQUEST", field: "id" });
    let answer = refusal("The warehouse still has stock: transfer it or count it to 0 first");
    await page.route(
      (url) => url.pathname.startsWith("/inventory/"),
      (route) => {
        if (route.request().method() !== "DELETE") return route.fallback();
        return route.fulfill({ status: 400, headers: CORS, json: answer });
      },
    );
    await page.getByRole("button", { name: `حذف ${DAMAGED_WAREHOUSE.name}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "حذف المخزن" }).click();
    await expect(page.getByText("المخزن لسه فيه بضاعة: حوّلها أو اعمل جرد بصفر الأول")).toBeVisible();

    answer = refusal("This warehouse belongs to vehicle VEH-123456 (ن ص ر 1234)");
    await page.getByRole("button", { name: `حذف ${NORMAL_WAREHOUSE.name}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "حذف المخزن" }).click();
    await expect(page.getByText("المخزن ده مخزن عربية: بيتمسح مع العربية بس")).toBeVisible();
  });
});

test.describe("product form: «مدة الضمان (شهور)»", () => {
  const CATEGORY = { id: "cat1", name: "تصنيف" };
  const UNIT = { id: "unit1", name: "قطعة" };

  async function openProducts(page, product) {
    await openMocked(page, "/products", async () => {
      await mockGet(page, "/products", product ? [product] : []);
      await mockGet(page, "/categories", [CATEGORY]);
      await mockGet(page, "/item-unit", [UNIT]);
      if (product) await mockGet(page, `/products/${product.id}`, { ...product, units: [] });
    });
  }

  test("add: 130 is refused on the form; 12 is sent as a number; the list shows «ضمان 12 شهر»", async ({ page }) => {
    await openProducts(page, null);
    // The list after the save, then the POST (registered last: it wins for POST, GET falls back to the list).
    await mockGet(page, "/products", [{ ...PRODUCT, warrantyMonths: 12 }]);
    const created = await mockWrite(page, "POST", "/products", 201, { ...PRODUCT, warrantyMonths: 12 });
    await page.getByRole("button", { name: "إضافة صنف" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة صنف" });
    await dialog.getByLabel("الاسم").fill("خلاط");
    await dialog.getByLabel("التصنيف").selectOption("cat1");
    await dialog.getByLabel("الوحدة الأساسية").selectOption("unit1");
    await dialog.getByLabel("سعر التجزئة").fill("15");
    await dialog.getByRole("textbox", { name: "سعر الجملة*" }).fill("13");
    await dialog.getByLabel("سعر جملة الجملة").fill("12");

    await dialog.getByLabel("مدة الضمان (شهور)").fill("130");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog.getByText("مدة الضمان لازم تكون من 0 لـ 120 شهر")).toBeVisible();
    expect(created).toHaveLength(0);

    await dialog.getByLabel("مدة الضمان (شهور)").fill("12");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect.poll(() => created.length).toBe(1);
    expect(created[0].warrantyMonths).toBe(12);
    expect(created[0]).not.toHaveProperty("image");
    await expect(page.getByRole("row").filter({ hasText: PRODUCT.name })).toContainText("ضمان 12 شهر");
  });

  test("edit: 24 shown, emptied → null (clears it), never the image", async ({ page }) => {
    await openProducts(page, { ...PRODUCT, warrantyMonths: 24 });
    const patched = await mockWrite(page, "PATCH", "/products/p1", 200, { ...PRODUCT, warrantyMonths: null });
    await page.getByRole("button", { name: `تعديل ${PRODUCT.name}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل الصنف" });
    await expect(dialog.getByLabel("مدة الضمان (شهور)")).toHaveValue("24");
    await dialog.getByLabel("مدة الضمان (شهور)").fill("");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect.poll(() => patched.length).toBe(1);
    expect(patched[0].warrantyMonths).toBeNull();
    expect(patched[0]).not.toHaveProperty("image");
  });
});
