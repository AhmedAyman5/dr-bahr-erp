// Week 5 (Prompt 46): the company settings screen (/settings), the barcode scan box above the lines, the barcode 409
// of the product form. Week 9 (Prompt 91): the documents no longer take a header tax from the settings: a line's
// «الضريبة %» comes from its product (also when scanned), an old draft keeps its lines' rates. All mocked (no backend): a fake session
// (setFakeSession mocks GET /auth/me) and EVERY other API call mocked (mockOtherApi: 404 unless a test mocks it).
// The 413 text is a unit check in errors.spec.js.
import { Buffer } from "node:buffer";
import { test, expect, setFakeSession, FAKE_USER, API_URL } from "./helpers";
import { CORS, SALES_USER, mockGet, mockStatus, openMocked } from "./permission-fixtures";
import { BRANCH, CUSTOMER, EGP, PRODUCT, SUPPLIER, WAREHOUSE, salesInvoice } from "./fake-records";
import { openAllSidebarGroups } from "./session-helpers";

test.use({ allowedConsoleErrors: [/status of (400|404|409|500)/] });

const SETTINGS = {
  id: "company",
  companyName: "البحر للتجارة",
  companyNameEn: null,
  logo: null,
  phone: null,
  email: null,
  address: "القاهرة",
  taxNumber: "123-456-789",
  commercialRecord: null,
  defaultTaxPercent: "14",
  invoiceFooter: null,
  etaActivityCode: null,
  // Week 11 (0.2): the payroll settings, as GET /settings sends them.
  payrollDayDivisor: 30,
  workHoursPerDay: "8",
  overtimeMultiplier: "1.5",
  updatedAt: "2026-12-06T03:45:26.710Z",
  updatedBy: "u1",
};
// p1's units: piece (primary) + a carton of 12 WITHOUT its own retail price (→ the piece's 15 × 12 = 180).
const UNITS = [
  { id: null, productId: "p1", itemUnitId: "unit1", itemUnit: { id: "unit1", name: "قطعة" }, factor: "1", isPrimary: true, barcode: null, retailPrice: "15" },
  { id: "pu2", productId: "p1", itemUnitId: "unit2", itemUnit: { id: "unit2", name: "كرتونة" }, factor: "12", isPrimary: false, barcode: "222", retailPrice: null },
];
const SCAN_PRODUCT = {
  id: "p1",
  code: PRODUCT.code,
  name: PRODUCT.name,
  barcode: "111",
  itemType: "STOCK",
  retailPrice: "15",
  wholesalePrice: "12",
  bulkWholesalePrice: "10",
  taxPercent: "14",
  primaryItemUnit: { id: "unit1", name: "قطعة" },
};
const SCAN_PIECE = { product: SCAN_PRODUCT, unit: null, factor: "1" };
const SCAN_CARTON = {
  product: SCAN_PRODUCT,
  unit: { productUnitId: "pu2", itemUnitId: "unit2", name: "كرتونة", factor: "12", barcode: "222", retailPrice: null },
  factor: "12",
};
const NOT_FOUND = { statusCode: 404, message: "Barcode not found", error: "Not Found", code: "NOT_FOUND", field: null };

// Records the API requests of the page (method + path), GET /auth/me excluded.
function recordRequests(page) {
  const requests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin === API_URL && url.pathname !== "/auth/me") requests.push(`${request.method()} ${url.pathname}`);
  });
  return requests;
}

async function mockSalesFormLists(page, settingsStatus = 200) {
  await mockGet(page, "/customer", [CUSTOMER]);
  await mockGet(page, "/branch", [BRANCH]);
  await mockGet(page, "/inventory", [WAREHOUSE]);
  await mockGet(page, "/products", [PRODUCT]);
  await mockGet(page, "/currency", [EGP]);
  await mockGet(page, "/products/p1/units", UNITS);
  await mockGet(page, "/product-inventory/inventory/w1", []);
  if (settingsStatus === 200) await mockGet(page, "/settings", SETTINGS);
  else await mockStatus(page, "/settings", settingsStatus, { statusCode: 500, message: "x", error: "x", code: "INTERNAL_ERROR", field: null });
}

async function mockBarcodes(page) {
  await mockGet(page, "/products/barcode/111", SCAN_PIECE);
  await mockGet(page, "/products/barcode/222", SCAN_CARTON);
  await mockStatus(page, "/products/barcode/999", 404, NOT_FOUND);
}

async function scan(page, code) {
  const box = page.getByLabel("مسح باركود");
  await box.fill(code);
  await box.press("Enter");
}

test.describe("company settings", () => {
  // The PATCH bodies the page sent; the answer = the row with those changes.
  // extraMocks = the test's own mocks (registered after mockOtherApi's 404: the later route wins).
  async function openSettings(page, patchAnswer, extraMocks = async () => {}) {
    const bodies = [];
    await openMocked(page, "/settings", async () => {
      await extraMocks();
      await page.route(
        (url) => url.origin === API_URL && url.pathname === "/settings",
        async (route) => {
          if (route.request().method() !== "PATCH") return route.fulfill({ headers: CORS, json: { message: "ok", data: SETTINGS } });
          const body = route.request().postDataJSON();
          bodies.push(body);
          if (patchAnswer) return route.fulfill({ status: patchAnswer.status, headers: CORS, json: patchAnswer.json });
          return route.fulfill({ headers: CORS, json: { message: "ok", data: { ...SETTINGS, ...body } } });
        },
      );
    });
    await expect(page.getByLabel("اسم الشركة")).toHaveValue(SETTINGS.companyName);
    return bodies;
  }

  test("two changed fields → the PATCH has exactly those two; an emptied optional field → null", async ({ page }) => {
    const bodies = await openSettings(page);
    const save = page.getByRole("button", { name: "حفظ" });
    await expect(save).toBeDisabled(); // nothing changed yet
    await page.getByLabel("اسم الشركة").fill("  شركة البحر  ");
    await page.getByLabel("الهاتف").fill("01000000000");
    await save.click();
    await expect(page.getByText("تم حفظ إعدادات الشركة")).toBeVisible();
    expect(bodies).toEqual([{ companyName: "شركة البحر", phone: "01000000000" }]);
    await expect(save).toBeDisabled(); // the saved row is the new starting point

    await page.getByLabel("الرقم الضريبي").fill("");
    await save.click();
    await expect.poll(() => bodies.length).toBe(2);
    expect(bodies[1]).toEqual({ taxNumber: null });
  });

  test("a 600 KB logo → the error under الشعار, nothing sent; a mocked 400 logo → the same text", async ({ page }) => {
    const bodies = await openSettings(page, {
      status: 400,
      json: { statusCode: 400, message: "logo must be a PNG or JPEG data URL up to 500KB", error: "Bad Request", code: "BAD_REQUEST", field: "logo" },
    });
    const logoError = "الشعار لازم يكون صورة PNG أو JPEG حجمها أقل من 500 كيلوبايت";
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(600 * 1024) });
    await expect(page.getByText(logoError)).toBeVisible();
    await expect(page.getByText("لا يوجد شعار")).toBeVisible();
    await expect(page.getByRole("button", { name: "حفظ" })).toBeDisabled();
    expect(bodies).toEqual([]);

    // A small PNG is read as a data URL; the server refuses it (400 field logo) → the text under the field.
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
    await fileInput.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("img", { name: "شعار الشركة" })).toBeVisible();
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByText(logoError)).toBeVisible();
    expect(bodies).toHaveLength(1);
    expect(Object.keys(bodies[0])).toEqual(["logo"]);
    expect(bodies[0].logo).toMatch(/^data:image\/png;base64,/);
  });

  // Week 6 (Mazen's Week 5 answer 5): "آخر تعديل: … بواسطة <username>" from the newest audit line, only with audit.view.
  test("with audit.view: بواسطة <the audit line's username>; after a save بواسطة the session user", async ({ page }) => {
    const auditQueries = [];
    const bodies = await openSettings(page, null, () =>
      page.route(
        (url) => url.origin === API_URL && url.pathname === "/audit-logs",
        (route) => {
          auditQueries.push(Object.fromEntries(new URL(route.request().url()).searchParams));
          const line = { id: "a1", action: "UPDATE", entityType: "CompanySetting", userId: "u-mona", username: "mona" };
          const meta = { page: 1, pageSize: 1, total: 3, totalPages: 3 };
          return route.fulfill({ headers: CORS, json: { message: "ok", data: { items: [line], meta } } });
        },
      ),
    );
    const lastChange = page.getByText(/^آخر تعديل:/);
    await expect(lastChange).toContainText("بواسطة mona");
    // The first load (twice in dev: React StrictMode) asks for the newest settings line only.
    expect(auditQueries.length).toBeGreaterThanOrEqual(1);
    for (const query of auditQueries) expect(query).toEqual({ entityType: "CompanySetting", page: "1", pageSize: "1" });
    const loaded = auditQueries.length;

    await page.getByLabel("الهاتف").fill("01000000000");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByText("تم حفظ إعدادات الشركة")).toBeVisible();
    expect(bodies).toHaveLength(1);
    await expect(lastChange).toContainText(`بواسطة ${FAKE_USER.username}`);
    expect(auditQueries).toHaveLength(loaded); // no new request after the save
  });

  test("the audit call fails (404) → the page still opens, no بواسطة", async ({ page }) => {
    await openSettings(page); // mockOtherApi answers GET /audit-logs with 404
    await expect(page.getByText(/^آخر تعديل:/)).toBeVisible();
    await expect(page.getByText(/بواسطة/)).toHaveCount(0);
  });

  test("without audit.view: no audit call, no بواسطة", async ({ page }) => {
    const requests = recordRequests(page);
    const settingsManager = { ...SALES_USER, permissions: ["settings.manage"] };
    await openMocked(page, "/settings", async () => {
      await mockGet(page, "/settings", SETTINGS);
    }, settingsManager);
    await expect(page.getByLabel("اسم الشركة")).toHaveValue(SETTINGS.companyName);
    await expect(page.getByText(/^آخر تعديل:/)).toBeVisible();
    await expect(page.getByText(/بواسطة/)).toHaveCount(0);
    expect(requests.filter((request) => request.includes("/audit-logs"))).toEqual([]);
  });

  test("the menu item: shown for the system administrator, hidden for a بياع", async ({ page }) => {
    await openAllSidebarGroups(page);
    await openMocked(page, "/", async () => {}, SALES_USER);
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "الرئيسية" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "إعدادات الشركة" })).toHaveCount(0);

    await setFakeSession(page, FAKE_USER);
    await page.goto("/");
    await expect(page.getByRole("navigation").getByRole("link", { name: "إعدادات الشركة" })).toBeVisible();
  });
});

test.describe("the line rate (Week 9: no header tax box)", () => {
  test("a NEW sales invoice: no header tax box, no unsaved changes; a scan fills the line's rate from the product", async ({ page }) => {
    await openMocked(page, "/sales-invoices/new", async () => {
      await mockSalesFormLists(page);
      await mockBarcodes(page);
    });
    await expect(page.getByLabel("الكمية — البند 1")).toBeVisible();
    await expect(page.getByLabel("نسبة الضريبة %")).toHaveCount(0);
    await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("");

    await scan(page, "111");
    await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("14");
    await page.getByLabel("الضريبة % — البند 1").fill("0");
    await expect(page.getByText("معفي", { exact: true })).toBeVisible();
  });

  test("leaving an untouched NEW form asks nothing", async ({ page }) => {
    await openMocked(page, "/sales-invoices/new", () => mockSalesFormLists(page));
    await expect(page.getByLabel("الكمية — البند 1")).toBeVisible();
    await page.getByRole("link", { name: "فواتير البيع" }).first().click();
    await expect(page).toHaveURL(/\/sales-invoices$/);
    await expect(page.getByRole("button", { name: "تجاهل التغييرات" })).toHaveCount(0);
  });

  test("editing an old draft keeps its lines' stored rates (not the product's)", async ({ page }) => {
    const line = {
      id: "l1",
      productId: "p1",
      product: { id: "p1", code: PRODUCT.code, name: PRODUCT.name, itemType: "STOCK" },
      itemUnitId: "unit1",
      itemUnit: { id: "unit1", name: "قطعة" },
      unitFactor: "1",
      quantity: "2",
      baseQuantity: "2",
      unitPrice: "50",
      discountPercent: "0",
      discountValue: "0",
      lineTotal: "100",
      taxPercent: "5",
      notes: null,
    };
    await openMocked(page, "/sales-invoices/si1/edit", async () => {
      await mockSalesFormLists(page);
      await mockGet(page, "/products", [{ ...PRODUCT, taxPercent: "14" }]);
      await mockGet(page, "/sales-invoices/si1", { ...salesInvoice("DRAFT"), taxPercent: "5", lines: [line] });
    });
    await expect(page.getByRole("heading", { name: /تعديل فاتورة البيع/ })).toBeVisible();
    await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("5");
    await expect(page.getByLabel("نسبة الضريبة %")).toHaveCount(0);
  });

  test("the settings can't be read (500) → the form opens all the same (documents don't read them)", async ({ page }) => {
    await openMocked(page, "/sales-invoices/new", () => mockSalesFormLists(page, 500));
    await expect(page.getByLabel("الكمية — البند 1")).toBeVisible();
  });
});

test.describe("barcode scan box", () => {
  test("sales invoice: carton = retail × 12, piece = the retail price, the same scan twice = quantity 2", async ({ page }) => {
    const requests = recordRequests(page);
    await openMocked(page, "/sales-invoices/new", async () => {
      await mockSalesFormLists(page);
      await mockBarcodes(page);
    });
    const box = page.getByLabel("مسح باركود");
    await page.getByLabel("فئة السعر").selectOption("retail");

    // A carton (unit retailPrice null) fills the empty first row: 15 × 12.
    await scan(page, "222");
    await expect(page.getByText("اتضاف: صنف الاختبار — كرتونة")).toBeVisible();
    await expect(page.getByLabel("الوحدة — البند 1")).toHaveValue("unit2");
    await expect(page.getByLabel("الكمية — البند 1")).toHaveValue("1");
    await expect(page.getByLabel("سعر البيع — البند 1")).toHaveValue("180");
    await expect(box).toHaveValue("");
    await expect(box).toBeFocused();

    // The product's own barcode (unit null) → the primary unit, a new row, the retail price.
    await scan(page, "111");
    await expect(page.getByLabel("الوحدة — البند 2")).toHaveValue("unit1");
    await expect(page.getByLabel("سعر البيع — البند 2")).toHaveValue("15");
    await scan(page, "111");
    await expect(page.getByText("زادت الكمية: صنف الاختبار — قطعة")).toBeVisible();
    await expect(page.getByLabel("الكمية — البند 2")).toHaveValue("2");
    await expect(page.getByLabel("الكمية — البند 3")).toHaveCount(0);

    // Unknown → the red text, the code stays selected, the cursor stays in the box.
    await scan(page, "999");
    await expect(page.getByText("الباركود ده مش متسجل")).toBeVisible();
    await expect(box).toHaveValue("999");
    await expect(box).toBeFocused();
    const selected = await box.evaluate((input) => input.value.slice(input.selectionStart, input.selectionEnd));
    expect(selected).toBe("999");

    // Enter in the box never saves the form (no POST, no "راجع الحقول").
    expect(requests.filter((request) => request.startsWith("POST"))).toEqual([]);
    await expect(page.getByText("راجع الحقول المحددة باللون الأحمر")).toHaveCount(0);
  });

  test("purchase invoice: the line gets the product + unit, the price stays empty", async ({ page }) => {
    await openMocked(page, "/purchase-invoices/new", async () => {
      await mockGet(page, "/supplier", [SUPPLIER]);
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/inventory", [WAREHOUSE]);
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/currency", [EGP]);
      await mockGet(page, "/products/p1/units", UNITS);
      await mockGet(page, "/settings", SETTINGS);
      await mockBarcodes(page);
    });
    await scan(page, "111");
    await expect(page.getByText("اتضاف: صنف الاختبار — قطعة")).toBeVisible();
    await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("14");
    await expect(page.getByRole("combobox", { name: "الصنف — البند 1" })).toHaveValue(PRODUCT.name);
    await expect(page.getByLabel("الوحدة — البند 1", { exact: true })).toHaveValue("unit1");
    await expect(page.getByLabel("الكمية — البند 1")).toHaveValue("1");
    await expect(page.getByLabel("سعر شراء الوحدة — البند 1")).toHaveValue("");
  });
});

test("product form: a barcode used by another product's unit (409) → under الباركود with the place", async ({ page }) => {
  await openMocked(page, "/products", async () => {
    await mockGet(page, "/categories", [{ id: "cat1", name: "تصنيف" }]);
    await mockGet(page, "/item-unit", [{ id: "unit1", name: "قطعة" }]);
    // Only the POST answers 409; the GET (registered after it: the newest route wins) stays the list.
    await mockStatus(page, "/products", 409, {
      statusCode: 409,
      message: "barcode is already used by PRD-915885 فرشة (كرتونة)",
      error: "Conflict",
      code: "ALREADY_EXISTS",
      field: "barcode",
    });
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/products",
      (route) =>
        route.request().method() === "GET"
          ? route.fulfill({ headers: CORS, json: { message: "ok", data: [PRODUCT] } })
          : route.fallback(),
    );
  });
  await page.getByRole("button", { name: "إضافة صنف" }).first().click();
  const dialog = page.getByRole("dialog", { name: "إضافة صنف" });
  await dialog.getByLabel("الاسم").fill("صنف جديد");
  await dialog.getByLabel("الباركود").fill("6221000000024");
  await dialog.getByLabel("التصنيف").selectOption("cat1");
  await dialog.getByLabel("الوحدة الأساسية").selectOption("unit1");
  await dialog.getByLabel("سعر التجزئة").fill("15");
  await dialog.getByLabel("سعر الجملة").fill("13");
  await dialog.getByLabel("سعر جملة الجملة").fill("12");
  await dialog.getByRole("button", { name: "حفظ" }).click();
  await expect(dialog.getByText("الباركود ده مستخدم قبل كده في: PRD-915885 فرشة (كرتونة)")).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});
