// أوامر الصيانة (maintenance orders, MO, Week 8): the stock and money they move (TEMPORARY testing rule: only the risky
// part). Docs: ../backend/doc/week8/maintenance-orders.txt + week8flow.txt (W8-8 … W8-15, §6.2).
//
// Mocked (no backend): the buttons by status AND key (admin / بياع / محاسب / أمين مخزن), the receive form's exact
// body + «الفاتورة دي مفيهاش الصنف ده», the parts saved with PUT (the whole list, the damaged-goods warehouse never
// offered), «جاهز» needs the result, out of warranty = no parts editor + «ربط فاتورة الأجرة», the part costs only
// with cost.view.
// Real API ("with backend", skipped when it is down): beforeEach creates, with a unique tag, a branch + warehouse + a
// STOCK product with 12 months of warranty and 5 pieces @ 400, and a POSTED sales invoice (2001, notes "e2e-<tag>")
// of 2 pieces to the PERMANENT test customer. The test receives the device on the form (2001), adds 1 part, starts,
// readies («اتغيّر»), delivers (2001) → a MAINTENANCE movement −1 + the entry 5104 Dr / 1104 Cr 400.00; «إلغاء الأمر» →
// the piece back (MAINTENANCE_CANCEL) + the reversal. afterEach: the tagged orders (found by ?search= on the complaint)
// cancelled / deleted, the invoice cancelled, then the tagged setup records.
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
import { BRANCH, CUSTOMER, PRODUCT, WAREHOUSE } from "./fake-records";
import {
  ACCOUNTANT_USER,
  CORS,
  SALES_USER,
  STOREKEEPER_USER,
  mockGet,
  openMocked,
} from "./permission-fixtures";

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

async function pickOption(page, combobox, text) {
  await combobox.fill(text);
  await page.getByRole("listbox").getByRole("option", { name: new RegExp(text) }).first().click();
}

test.describe("mocked", () => {
  test.use({ allowedConsoleErrors: [/status of (400|404)/] });

  const DAMAGED = { id: "wd", name: "تالف - فرع القاهرة", branchId: BRANCH.id, isDamaged: true };
  const NORMAL = { ...WAREHOUSE, isDamaged: false };
  const DEVICE = { ...PRODUCT, warrantyMonths: 12 };
  const PIECE_UNITS = [{ id: null, itemUnitId: "unit1", itemUnit: { id: "unit1", name: "قطعة" }, factor: "1", isPrimary: true }];
  const INVOICE = {
    id: "si1",
    code: "SI-2026-000006",
    invoiceDate: "2026-12-07T00:00:00.000Z",
    status: "POSTED",
    netTotal: "1482",
  };
  const CHARGE = { id: "si7", code: "SI-2026-000007", invoiceDate: "2026-12-07T00:00:00.000Z", status: "POSTED", netTotal: "171" };

  function part({ withCost }) {
    return {
      id: "mp1",
      productId: DEVICE.id,
      itemUnitId: "unit1",
      quantity: "1",
      baseQuantity: "1",
      warehouseId: NORMAL.id,
      product: { id: DEVICE.id, code: DEVICE.code, name: DEVICE.name },
      itemUnit: { id: "unit1", code: "unit-1", name: "قطعة" },
      warehouse: { id: NORMAL.id, name: NORMAL.name },
      ...(withCost ? { unitCost: "400", totalCost: "400" } : {}),
    };
  }

  function order(status, { underWarranty = true, parts = [], withCost = true } = {}) {
    const delivered = status === "DELIVERED";
    return {
      id: "mo1",
      code: "MO-2026-000001",
      status,
      result: ["READY", "DELIVERED"].includes(status) ? "REPLACED" : null,
      branchId: BRANCH.id,
      customerId: CUSTOMER.id,
      productId: DEVICE.id,
      serialNumber: null,
      salesInvoiceId: underWarranty ? INVOICE.id : null,
      underWarranty,
      warrantyUntil: underWarranty ? "2027-12-07T00:00:00.000Z" : null,
      receivedDate: "2026-12-07T00:00:00.000Z",
      expectedDate: null,
      deliveredDate: delivered ? "2026-12-07T00:00:00.000Z" : null,
      complaint: "مبتشحنش",
      diagnosis: status === "RECEIVED" ? null : "البطارية بايظة",
      technicianId: null,
      chargeInvoiceId: null,
      notes: null,
      branch: BRANCH,
      customer: { id: CUSTOMER.id, code: CUSTOMER.code, name: CUSTOMER.name },
      product: { id: DEVICE.id, code: DEVICE.code, name: DEVICE.name },
      technician: null,
      salesInvoice: underWarranty ? INVOICE : null,
      chargeInvoice: null,
      journalEntry: delivered && parts.length > 0 ? { id: "je1", code: "JE-2026-000034" } : null,
      parts: parts.map(() => part({ withCost: withCost && delivered })),
      createdDate: "2026-12-07T08:00:00.000Z",
      createdByUser: { id: "u1", username: "admin" },
      daysOpen: 0,
    };
  }

  // The details page + what it loads (the parts editor: products, warehouses, the part units, the stock).
  async function openDetails(page, data, user) {
    await openMocked(
      page,
      "/maintenance-orders/mo1",
      async () => {
        await mockGet(page, "/maintenance-orders/mo1", data);
        await mockGet(page, "/products", [DEVICE]);
        await mockGet(page, "/inventory", [NORMAL, DAMAGED]);
        await mockGet(page, `/products/${DEVICE.id}/units`, PIECE_UNITS);
        await mockGet(page, `/product-inventory/inventory/${NORMAL.id}`, [{ productId: DEVICE.id, quantity: "3", costPrice: "400" }]);
        await mockGet(page, "/sales-invoices", { items: [CHARGE], meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 } });
      },
      user,
    );
    await expect(page.getByRole("heading", { level: 1 })).toContainText("MO-2026-000001");
  }

  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const link = (page, name) => page.getByRole("link", { name, exact: true });

  test("the admin: RECEIVED → بدء الصيانة · تعديل · حذف · إلغاء الأمر", async ({ page }) => {
    await openDetails(page, order("RECEIVED"));
    await expect(button(page, "بدء الصيانة")).toBeVisible();
    await expect(link(page, "تعديل")).toBeVisible();
    await expect(button(page, "حذف")).toBeVisible();
    await expect(button(page, "إلغاء الأمر")).toBeVisible();
    await expect(button(page, "تسليم")).toHaveCount(0);
  });

  test("بياع (create + deliver, no cancel): READY → تسليم · رجّعه للصيانة · تعديل", async ({ page }) => {
    await openDetails(page, order("READY"), SALES_USER);
    await expect(button(page, "تسليم")).toBeVisible();
    await expect(button(page, "رجّعه للصيانة")).toBeVisible();
    await expect(link(page, "تعديل")).toBeVisible();
    await expect(button(page, "إلغاء الأمر")).toHaveCount(0);
  });

  test("محاسب (deliver + cancel, no create): READY → تسليم · إلغاء الأمر, the parts read only", async ({ page }) => {
    await openDetails(page, order("READY", { parts: [1] }), ACCOUNTANT_USER);
    await expect(button(page, "تسليم")).toBeVisible();
    await expect(button(page, "إلغاء الأمر")).toBeVisible();
    await expect(button(page, "رجّعه للصيانة")).toHaveCount(0);
    await expect(link(page, "تعديل")).toHaveCount(0);
    await expect(button(page, "حفظ قطع الغيار")).toHaveCount(0);
  });

  test("أمين مخزن (view only): IN_REPAIR → no action", async ({ page }) => {
    await openDetails(page, order("IN_REPAIR"), STOREKEEPER_USER);
    await expect(button(page, "جاهز")).toHaveCount(0);
    await expect(link(page, "تعديل")).toHaveCount(0);
    await expect(button(page, "إلغاء الأمر")).toHaveCount(0);
  });

  test("the admin: DELIVERED with a part → «عرض القيد», the costs, «إلغاء الأمر» says the stock + entry come back", async ({
    page,
  }) => {
    await openDetails(page, order("DELIVERED", { parts: [1] }));
    await expect(link(page, "تعديل")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "عرض القيد" })).toHaveAttribute(
      "href",
      "/journal-entries?sourceType=MO&sourceCode=MO-2026-000001",
    );
    await expect(page.getByRole("columnheader", { name: "تكلفة القطعة" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "التكلفة", exact: true })).toBeVisible();
    const cancel = await mockWrite(page, "POST", "/maintenance-orders/mo1/cancel", 201, order("CANCELLED", { parts: [1] }));
    await button(page, "إلغاء الأمر").click();
    const dialog = page.getByRole("dialog", { name: "إلغاء الأمر" });
    await expect(dialog).toContainText("قطع الغيار هترجع المخزن بنفس التكلفة اللي خرجت بيها، والقيد هيتعكس.");
    await dialog.getByRole("button", { name: "إلغاء الأمر" }).click();
    await expect(page.getByText("تم إلغاء الأمر MO-2026-000001: قطع الغيار رجعت المخزن والقيد اتعكس")).toBeVisible();
    expect(cancel).toEqual([{}]);
  });

  test("in warranty: the parts saved with PUT (the whole list), «جاهز» needs the result", async ({ page }) => {
    await openDetails(page, order("IN_REPAIR"));
    // The order's branch warehouses without the damaged-goods one: the only one is chosen by itself.
    await pickOption(page, page.getByRole("combobox", { name: "الصنف — البند 1" }), DEVICE.name);
    await page.getByLabel("الكمية — البند 1").fill("1");
    const warehouse = page.getByLabel("المخزن — القطعة 1");
    await expect(warehouse).toHaveValue(NORMAL.id);
    expect((await warehouse.locator("option").allTextContents()).map((text) => text.trim())).not.toContain(DAMAGED.name);
    await expect(page.getByText("المتاح في المخزن: 3 قطعة")).toBeVisible();

    const saved = await mockWrite(page, "PUT", "/maintenance-orders/mo1/parts", 200, order("IN_REPAIR", { parts: [1] }));
    await button(page, "حفظ قطع الغيار").click();
    await expect(page.getByText("تم حفظ قطع الغيار للأمر MO-2026-000001")).toBeVisible();
    expect(saved).toEqual([{ lines: [{ productId: DEVICE.id, itemUnitId: "unit1", quantity: 1, warehouseId: NORMAL.id }] }]);

    // جاهز: no result → its message, nothing sent; then «اتغيّر».
    const status = await mockWrite(page, "POST", "/maintenance-orders/mo1/status", 201, order("READY", { parts: [1] }));
    await button(page, "جاهز").click();
    const dialog = page.getByRole("dialog", { name: "الجهاز جاهز" });
    await dialog.getByRole("button", { name: "جاهز" }).click();
    await expect(dialog.getByText("اختار النتيجة الأول")).toBeVisible();
    expect(status).toHaveLength(0);
    await dialog.getByLabel(/^النتيجة/).selectOption("REPLACED");
    await dialog.getByRole("button", { name: "جاهز" }).click();
    await expect(page.getByText("الأمر MO-2026-000001 بقى «جاهز» للتسليم")).toBeVisible();
    expect(status).toEqual([{ status: "READY", result: "REPLACED", diagnosis: "البطارية بايظة" }]);
  });

  test("out of warranty: no parts editor, «فاتورة أجرة جديدة» + «ربط فاتورة الأجرة»", async ({ page }) => {
    await openDetails(page, order("IN_REPAIR", { underWarranty: false }));
    await expect(page.getByText("برا الضمان").first()).toBeVisible();
    await expect(page.getByText("الجهاز برا الضمان: القطع تتباع في فاتورة الأجرة")).toBeVisible();
    await expect(button(page, "حفظ قطع الغيار")).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "الصنف — البند 1" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "فاتورة أجرة جديدة" })).toHaveAttribute("href", "/sales-invoices/new");

    const linked = await mockWrite(page, "PATCH", "/maintenance-orders/mo1", 200, {
      ...order("IN_REPAIR", { underWarranty: false }),
      chargeInvoiceId: CHARGE.id,
      chargeInvoice: CHARGE,
    });
    await pickOption(page, page.getByRole("combobox", { name: "فاتورة الأجرة" }), CHARGE.code);
    await button(page, "ربط فاتورة الأجرة").click();
    await expect(page.getByText(`تم ربط فاتورة الأجرة ${CHARGE.code} بالأمر`)).toBeVisible();
    expect(linked).toEqual([{ chargeInvoiceId: CHARGE.id }]);
  });

  test("بياع (no cost.view): a delivered order's parts without any cost column", async ({ page }) => {
    // The server leaves the cost keys out for him (absent, not null).
    await openDetails(page, order("DELIVERED", { parts: [1], withCost: false }), SALES_USER);
    await expect(page.locator("main table:visible tbody tr")).toHaveCount(1);
    await expect(page.getByRole("columnheader", { name: "تكلفة القطعة" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "التكلفة", exact: true })).toHaveCount(0);
  });

  test("the receive form: the device must be on the invoice, then the exact body", async ({ page }) => {
    const OTHER = { ...PRODUCT, id: "p9", code: "PRD-000009", name: "معجون نعناع", warrantyMonths: null };
    await openMocked(page, "/maintenance-orders/new", async () => {
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/customer", [CUSTOMER]);
      await mockGet(page, "/products", [DEVICE, OTHER]);
      await mockGet(page, `/employees/branch/${BRANCH.id}`, []);
      await mockGet(page, "/sales-invoices", { items: [INVOICE], meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 } });
      await mockGet(page, `/sales-invoices/${INVOICE.id}`, { ...INVOICE, lines: [{ id: "l1", productId: DEVICE.id }] });
    });
    await expect(page.getByRole("heading", { level: 1, name: "استلام جهاز" })).toBeVisible();
    await pickOption(page, page.getByRole("combobox", { name: /^العميل/ }), CUSTOMER.name);
    await pickOption(page, page.getByRole("combobox", { name: /^الصنف/ }), OTHER.name);
    await pickOption(page, page.getByRole("combobox", { name: /^فاتورة البيع/ }), INVOICE.code);
    await expect(page.getByText("الفاتورة دي مفيهاش الصنف ده")).toBeVisible();

    const created = await mockWrite(page, "POST", "/maintenance-orders", 201, order("RECEIVED"));
    await page.getByLabel(/^الشكوى/).fill("مبتشحنش");
    await page.getByRole("button", { name: "حفظ" }).click();
    expect(created).toHaveLength(0);

    await pickOption(page, page.getByRole("combobox", { name: /^الصنف/ }), DEVICE.name);
    await expect(page.getByText("الفاتورة دي مفيهاش الصنف ده")).toHaveCount(0);
    await expect(page.getByText("الضمان بيتحسب من تاريخ الفاتورة ومدة ضمان الصنف (12 شهر).")).toBeVisible();
    await mockGet(page, "/maintenance-orders/mo1", order("RECEIVED"));
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page).toHaveURL(/\/maintenance-orders\/mo1$/);
    await expect(page.getByText("تم استلام الجهاز في الأمر MO-2026-000001 — في الضمان لحد")).toBeVisible();
    // Never code / status / underWarranty / warrantyUntil; no empty optional field.
    expect(created).toEqual([
      {
        branchId: BRANCH.id,
        customerId: CUSTOMER.id,
        productId: DEVICE.id,
        receivedDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        salesInvoiceId: INVOICE.id,
        complaint: "مبتشحنش",
      },
    ]);
  });
});

test.describe("with backend", () => {
  test.use({ timezoneId: "Africa/Cairo" });

  let token;
  let tag;
  let customer;
  let warehouse;
  let device;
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

  async function deviceStock() {
    const rows = await callApi("GET", `/product-inventory/inventory/${warehouse.id}`);
    return Number(rows.find((row) => row.productId === device.id)?.quantity ?? 0);
  }

  async function movements() {
    const card = await callApi("GET", `/stock-movements/item-card?productId=${device.id}&warehouseId=${warehouse.id}`);
    return card.movements;
  }

  test.beforeEach(async ({ page, request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    request = apiRequest;
    tag = randomTag();
    const session = await apiLogin(apiRequest);
    token = session.access_token;

    customer = await getE2eCustomer(apiRequest, token);
    const branch = await createByApi(apiRequest, token, "/branch", { name: `فرع صيانة ${tag}` });
    warehouse = await createByApi(apiRequest, token, `/inventory/branch/${branch.id}`, { name: `مخزن صيانة ${tag}`, address: "عنوان" });
    const piece = await createByApi(apiRequest, token, "/item-unit", { name: `قطعة ${tag}` });
    const category = await createByApi(apiRequest, token, "/categories", { name: `تصنيف صيانة ${tag}` });
    device = await createByApi(apiRequest, token, "/products", {
      name: `فرشة كهربائية ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      retailPrice: 650,
      wholesalePrice: 650,
      bulkWholesalePrice: 650,
      warrantyMonths: 12,
    });
    await createByApi(apiRequest, token, `/product-inventory/inventory/${warehouse.id}`, {
      productId: device.id,
      quantity: 5,
      costPrice: 400,
    });
    // The sale (2001): 2 pieces → 3 left.
    const draft = await createByApi(apiRequest, token, "/sales-invoices", {
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CREDIT",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: 0,
      taxPercent: 14,
      lines: [{ productId: device.id, itemUnitId: piece.id, quantity: 2, unitPrice: 650 }],
      notes: `${tagText()} فاتورة الضمان`,
    });
    await callApi("POST", `/sales-invoices/${draft.id}/post`);
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    if (!token || !tag) return;
    const orders = await callApi("GET", `/maintenance-orders?customerId=${customer.id}&search=${encodeURIComponent(tagText())}&pageSize=100`);
    for (const item of orders.items ?? []) {
      if (item.status === "RECEIVED") await request.delete(`${API_URL}/maintenance-orders/${item.id}`, { headers: headers() });
      else if (item.status !== "CANCELLED") await request.post(`${API_URL}/maintenance-orders/${item.id}/cancel`, { headers: headers() });
    }
    const invoices = await callApi("GET", `/sales-invoices?search=${encodeURIComponent(tagText())}&pageSize=100`);
    for (const invoice of invoices.items ?? []) {
      if (invoice.status === "POSTED") await request.post(`${API_URL}/sales-invoices/${invoice.id}/cancel`, { headers: headers() });
      if (invoice.status === "DRAFT") await request.delete(`${API_URL}/sales-invoices/${invoice.id}`, { headers: headers() });
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  test("in warranty: 1 part → deliver = MAINTENANCE −1 + 5104 Dr / 1104 Cr 400.00; cancel → back + the reversal", async ({
    page,
  }) => {
    // استلام جهاز on the form (2001, after the invoice: in warranty until 2002-01-15).
    await page.goto("/maintenance-orders/new");
    await expect(page.getByRole("heading", { level: 1, name: "استلام جهاز" })).toBeVisible();
    await page.getByLabel(/^الفرع/).selectOption({ label: `فرع صيانة ${tag}` });
    await pickOption(page, page.getByRole("combobox", { name: /^العميل/ }), customer.name);
    await pickOption(page, page.getByRole("combobox", { name: /^الصنف/ }), device.name);
    const invoices = await callApi("GET", `/sales-invoices?search=${encodeURIComponent(tagText())}&pageSize=10`);
    await pickOption(page, page.getByRole("combobox", { name: /^فاتورة البيع/ }), invoices.items[0].code);
    await page.getByLabel(/^تاريخ الاستلام/).fill(typedDate(addDays(TEST_DOC_DATE, 5)));
    await page.getByLabel(/^الشكوى/).fill(`مبتشحنش ${tagText()}`);
    await page.getByLabel(/^ملاحظات$/).fill(`${tagText()} ضمان`);
    await page.getByRole("button", { name: "حفظ" }).click();

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(/MO-2001-\d{6}/);
    await expect(heading).toContainText("تم الاستلام");
    await expect(page.getByText("في الضمان").first()).toBeVisible();
    await expect(page.getByText("الضمان لحد 15 يناير 2002", { exact: true })).toBeVisible();
    const code = (await heading.locator("span[dir=ltr]").first().textContent()).trim();

    // بدء الصيانة, then 1 part from the test warehouse (nothing leaves yet).
    await page.getByRole("button", { name: "بدء الصيانة", exact: true }).click();
    const start = page.getByRole("dialog", { name: "بدء الصيانة" });
    await start.getByLabel("التشخيص").fill("البطارية بايظة");
    await start.getByRole("button", { name: "بدء الصيانة" }).click();
    await expect(heading).toContainText("تحت الصيانة");
    await pickOption(page, page.getByRole("combobox", { name: "الصنف — البند 1" }), device.name);
    await page.getByLabel("الكمية — البند 1").fill("1");
    await expect(page.getByLabel("المخزن — القطعة 1")).toHaveValue(warehouse.id);
    await page.getByRole("button", { name: "حفظ قطع الغيار" }).click();
    await expect(page.getByText(`تم حفظ قطع الغيار للأمر ${code}`)).toBeVisible();
    expect(await deviceStock()).toBe(3);

    // جاهز «اتغيّر», then تسليم (2001).
    await page.getByRole("button", { name: "جاهز", exact: true }).click();
    const ready = page.getByRole("dialog", { name: "الجهاز جاهز" });
    await ready.getByLabel(/^النتيجة/).selectOption("REPLACED");
    await ready.getByRole("button", { name: "جاهز" }).click();
    await expect(heading).toContainText("جاهز");
    await page.getByRole("button", { name: "تسليم", exact: true }).click();
    const deliver = page.getByRole("dialog", { name: "تسليم الجهاز" });
    await deliver.getByLabel(/^تاريخ التسليم/).fill(typedDate(addDays(TEST_DOC_DATE, 10)));
    await deliver.getByRole("button", { name: "تسليم" }).click();
    await expect(heading).toContainText("تم التسليم");
    await expect(page.getByText(/تم تسليم الجهاز: قطع الغيار خرجت من المخزن واتعمل القيد JE-/)).toBeVisible();

    // The stock: 3 → 2 (a MAINTENANCE movement of the MO); the entry 5104 Dr / 1104 Cr at the average cost 400.
    expect(await deviceStock()).toBe(2);
    const out = (await movements()).find((movement) => movement.type === "MAINTENANCE");
    expect(out).toMatchObject({ sourceType: "MO", sourceCode: code });
    expect(Number(out.quantity)).toBe(-1);
    const { items } = await callApi("GET", `/journal-entries?sourceType=MO&sourceCode=${code}&pageSize=10`);
    expect(items).toHaveLength(1);
    const entry = await callApi("GET", `/journal-entries/${items[0].id}`);
    const lines = entry.lines
      .map((line) => ({ accountId: line.accountId, debit: toCents(line.debit), credit: toCents(line.credit) }))
      .sort((a, b) => a.accountId.localeCompare(b.accountId));
    expect(lines).toEqual([
      { accountId: "acc-1104", debit: 0, credit: 40000 },
      { accountId: "acc-5104", debit: 40000, credit: 0 },
    ]);
    // The costs on screen (the admin has cost.view): 400.00.
    await expect(page.locator("main table:visible tbody tr").first()).toContainText("400.00");

    // إلغاء الأمر: the piece back at the same cost, the entry reversed.
    await page.getByRole("button", { name: "إلغاء الأمر", exact: true }).click();
    const cancel = page.getByRole("dialog", { name: "إلغاء الأمر" });
    await cancel.getByLabel("سبب الإلغاء").fill(`${tagText()} اختبار`);
    await cancel.getByRole("button", { name: "إلغاء الأمر" }).click();
    await expect(heading).toContainText("ملغي");
    await expect(page.getByRole("link", { name: "عرض القيود" })).toBeVisible();
    expect(await deviceStock()).toBe(3);
    expect((await movements()).some((movement) => movement.type === "MAINTENANCE_CANCEL")).toBe(true);
    const after = await callApi("GET", `/journal-entries?sourceType=MO&sourceCode=${code}&pageSize=10`);
    expect(after.items).toHaveLength(2);
  });
});
