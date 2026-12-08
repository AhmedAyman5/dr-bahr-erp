// Customers page (العملاء) — same approach as branches.spec.js.
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down.
// Every test creates its own customers with a unique random tag in the name, and afterEach
// deletes every customer with that tag through the API (also when the test failed): an opening balance goes back to
// 0 first (since Week 4 a customer with a balance ≠ 0 can't be deleted).
//
// "mocked API" tests fake the /customer endpoint with page.route (no backend needed).
import {
  test,
  expect,
  setSession,
  setFakeSession,
  isApiUp,
  apiLogin,
  createByApi,
  deletePartiesByTag,
  getE2eCustomer,
  expectBalanceCell,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
} from "./helpers";
import { openAllSidebarGroups } from "./session-helpers";

// Column order in the table.
// The phone is the gray line under the name (StackedCell): no phone → no second line.
const COL = { code: 0, name: 1, creditLimit: 2, openingBalance: 3 };

// The table row that contains this text.
function rowWith(page, text) {
  return page.getByRole("row").filter({ hasText: text });
}

// Collects every POST / PATCH / DELETE sent to /customer.
function recordWrites(page) {
  const sent = [];
  page.on("request", (req) => {
    if (req.url().startsWith(`${API_URL}/customer`) && req.method() !== "GET" && req.method() !== "OPTIONS") {
      sent.push({ method: req.method(), body: req.postDataJSON() });
    }
  });
  return sent;
}

test.describe("with backend", () => {
  let token;
  let tag; // unique per test, part of every customer name this test creates

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);

    tag = randomTag();
    const session = await apiLogin(request);
    token = session.access_token;
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    await deletePartiesByTag(request, token, "/customer", tag);
    tag = undefined;
  });

  test("opens from the Sidebar link with no console errors", async ({ page }) => {
    await openAllSidebarGroups(page);
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "العملاء" }).click();

    await expect(page).toHaveURL(/\/customers$/);
    await expect(page.getByRole("heading", { name: "العملاء" })).toBeVisible();
    await expect(page.getByText("بيانات العملاء والحدود الائتمانية")).toBeVisible();
    await expect(page.getByText("جارٍ تحميل العملاء...")).toBeHidden();
  });

  test("add a customer → numbers in the body, no code → row with code and 2-decimal money", async ({ page }) => {
    const name = `عميل اختبار ${tag}`;
    await page.goto("/customers");

    await page.getByRole("button", { name: "إضافة عميل" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة عميل" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("الاسم")).toBeFocused();
    // No code in add mode; money starts at 0.
    await expect(dialog.getByLabel("الكود")).toHaveCount(0);
    await expect(dialog.getByLabel("الحد الائتماني")).toHaveValue("0");
    await expect(dialog.getByLabel("الرصيد الافتتاحي")).toHaveValue("0");
    // Phone / numbers / money are typed left-to-right.
    await expect(dialog.getByLabel("الهاتف")).toHaveAttribute("dir", "ltr");
    await expect(dialog.getByLabel("الحد الائتماني")).toHaveAttribute("dir", "ltr");

    await dialog.getByLabel("الاسم").fill(`  ${name}  `);
    await dialog.getByLabel("الهاتف").fill("01001234567");
    await dialog.getByLabel("الرقم الضريبي").fill("300123456700003");
    await dialog.getByLabel("السجل التجاري").fill("1010123456");
    await dialog.getByLabel("العنوان").fill("القاهرة، مدينة نصر");
    await dialog.getByLabel("الحد الائتماني").fill("1500");
    await dialog.getByLabel("الرصيد الافتتاحي").fill("1234567.5");

    const requestPromise = page.waitForRequest(
      (req) => req.url() === `${API_URL}/customer` && req.method() === "POST",
    );
    // Enter in a field submits the form.
    await dialog.getByLabel("الرصيد الافتتاحي").press("Enter");
    const body = (await requestPromise).postDataJSON();

    expect(body).toEqual({
      name,
      phone: "01001234567",
      taxNumber: "300123456700003",
      commercialRecord: "1010123456",
      address: "القاهرة، مدينة نصر",
      creditLimit: 1500,
      openingBalance: 1234567.5,
    });
    expect(body).not.toHaveProperty("code");

    await expect(dialog).toBeHidden();
    const success = page.getByRole("alert").filter({ hasText: "تمت إضافة العميل بنجاح" });
    await expect(success).toBeVisible();

    const row = rowWith(page, name);
    await expect(row).toHaveCount(1);
    const cells = row.getByRole("cell");
    await expect(cells.nth(COL.code)).toHaveText(/^CUS-\d+$/);
    await expect(cells.nth(COL.name).locator("[dir=ltr]")).toHaveText("01001234567");
    await expect(cells.nth(COL.creditLimit)).toHaveText("1,500.00");
    await expectBalanceCell(cells.nth(COL.openingBalance), "1,234,567.50", "مدين", "على العميل لنا");

    await expect(success).toBeHidden({ timeout: 7000 });
  });

  test("empty money fields are sent as 0 and shown as 0.00", async ({ page }) => {
    const name = `عميل صفر ${tag}`;
    await page.goto("/customers");
    await page.getByRole("button", { name: "إضافة عميل" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة عميل" });

    await dialog.getByLabel("الاسم").fill(name);
    await dialog.getByLabel("الحد الائتماني").fill("");
    await dialog.getByLabel("الرصيد الافتتاحي").fill("");

    const requestPromise = page.waitForRequest(
      (req) => req.url() === `${API_URL}/customer` && req.method() === "POST",
    );
    await dialog.getByRole("button", { name: "حفظ" }).click();
    const body = (await requestPromise).postDataJSON();
    // Empty optional text fields are left out on create; empty money is 0 (never null).
    expect(body).toEqual({ name, creditLimit: 0, openingBalance: 0 });

    const cells = rowWith(page, name).getByRole("cell");
    await expect(cells.nth(COL.creditLimit)).toHaveText("0.00");
    // 0 → the amount only, no مدين / دائن badge.
    await expectBalanceCell(cells.nth(COL.openingBalance), "0.00");
    await expect(cells.nth(COL.name).locator("[dir=ltr]")).toHaveCount(0);
  });

  test("opening balance −250.50 → 250.50 دائن (للعميل علينا); +100 → مدين (على العميل لنا)", async ({ page }) => {
    const cases = [
      { typed: "-250.50", sent: -250.5, amount: "250.50", label: "دائن", meaning: "للعميل علينا" },
      { typed: "100", sent: 100, amount: "100.00", label: "مدين", meaning: "على العميل لنا" },
    ];
    await page.goto("/customers");

    for (const [index, item] of cases.entries()) {
      const name = `عميل رصيد ${index} ${tag}`;
      await page.getByRole("button", { name: "إضافة عميل" }).first().click();
      const dialog = page.getByRole("dialog", { name: "إضافة عميل" });
      await dialog.getByLabel("الاسم").fill(name);
      await dialog.getByLabel("الرصيد الافتتاحي").fill(item.typed);
      await expect(dialog.getByText(`سيتم تسجيله: ${item.amount} ${item.label} — ${item.meaning}`)).toBeVisible();

      const requestPromise = page.waitForRequest(
        (req) => req.url() === `${API_URL}/customer` && req.method() === "POST",
      );
      await dialog.getByRole("button", { name: "حفظ" }).click();
      expect((await requestPromise).postDataJSON().openingBalance).toBe(item.sent);

      await expect(dialog).toBeHidden();
      const cell = rowWith(page, name).getByRole("cell").nth(COL.openingBalance);
      await expectBalanceCell(cell, item.amount, item.label, item.meaning);
    }
  });

  test("form: the opening balance preview updates while typing and hides for 0, empty and invalid", async ({
    page,
  }) => {
    await page.goto("/customers");
    await page.getByRole("button", { name: "إضافة عميل" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة عميل" });
    const balance = dialog.getByLabel("الرصيد الافتتاحي");
    const preview = dialog.getByText("سيتم تسجيله:");

    // The hint is always there; the preview starts hidden (the field starts at 0).
    await expect(dialog.getByText("اكتب الرقم موجب لو العميل عليه فلوس، وسالب لو له فلوس عندنا")).toBeVisible();
    await expect(balance).toHaveValue("0");
    await expect(preview).toHaveCount(0);

    // Typed character by character: the preview follows every keystroke.
    await balance.fill("");
    await balance.pressSequentially("-250.5");
    await expect(preview).toHaveText("سيتم تسجيله: 250.50 دائن — للعميل علينا");
    await balance.fill("1500");
    await expect(preview).toHaveText("سيتم تسجيله: 1,500.00 مدين — على العميل لنا");

    for (const value of ["0", "", "abc", "10.555"]) {
      await balance.fill(value);
      await expect(preview).toHaveCount(0);
    }
  });

  test("validation: name, 3 decimals and a negative credit limit show Arabic errors and send no request", async ({
    page,
  }) => {
    const sent = recordWrites(page);
    await page.goto("/customers");
    await page.getByRole("button", { name: "إضافة عميل" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة عميل" });
    const save = dialog.getByRole("button", { name: "حفظ" });

    // Only spaces counts as empty.
    await dialog.getByLabel("الاسم").fill("   ");
    await save.click();
    await expect(dialog.getByText("الاسم مطلوب")).toBeVisible();
    await dialog.getByLabel("الاسم").fill(`عميل خطأ ${tag}`);

    // More than 2 decimals.
    await dialog.getByLabel("الحد الائتماني").fill("10.123");
    await dialog.getByLabel("الرصيد الافتتاحي").fill("5.555");
    await save.click();
    await expect(dialog.getByText("الحد الأقصى رقمان بعد العلامة العشرية")).toHaveCount(2);

    // Credit limit below 0 (the opening balance may be negative, the credit limit may not).
    await dialog.getByLabel("الحد الائتماني").fill("-1");
    await dialog.getByLabel("الرصيد الافتتاحي").fill("-1");
    await save.click();
    await expect(dialog.getByText("القيمة يجب ألا تقل عن 0")).toHaveCount(1);

    // Not a number.
    await dialog.getByLabel("الحد الائتماني").fill("abc");
    await save.click();
    await expect(dialog.getByText("أدخل رقماً صالحاً")).toBeVisible();

    await expect(dialog).toBeVisible();
    expect(sent).toEqual([]);
  });

  test("search finds a customer by name, code, phone and tax number", async ({ page, request }) => {
    const customer = await createByApi(request, token, "/customer", {
      name: `عميل بحث ${tag}`,
      phone: `010${tag}`,
      taxNumber: `TAX-${tag}`,
    });
    await page.goto("/customers");
    await expect(rowWith(page, customer.name)).toHaveCount(1);

    const search = page.getByPlaceholder("ابحث بالاسم أو الكود أو الهاتف أو الرقم الضريبي");
    for (const text of [`  ${customer.name}  `, customer.code.toLowerCase(), `010${tag}`, `tax-${tag}`]) {
      await search.fill(text);
      await expect(rowWith(page, customer.name)).toHaveCount(1);
      await expect(page.getByText("عدد العملاء: 1")).toBeVisible();
    }

    await search.fill(`لا يوجد ${tag} xyz`);
    await expect(page.getByText("لا توجد نتائج مطابقة للبحث")).toBeVisible();
    await expect(page.getByText("عدد العملاء: 0")).toBeVisible();
  });

  test("edit: fields are prefilled; emptying phone, tax number, record and address sends null and clears them", async ({
    page,
    request,
  }) => {
    const customer = await createByApi(request, token, "/customer", {
      name: `عميل قديم ${tag}`,
      phone: "0501234567",
      taxNumber: "300123456700003",
      commercialRecord: "1010123456",
      address: "القاهرة",
      creditLimit: 10000,
      openingBalance: 1500.5,
    });
    const newName = `عميل معدل ${tag}`;
    await page.goto("/customers");

    await page.getByRole("button", { name: `تعديل ${customer.name}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل العميل" });
    await expect(dialog).toBeVisible();

    const code = dialog.getByLabel("الكود");
    await expect(code).toHaveValue(customer.code);
    await expect(code).toHaveAttribute("readonly", "");
    await expect(dialog.getByLabel("الاسم")).toHaveValue(customer.name);
    await expect(dialog.getByLabel("الهاتف")).toHaveValue("0501234567");
    await expect(dialog.getByLabel("الحد الائتماني")).toHaveValue("10000");
    await expect(dialog.getByLabel("الرصيد الافتتاحي")).toHaveValue("1500.5");

    await dialog.getByLabel("الاسم").fill(newName);
    for (const label of ["الهاتف", "الرقم الضريبي", "السجل التجاري", "العنوان"]) {
      await dialog.getByLabel(label).fill("");
    }
    await dialog.getByLabel("الحد الائتماني").fill("20000.75");

    const requestPromise = page.waitForRequest(
      (req) => req.url() === `${API_URL}/customer/${customer.id}` && req.method() === "PATCH",
    );
    await dialog.getByRole("button", { name: "حفظ" }).click();
    const body = (await requestPromise).postDataJSON();
    expect(body).toEqual({
      name: newName,
      phone: null,
      taxNumber: null,
      commercialRecord: null,
      address: null,
      creditLimit: 20000.75,
      openingBalance: 1500.5,
      // Week 5: the empty ETA fields are sent as null on edit too.
      customerType: null,
      nationalId: null,
      governorate: null,
      city: null,
      street: null,
      buildingNumber: null,
    });

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "تم تعديل العميل بنجاح" })).toBeVisible();
    const cells = rowWith(page, newName).getByRole("cell");
    await expect(cells.nth(COL.code)).toHaveText(customer.code);
    await expect(cells.nth(COL.name).locator("[dir=ltr]")).toHaveCount(0);
    await expect(cells.nth(COL.creditLimit)).toHaveText("20,000.75");
    await expectBalanceCell(cells.nth(COL.openingBalance), "1,500.50", "مدين", "على العميل لنا");
    await expect(rowWith(page, customer.name)).toHaveCount(0);

    // The API agrees: the four fields are really cleared (null, not "").
    const response = await request.get(`${API_URL}/customer/${customer.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect((await response.json()).data).toMatchObject({
      phone: null,
      taxNumber: null,
      commercialRecord: null,
      address: null,
    });
  });

  test('delete: "إلغاء" keeps the customer, "حذف العميل" removes it', async ({ page, request }) => {
    const customer = await createByApi(request, token, "/customer", { name: `عميل حذف ${tag}` });
    await page.goto("/customers");
    await expect(rowWith(page, customer.name)).toHaveCount(1);

    // Cancel
    await page.getByRole("button", { name: `حذف ${customer.name}` }).click();
    const dialog = page.getByRole("dialog", { name: "حذف العميل" });
    await expect(dialog).toContainText(`هل أنت متأكد من حذف العميل "${customer.name}"؟`);
    await dialog.getByRole("button", { name: "إلغاء" }).click();
    await expect(dialog).toBeHidden();
    await expect(rowWith(page, customer.name)).toHaveCount(1);

    // Confirm
    await page.getByRole("button", { name: `حذف ${customer.name}` }).click();
    await dialog.getByRole("button", { name: "حذف العميل" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "تم حذف العميل بنجاح" })).toBeVisible();
    await expect(rowWith(page, customer.name)).toHaveCount(0);

    const response = await request.get(`${API_URL}/customer/${customer.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(404);
  });

  test("unsaved changes: closing a changed form asks first", async ({ page }) => {
    await page.goto("/customers");
    await page.getByRole("button", { name: "إضافة عميل" }).first().click();
    const form = page.getByRole("dialog", { name: "إضافة عميل" });
    const discard = page.getByRole("dialog", { name: "تجاهل التغييرات" });

    // Changing only a money field also counts as a change.
    await form.getByLabel("الحد الائتماني").fill("500");

    await page.keyboard.press("Escape");
    await expect(discard).toBeVisible();
    await discard.getByRole("button", { name: "إلغاء" }).click();
    await expect(discard).toBeHidden();
    await expect(form.getByLabel("الحد الائتماني")).toHaveValue("500");

    await form.getByRole("button", { name: "إغلاق" }).click();
    await expect(discard).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(discard).toBeHidden();
    await expect(form).toBeVisible();

    await form.getByRole("button", { name: "إلغاء" }).click();
    await discard.getByRole("button", { name: "تجاهل التغييرات" }).click();
    await expect(discard).toBeHidden();
    await expect(form).toBeHidden();
  });

  test("unsaved changes: an untouched form closes without asking", async ({ page, request }) => {
    const customer = await createByApi(request, token, "/customer", {
      name: `عميل بدون تغيير ${tag}`,
      creditLimit: 1000.5,
      openingBalance: -20,
    });
    await page.goto("/customers");
    const discard = page.getByRole("dialog", { name: "تجاهل التغييرات" });

    await page.getByRole("button", { name: "إضافة عميل" }).first().click();
    const addForm = page.getByRole("dialog", { name: "إضافة عميل" });
    await addForm.getByRole("button", { name: "إلغاء" }).click();
    await expect(addForm).toBeHidden();

    await page.getByRole("button", { name: `تعديل ${customer.name}` }).click();
    const editForm = page.getByRole("dialog", { name: "تعديل العميل" });
    await expect(editForm).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editForm).toBeHidden();

    await expect(discard).toHaveCount(0);
  });
  test.describe("Week 4: the locked opening balance", () => {
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test("the permanent e2e customer (posted documents): another opening balance → the text under the field, nothing saved", async ({
      page,
      request,
    }) => {
      const customer = await getE2eCustomer(request, token);
      const headers = { Authorization: `Bearer ${token}` };
      const statement = await (await request.get(`${API_URL}/customer/${customer.id}/statement`, { headers })).json();
      test.skip(statement.data.lines.length === 0, "the permanent customer has no posted document yet");
      const before = (await (await request.get(`${API_URL}/customer/${customer.id}`, { headers })).json()).data;

      try {
        await page.goto("/customers");
        await page.getByRole("button", { name: `تعديل ${customer.name}` }).click();
        const dialog = page.getByRole("dialog", { name: "تعديل العميل" });
        await dialog.getByLabel("الرصيد الافتتاحي").fill(String(Number(before.openingBalance) + 1));
        await dialog.getByRole("button", { name: "حفظ" }).click();
        await expect(
          dialog.getByText("لا يمكن تعديل الرصيد الافتتاحي بعد ترحيل مستندات أو سندات لهذا العميل"),
        ).toBeVisible();
        await expect(dialog).toBeVisible();
      } finally {
        // Nothing saved (if the server ever accepted it, put the value back so the leftover check stays clean).
        const after = (await (await request.get(`${API_URL}/customer/${customer.id}`, { headers })).json()).data;
        if (after.openingBalance !== before.openingBalance) {
          await request.patch(`${API_URL}/customer/${customer.id}`, { headers, data: { openingBalance: Number(before.openingBalance) } });
        }
        expect(after.openingBalance).toBe(before.openingBalance);
      }
    });
  });
});

test.describe("mocked API", () => {
  // Answers GET /customer with the given status + body.
  function mockCustomers(page, status, body) {
    return page.route(
      (url) => url.pathname === "/customer",
      (route) =>
        route.fulfill({ status, json: body, headers: { "Access-Control-Allow-Origin": "*" } }),
    );
  }

  test.describe("API error", () => {
    // The browser logs the failed request itself; that is expected here.
    test.use({ allowedConsoleErrors: [/status of 500/] });

    test("shows ErrorState, retry loads the list, money strings get 2 decimals", async ({ page }) => {
      await setFakeSession(page);
      await mockCustomers(page, 500, {
        statusCode: 500,
        message: "Internal server error",
        error: "Internal Server Error",
        code: "INTERNAL_ERROR",
        field: null,
      });
      await page.goto("/customers");

      await expect(page.getByText("حدث خطأ غير متوقع، حاول مرة أخرى لاحقاً")).toBeVisible();

      await page.unroute((url) => url.pathname === "/customer");
      await mockCustomers(page, 200, {
        message: "Customers returned successfully",
        data: [
          {
            id: "c1",
            code: "CUS-000001",
            name: "عميل وهمي",
            taxNumber: null,
            commercialRecord: null,
            phone: null,
            address: null,
            creditLimit: "1500",
            openingBalance: "-250.5",
            createdAt: "2026-11-21T10:00:00.000Z",
            updatedAt: "2026-11-21T10:00:00.000Z",
            deletedAt: null,
          },
        ],
      });
      await page.getByRole("button", { name: "إعادة المحاولة" }).click();

      const cells = rowWith(page, "عميل وهمي").getByRole("cell");
      await expect(cells.nth(COL.code)).toHaveText("CUS-000001");
      await expect(cells.nth(COL.name).locator("[dir=ltr]")).toHaveCount(0);
      await expect(cells.nth(COL.creditLimit)).toHaveText("1,500.00");
      await expectBalanceCell(cells.nth(COL.openingBalance), "250.50", "دائن", "للعميل علينا");
      await expect(page.getByText("عدد العملاء: 1")).toBeVisible();
    });
  });

  test.describe("delete error", () => {
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test("a customer with sales invoices → لا يمكن حذف العميل لأن عليه فواتير بيع; the row stays", async ({ page }) => {
      await setFakeSession(page);
      await mockCustomers(page, 200, {
        message: "Customers returned successfully",
        data: [
          {
            id: "c1",
            code: "CUS-000001",
            name: "صيدلية الشفاء",
            taxNumber: null,
            commercialRecord: null,
            phone: null,
            address: null,
            creditLimit: "0",
            openingBalance: "0",
            createdAt: "2026-11-21T10:00:00.000Z",
            updatedAt: "2026-11-21T10:00:00.000Z",
            deletedAt: null,
          },
        ],
      });
      await page.route(
        (url) => url.pathname === "/customer/c1",
        (route) =>
          route.fulfill({
            status: 400,
            headers: { "Access-Control-Allow-Origin": "*" },
            json: {
              statusCode: 400,
              message: "Customer is used by 2 sales invoice(s) and cannot be deleted",
              error: "Bad Request",
              code: "BAD_REQUEST",
              field: null,
            },
          }),
      );
      await page.goto("/customers");
      await page.getByRole("button", { name: "حذف صيدلية الشفاء" }).click();
      await page.getByRole("dialog", { name: "حذف العميل" }).getByRole("button", { name: "حذف العميل" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "لا يمكن حذف العميل لأن عليه فواتير بيع" })).toBeVisible();
      await expect(rowWith(page, "صيدلية الشفاء")).toHaveCount(1);
    });
  });

  test("empty list shows EmptyState with the add button", async ({ page }) => {
    await setFakeSession(page);
    await mockCustomers(page, 200, { message: "Customers returned successfully", data: [] });
    await page.goto("/customers");

    const empty = page.getByText("لا يوجد عملاء بعد").locator("..");
    await expect(empty).toBeVisible();
    await empty.getByRole("button", { name: "إضافة عميل" }).click();
    await expect(page.getByRole("dialog", { name: "إضافة عميل" })).toBeVisible();
  });
  test.describe("Week 4: الرصيد + delete refused", () => {
    test.use({ allowedConsoleErrors: [/status of 400/] });
    const headers = { "Access-Control-Allow-Origin": "*" };

    function customerRecord(overrides) {
      return {
        id: "c1",
        code: "CUS-000001",
        name: "صيدلية الشفاء",
        taxNumber: null,
        commercialRecord: null,
        phone: null,
        address: null,
        creditLimit: "1000",
        openingBalance: "0",
        balance: "150.5",
        createdAt: "2026-11-21T10:00:00.000Z",
        updatedAt: "2026-11-21T10:00:00.000Z",
        deletedAt: null,
        ...overrides,
      };
    }

    test("the الرصيد column (BalanceCell); each delete refusal has its Arabic text, the row stays", async ({ page }) => {
      await setFakeSession(page);
      await mockCustomers(page, 200, {
        message: "ok",
        data: [customerRecord(), customerRecord({ id: "c2", code: "CUS-000002", name: "صيدلية النور", balance: "-80" })],
      });
      const answers = [
        { message: "Customer is used by 1 voucher(s) and cannot be deleted", field: null },
        { message: "Customer balance is 150.50: settle it before deleting", field: "id" },
      ];
      let calls = 0;
      await page.route(
        (url) => url.pathname === "/customer/c1",
        (route) => {
          const { message, field } = answers[calls++];
          return route.fulfill({
            status: 400,
            headers,
            json: { statusCode: 400, message, error: "Bad Request", code: "BAD_REQUEST", field },
          });
        },
      );
      await page.goto("/customers");
      await expect(page.getByRole("columnheader", { name: "الرصيد", exact: true })).toBeVisible();
      // The last data column (the phone is under the name: 5 columns, الرصيد = index 4).
      await expectBalanceCell(rowWith(page, "صيدلية الشفاء").getByRole("cell").nth(4), "150.50", "مدين", "على العميل لنا");
      await expectBalanceCell(rowWith(page, "صيدلية النور").getByRole("cell").nth(4), "80.00", "دائن", "للعميل علينا");

      const texts = [
        "لا يمكن حذف العميل لأن عليه سندات قبض / صرف",
        "لا يمكن حذف العميل لأن رصيده 150.50 مدين وليس صفرًا، سوِّ الرصيد أولًا",
      ];
      for (const text of texts) {
        await page.getByRole("button", { name: "حذف صيدلية الشفاء" }).click();
        await page.getByRole("dialog", { name: "حذف العميل" }).getByRole("button", { name: "حذف العميل" }).click();
        await expect(page.getByRole("alert").filter({ hasText: text })).toBeVisible();
        await expect(rowWith(page, "صيدلية الشفاء")).toHaveCount(1);
      }
    });
  });
});
