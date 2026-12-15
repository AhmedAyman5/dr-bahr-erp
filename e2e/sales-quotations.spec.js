// Sales quotations (عروض أسعار البيع): list, new / edit form with فئة السعر, details + status actions, convert to a
// sales invoice. Docs: ../backend/doc/week3/sales-quotations.txt + week3flow.txt (W3-3 … W3-5, §6.1, §7.1).
// The mirror of purchase-quotations.spec.js (the important behaviours only: Week 3 end test).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down. beforeEach creates, with a
// unique tag: a customer, a branch with ONE warehouse, a category, item units (piece, carton), a STOCK product
// (retail 20, wholesale 18, bulk wholesale 16; carton = 12 pieces). A quotation never posts anything, so a tagged
// customer is fine here (the backend only refuses to delete a customer that has sales INVOICES: the DRAFT invoice of
// a conversion is deleted first). Every test quotation's notes contain "e2e-<tag>" (found again with ?search=).
// afterEach: the DRAFT invoice made by a conversion (deleting it puts the quotation back to ACCEPTED), the
// quotations, then the setup records. Demo data and EGP are never touched.
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  createByApi,
  deleteByTag,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";

const CODE_PATTERN = /SQ-\d{4}-\d{6}/;
const SEARCH_PLACEHOLDER = "بحث برقم العرض أو اسم العميل أو الملاحظات";

// Today / n days from today as "YYYY-MM-DD" and "DD/MM/YYYY" (the tests run in the Cairo time zone).
function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function typedDay(offset = 0) {
  return typedDate(day(offset));
}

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

// The fields of line n of the form.
function lineFields(page, n) {
  return {
    product: page.getByRole("combobox", { name: `الصنف — البند ${n}` }),
    unit: page.getByLabel(`الوحدة — البند ${n}`, { exact: true }),
    quantity: page.getByLabel(`الكمية — البند ${n}`),
    price: page.getByLabel(`سعر البيع — البند ${n}`),
    tax: page.getByLabel(`الضريبة % — البند ${n}`),
  };
}

// The red error text under a form field (not a Select's placeholder option with the same words).
function fieldError(page, text) {
  return page.locator("main p.text-red-600", { hasText: text });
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

  // A quotation through the API (notes always carry the tag). Default: 2 cartons × 216, no warehouse.
  async function createQuotation(request, overrides = {}) {
    return createByApi(request, token, "/sales-quotations", {
      quotationDate: day(0),
      customerId: customer.id,
      branchId: branch.id,
      discountPercent: 0,
      discountValue: 0,
      taxPercent: 0,
      lines: [{ productId: soap.id, itemUnitId: carton.id, quantity: 2, unitPrice: 216 }],
      ...overrides,
      notes: `${tagText()} ${overrides.notes ?? "عرض"}`,
    });
  }

  async function setStatus(request, id, ...statuses) {
    for (const status of statuses) await callApi(request, "PATCH", `/sales-quotations/${id}/status`, { status });
  }

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    token = session.access_token;

    customer = await createByApi(request, token, "/customer", { name: `عميل عروض بيع ${tag}` });
    branch = await createByApi(request, token, "/branch", { name: `فرع عروض بيع ${tag}` });
    warehouse = await createByApi(request, token, `/inventory/branch/${branch.id}`, {
      name: `مخزن عروض بيع ${tag}`,
      address: "عنوان المخزن",
    });
    piece = await createByApi(request, token, "/item-unit", { name: `قطعة ${tag}` });
    carton = await createByApi(request, token, "/item-unit", { name: `كرتونة ${tag}` });
    const category = await createByApi(request, token, "/categories", { name: `تصنيف عروض بيع ${tag}` });
    soap = await createByApi(request, token, "/products", {
      name: `صابون عروض ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: piece.id,
      retailPrice: 20,
      wholesalePrice: 18,
      bulkWholesalePrice: 16,
      taxPercent: 0, // Week 9: a known rate (the form fills each line's «الضريبة %» from it)
    });
    await createByApi(request, token, `/products/${soap.id}/units`, { itemUnitId: carton.id, factor: 12 });

    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    const response = await request.get(`${API_URL}/sales-quotations`, {
      headers: headers(),
      params: { search: tagText(), pageSize: 100 },
    });
    for (const quotation of (await response.json()).data?.items ?? []) {
      // Deleting the converted DRAFT invoice puts the quotation back to ACCEPTED: it can be deleted then.
      let freed = false;
      if (quotation.convertedToInvoiceId) {
        const invoiceDelete = await request.delete(`${API_URL}/sales-invoices/${quotation.convertedToInvoiceId}`, {
          headers: headers(),
        });
        freed = invoiceDelete.ok();
      }
      if (quotation.status !== "CONVERTED" || freed) {
        await request.delete(`${API_URL}/sales-quotations/${quotation.id}`, { headers: headers() });
      }
    }
    const unitsResponse = await request.get(`${API_URL}/products/${soap?.id}/units`, { headers: headers() });
    for (const unit of (await unitsResponse.json()).data ?? []) {
      if (unit.id) await request.delete(`${API_URL}/product-units/${unit.id}`, { headers: headers() });
    }
    await deleteByTag(request, token, "/products", tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    await deleteByTag(request, token, "/customer", tag);
    tag = undefined;
  });

  test("list: filters (customer, status, dates) + search, edit disabled when not DRAFT / SENT, مسح الفلاتر", async ({
    page,
    request,
  }) => {
    const draft = await createQuotation(request, { notes: "مسودة", warehouseId: warehouse.id });
    const sent = await createQuotation(request, { notes: "مرسل", quotationDate: day(-3) });
    await setStatus(request, sent.id, "SENT");
    const accepted = await createQuotation(request, { notes: "مقبول", quotationDate: day(-10) });
    await setStatus(request, accepted.id, "SENT", "ACCEPTED");

    await page.goto("/sales-quotations");
    await expect(page.getByRole("heading", { name: "عروض أسعار البيع" })).toBeVisible();
    await pickSearchOption(page, page.getByRole("combobox", { name: "العميل" }), customer.name, new RegExp(customer.name));
    await expect(bodyRows(page)).toHaveCount(3);

    const draftRow = bodyRows(page).filter({ hasText: draft.code });
    await expect(draftRow).toContainText("عدد البنود: 1");
    await expect(draftRow).toContainText(customer.name);
    await expect(draftRow).toContainText(warehouse.name);
    await expect(draftRow).toContainText("432.00");
    await expect(draftRow).toContainText("مسودة");
    await expect(bodyRows(page).filter({ hasText: sent.code })).toContainText("بدون مخزن");
    // An ACCEPTED quotation can't be edited: the row button is disabled with the reason.
    await expect(page.getByRole("button", { name: `تعديل ${accepted.code}` })).toBeDisabled();
    await expect(page.locator('span[title="لا يمكن تعديل عرض حالته «مقبول»"]')).toHaveCount(1);
    await expect(page.getByRole("link", { name: `تعديل ${sent.code}` })).toBeVisible();

    // Status.
    await page.getByLabel("الحالة").selectOption("SENT");
    await expect(bodyRows(page)).toHaveCount(1);
    await expect(bodyRows(page).first()).toContainText(sent.code);
    await page.getByLabel("الحالة").selectOption("");
    await expect(bodyRows(page)).toHaveCount(3);

    // Dates: a DATE-ONLY column → the plain "YYYY-MM-DD" in the request.
    const dated = page.waitForRequest(
      (req) =>
        req.url().includes("/sales-quotations?") &&
        req.url().includes(`dateFrom=${day(-3)}`) &&
        req.url().includes(`dateTo=${day(0)}`),
    );
    await page.getByLabel("من تاريخ").fill(typedDay(-3));
    await page.getByLabel("إلى تاريخ").fill(typedDay(0));
    await dated;
    await expect(bodyRows(page)).toHaveCount(2);
    await expect(bodyRows(page).filter({ hasText: accepted.code })).toHaveCount(0);

    // مسح الفلاتر: everything back (the customer filter too).
    await page.getByRole("button", { name: "مسح الفلاتر" }).first().click();
    await expect(page.getByRole("combobox", { name: "العميل" })).toHaveValue("كل العملاء");
    await expect(page.getByLabel("من تاريخ")).toHaveValue("");
    await expect(page.getByRole("button", { name: "مسح الفلاتر" })).toBeHidden();

    // Search: by the code, then by the tag in the notes.
    await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(draft.code);
    await expect(bodyRows(page)).toHaveCount(1);
    await expect(bodyRows(page).first()).toContainText(draft.code);
    await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(tagText());
    await expect(bodyRows(page)).toHaveCount(3);
  });

  test("new: فئة السعر fills the price (3 levels), a typed price survives a unit / level change; body without the level", async ({
    page,
  }) => {
    await page.goto("/sales-quotations/new");
    await expect(page.getByRole("heading", { name: "عرض سعر بيع جديد" })).toBeVisible();
    await expect(page.getByLabel("تاريخ العرض")).toHaveValue(typedDay(0));
    const level = page.getByLabel("فئة السعر");
    await expect(level.locator("option:checked")).toHaveText("جملة");

    await pickSearchOption(page, page.getByRole("combobox", { name: "العميل" }), customer.name, new RegExp(customer.name));
    await page.getByLabel("الفرع").selectOption(branch.id);
    await page.getByLabel("ملاحظات").fill(`${tagText()} فئات السعر`);

    // Line 1: a piece. Each level fills its price (an auto-filled price follows the level).
    const line1 = lineFields(page, 1);
    await pickSearchOption(page, line1.product, soap.name, new RegExp(soap.name));
    await expect(line1.price).toHaveValue("18");
    await level.selectOption({ label: "تجزئة" });
    await expect(line1.price).toHaveValue("20");
    await level.selectOption({ label: "جملة الجملة" });
    await expect(line1.price).toHaveValue("16");

    // A typed price is the user's: a new unit or another level never overwrites it.
    await line1.price.fill("17");
    await line1.unit.selectOption(carton.id);
    await expect(line1.price).toHaveValue("17");
    await level.selectOption({ label: "تجزئة" });
    await expect(line1.price).toHaveValue("17");
    await line1.quantity.fill("2");

    // Line 2: a carton at تجزئة = 20 × 12 (the carton has no own retail price); جملة → 18 × 12.
    await page.getByRole("button", { name: "إضافة بند" }).click();
    const line2 = lineFields(page, 2);
    await pickSearchOption(page, line2.product, soap.name, new RegExp(soap.name));
    await expect(line2.price).toHaveValue("20");
    await line2.unit.selectOption(carton.id);
    await expect(line2.price).toHaveValue("240");
    await level.selectOption({ label: "جملة" });
    await expect(line2.price).toHaveValue("216");
    await expect(line1.price).toHaveValue("17");
    await line2.quantity.fill("1");

    // Preview: 2 × 17 + 216 = 250.
    await expect(page.getByRole("group", { name: "الإجماليات" })).toContainText(/الصافي\s*250.00/);

    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/sales-quotations` && req.method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const body = (await sent).postDataJSON();
    for (const field of ["code", "status", "priceLevel", "subTotal", "netTotal"]) {
      expect(body, `body has no ${field}`).not.toHaveProperty(field);
    }
    expect(body).toMatchObject({ quotationDate: day(0), customerId: customer.id, branchId: branch.id });
    expect(body).not.toHaveProperty("taxPercent");
    expect(body.lines).toEqual([
      { productId: soap.id, itemUnitId: carton.id, quantity: 2, unitPrice: 17, taxPercent: 0 },
      { productId: soap.id, itemUnitId: carton.id, quantity: 1, unitPrice: 216, taxPercent: 0 },
    ]);
    for (const line of body.lines) expect(line).not.toHaveProperty("priceAuto");

    await expect(page).toHaveURL(/\/sales-quotations\/[^/]+$/);
    const code = await headingCode(page);
    await expect(page.getByRole("alert").filter({ hasText: `تم إنشاء عرض السعر ${code}` })).toBeVisible();
    await expect(page.getByRole("group", { name: "الإجماليات" })).toContainText(/الصافي\s*250.00/);
  });

  test("validation: customer, branch, ≥ 1 line, validUntil before the date → Arabic errors, nothing sent", async ({
    page,
  }) => {
    let posts = 0;
    page.on("request", (req) => {
      if (req.url().startsWith(`${API_URL}/sales-quotations`) && req.method() === "POST") posts += 1;
    });
    await page.goto("/sales-quotations/new");
    await expect(page.getByRole("heading", { name: "عرض سعر بيع جديد" })).toBeVisible();
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByRole("alert").first()).toContainText("راجع الحقول المحددة باللون الأحمر");
    await expect(fieldError(page, "اختر العميل")).toBeVisible();
    await expect(fieldError(page, "اختر الفرع")).toBeVisible();
    await expect(page.getByText("يجب إضافة بند واحد على الأقل")).toBeVisible();

    await page.getByLabel("صالح حتى").fill(typedDay(-1));
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(fieldError(page, "تاريخ الصلاحية لا يمكن أن يكون قبل تاريخ العرض")).toBeVisible();
    expect(posts).toBe(0);
  });

  test("edit a SENT quotation: full lines sent, the server's totals; an ACCEPTED one is not editable", async ({
    page,
    request,
  }) => {
    const quotation = await createQuotation(request, { notes: "تعديل" });
    await setStatus(request, quotation.id, "SENT");

    await page.goto(`/sales-quotations/${quotation.id}/edit`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`تعديل عرض سعر البيع ${quotation.code}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مُرسل");
    // Saved lines keep their price (no suggestion over them).
    await expect(lineFields(page, 1).price).toHaveValue("216");
    await lineFields(page, 1).quantity.fill("3");
    // Week 9: no header tax box; the rate is changed on the line.
    await expect(page.getByLabel("نسبة الضريبة %")).toHaveCount(0);
    await lineFields(page, 1).tax.fill("14");

    const patched = page.waitForRequest(
      (req) => req.url() === `${API_URL}/sales-quotations/${quotation.id}` && req.method() === "PATCH",
    );
    await page.getByRole("button", { name: "حفظ" }).click();
    const body = (await patched).postDataJSON();
    expect(body).toMatchObject({ discountPercent: 0, discountValue: 0 });
    expect(body).not.toHaveProperty("taxPercent");
    expect(body.lines).toEqual([{ productId: soap.id, itemUnitId: carton.id, quantity: 3, unitPrice: 216, taxPercent: 14 }]);

    // 648 + 14 % (90.72) = 738.72.
    await expect(page).toHaveURL(new RegExp(`/sales-quotations/${quotation.id}$`));
    await expect(page.getByRole("alert").filter({ hasText: "تم حفظ التعديلات" })).toBeVisible();
    await expect(page.getByRole("group", { name: "الإجماليات" })).toContainText(/الصافي\s*738.72/);

    // ACCEPTED → the edit URL says why and links to the details.
    await setStatus(request, quotation.id, "ACCEPTED");
    await page.goto(`/sales-quotations/${quotation.id}/edit`);
    await expect(page.getByText("لا يمكن تعديل هذا العرض لأن حالته «مقبول»")).toBeVisible();
    await page.getByRole("link", { name: "عرض التفاصيل" }).click();
    await expect(page).toHaveURL(new RegExp(`/sales-quotations/${quotation.id}$`));
    // Wait for the details themselves (a details-only button: the edit page shows the same code + badge): afterEach
    // deletes this quotation, and a page still loading would get a 404.
    await expect(page.getByRole("button", { name: "تحويل لفاتورة" })).toBeVisible();
  });

  test("state machine: إرسال → قبول (no edit after) ; another SENT → رفض (red) → only حذف", async ({ page, request }) => {
    const quotation = await createQuotation(request, { notes: "حالات" });
    await page.goto(`/sales-quotations/${quotation.id}`);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText("مسودة");
    // DRAFT: تعديل · إرسال · حذف.
    await expect(page.getByRole("link", { name: "تعديل", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "قبول" })).toHaveCount(0);

    await page.getByRole("button", { name: "إرسال" }).click();
    let dialog = page.getByRole("dialog", { name: "إرسال العرض" });
    await expect(dialog).toContainText("أُرسل للعميل");
    await expect(dialog).toContainText("لا يمكن إعادته إلى مسودة");
    await dialog.getByRole("button", { name: "إرسال العرض" }).click();
    await expect(heading).toContainText("مُرسل");
    await expect(page.getByRole("alert").filter({ hasText: "تم إرسال العرض" })).toBeVisible();
    await expect(page.getByRole("link", { name: "تعديل", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "قبول" }).click();
    dialog = page.getByRole("dialog", { name: "قبول العرض" });
    await expect(dialog).toContainText("بعد القبول لا يمكن تعديل العرض، ويمكن تحويله إلى فاتورة بيع.");
    await dialog.getByRole("button", { name: "قبول العرض" }).click();
    await expect(heading).toContainText("مقبول");
    await expect(page.getByRole("link", { name: "تعديل", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "تحويل لفاتورة" })).toBeVisible();
    await expect(page.getByRole("button", { name: "حذف", exact: true })).toBeVisible();

    // Reject.
    const other = await createQuotation(request, { notes: "رفض" });
    await setStatus(request, other.id, "SENT");
    await page.goto(`/sales-quotations/${other.id}`);
    await page.getByRole("button", { name: "رفض" }).click();
    dialog = page.getByRole("dialog", { name: "رفض العرض" });
    const confirm = dialog.getByRole("button", { name: "رفض العرض" });
    await expect(confirm).toHaveClass(/bg-red-600/);
    await confirm.click();
    await expect(heading).toContainText("مرفوض");
    for (const name of ["تعديل", "قبول", "رفض", "إرسال", "تحويل لفاتورة"]) {
      await expect(page.getByRole("main").getByRole("button", { name, exact: true })).toHaveCount(0);
    }
    await expect(page.getByRole("button", { name: "حذف", exact: true })).toBeVisible();
  });

  test("convert: ACCEPTED → تحويل لفاتورة → the new SI opens with the message; the quotation is CONVERTED with its link", async ({
    page,
    request,
  }) => {
    // Dated 2001 like every document that could stay (its DRAFT invoice is deleted by afterEach, which frees it).
    const quotation = await createQuotation(request, {
      notes: "تحويل",
      quotationDate: TEST_DOC_DATE,
      warehouseId: warehouse.id,
    });
    await setStatus(request, quotation.id, "SENT", "ACCEPTED");
    await page.goto(`/sales-quotations/${quotation.id}`);

    await page.getByRole("button", { name: "تحويل لفاتورة" }).click();
    const modal = page.getByRole("dialog", { name: "تحويل العرض إلى فاتورة بيع" });
    await expect(modal).toContainText("البضاعة لا تخرج من المخزن إلا عند ترحيل الفاتورة");
    await expect(modal.getByLabel("المخزن")).toHaveValue(warehouse.name);
    // No payment type by default.
    await modal.getByRole("button", { name: "تحويل لفاتورة" }).click();
    await expect(modal).toContainText("اختر طريقة الدفع");
    await modal.getByLabel(/نقدي/).check();
    await expect(modal.getByLabel("تاريخ الفاتورة")).toHaveValue(typedDay(0));
    await modal.getByLabel("تاريخ الفاتورة").fill(typedDate(TEST_DOC_DATE));
    const converted = page.waitForRequest((req) => req.url().endsWith("/convert-to-invoice"));
    await modal.getByRole("button", { name: "تحويل لفاتورة" }).click();
    expect((await converted).postDataJSON()).toEqual({ paymentType: "CASH", invoiceDate: TEST_DOC_DATE });

    // The new DRAFT sales invoice opens.
    await expect(page).toHaveURL(/\/sales-invoices\/[^/]+$/);
    const invoiceUrl = page.url();
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(/فاتورة بيع SI-\d{4}-\d{6}/);
    const invoiceCode = (await heading.locator("span[dir=ltr]").first().textContent()).trim();
    // (The warehouse has no stock of the product: the DRAFT also shows the amber "لا تكفي" alert.)
    await expect(
      page.getByRole("alert").filter({
        hasText: `تم إنشاء فاتورة البيع ${invoiceCode} من عرض السعر ${quotation.code} — راجعها ثم رحّلها`,
      }),
    ).toBeVisible();
    await expect(heading).toContainText("مسودة");
    await expect(page.locator("main").getByRole("link", { name: quotation.code })).toHaveAttribute(
      "href",
      `/sales-quotations/${quotation.id}`,
    );

    // The quotation: CONVERTED, "الفاتورة الناتجة" links to the invoice, no actions left.
    await page.goto(`/sales-quotations/${quotation.id}`);
    await expect(heading).toContainText("تم التحويل لفاتورة");
    const info = page.locator("main dl");
    await expect(info).toContainText(new RegExp(`الفاتورة الناتجة\\s*${invoiceCode}\\s*مسودة`));
    for (const name of ["حذف", "تحويل لفاتورة"]) {
      await expect(page.getByRole("main").getByRole("button", { name, exact: true })).toHaveCount(0);
    }
    await info.getByRole("link", { name: invoiceCode }).click();
    await expect(page).toHaveURL(invoiceUrl);
    // Wait for the invoice page itself (afterEach deletes this draft).
    await expect(heading).toContainText(invoiceCode);
  });

  test("delete a DRAFT from the details → the list with the message, the row is gone", async ({ page, request }) => {
    const quotation = await createQuotation(request, { notes: "حذف" });
    await page.goto(`/sales-quotations/${quotation.id}`);
    await page.getByRole("button", { name: "حذف", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "حذف عرض السعر" });
    await expect(dialog).toContainText(`هل أنت متأكد من حذف عرض السعر ${quotation.code}؟`);
    await dialog.getByRole("button", { name: "حذف العرض" }).click();

    await expect(page).toHaveURL(/\/sales-quotations$/);
    await expect(page.getByRole("alert").filter({ hasText: `تم حذف عرض السعر ${quotation.code}` })).toBeVisible();
    await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill(quotation.code);
    await expect(page.getByText("لا توجد عروض أسعار تطابق الفلاتر")).toBeVisible();
  });

  test.describe("not found", () => {
    test.use({ allowedConsoleErrors: [/status of 404/] });

    test("an unknown id (details and edit) → عرض السعر غير موجود أو محذوف + back link", async ({ page }) => {
      for (const path of ["/sales-quotations/no-such-id", "/sales-quotations/no-such-id/edit"]) {
        await page.goto(path);
        await expect(page.getByText("عرض السعر غير موجود أو محذوف")).toBeVisible();
        await expect(page.getByRole("link", { name: "العودة إلى عروض الأسعار" })).toBeVisible();
      }
    });
  });
});
