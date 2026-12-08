// Week 5 (Prompt 47): the import from Excel screen (/import), the optional ETA fields of the customer / product forms
// and the branch delete refusal. All mocked (no backend: a real import writes stock + journal entries): a fake
// session (setFakeSession mocks GET /auth/me) and EVERY other API call mocked (mockOtherApi: 404 unless mocked here).
import { Buffer } from "node:buffer";
import { test, expect, setFakeSession, FAKE_USER, API_URL } from "./helpers";
import { ACCOUNTANT_USER, CORS, CUSTOMER, PRODUCT, mockGet, mockOtherApi } from "./permission-fixtures";

test.use({ allowedConsoleErrors: [/status of (400|404)/] });

const BRANCH = { id: "b1", code: "branch-1", name: "فرع القاهرة", address: null, createdAt: "2026-12-01T10:00:00.000Z" };
const WAREHOUSE = { id: "w1", name: "مخزن العبور", branchId: "b1" };
const XLSX = { name: "data.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from("PK fake") };
const OK_PREVIEW = { ok: true, total: 3, valid: 3, errors: [] };
const BAD_PREVIEW = {
  ok: false,
  total: 3,
  valid: 2,
  errors: [{ row: 3, column: "المجموعة", code: "DOES_NOT_EXIST", message: 'category "معجون" does not exist' }],
};

function badRequest(code, field, message) {
  return { statusCode: 400, message, error: "Bad Request", code, field };
}

async function open(page, path, mocks, user = FAKE_USER) {
  await mockOtherApi(page);
  await setFakeSession(page, user);
  await mocks();
  await page.goto(path);
}

// POST /import/<type>: records { dryRun, contentType, body } and answers the preview / the import (or `answer(dryRun)`).
async function mockImport(page, type, answer) {
  const calls = [];
  await page.route(
    (url) => url.origin === API_URL && url.pathname === `/import/${type}`,
    (route) => {
      const request = route.request();
      const dryRun = new URL(request.url()).searchParams.get("dryRun") === "true";
      calls.push({ dryRun, contentType: request.headers()["content-type"], body: request.postDataBuffer()?.toString("latin1") });
      const { status = 200, json } = answer(dryRun);
      return route.fulfill({ status, headers: CORS, json });
    },
  );
  return calls;
}

const previewButton = (page) => page.getByRole("button", { name: "معاينة" });
const importButton = (page) => page.getByRole("button", { name: "استيراد", exact: true }).first();

test.describe("import from Excel", () => {
  test("the menu item needs import.run: the system administrator sees it, a role without it doesn't", async ({ page }) => {
    await open(page, "/", async () => {}, ACCOUNTANT_USER);
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "الرئيسية" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "الاستيراد من Excel" })).toHaveCount(0);
    await page.goto("/import");
    await expect(page.getByText("ليس لديك صلاحية لعرض هذه الصفحة")).toBeVisible();

    await setFakeSession(page, FAKE_USER);
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "الاستيراد من Excel" }).click();
    await expect(page.getByRole("heading", { name: "الاستيراد من Excel" })).toBeVisible();
  });

  test("client checks: no warehouse, a .csv, a 6 MB file → the texts, nothing sent", async ({ page }) => {
    let calls;
    await open(page, "/import", async () => {
      await mockGet(page, "/inventory", [WAREHOUSE]);
      await mockGet(page, "/branch", [BRANCH]);
      calls = await mockImport(page, "opening-stock", () => ({ json: { message: "ok", data: OK_PREVIEW } }));
    });
    await page.getByRole("radio", { name: /^الأرصدة الافتتاحية/ }).check();
    await expect(page.getByRole("combobox", { name: /^المخزن/ })).toContainText("مخزن العبور — فرع القاهرة");
    const fileInput = page.locator("#import-file");
    await fileInput.setInputFiles(XLSX);
    await previewButton(page).click();
    await expect(page.getByText("اختار المخزن")).toBeVisible();

    await page.getByRole("combobox", { name: /^المخزن/ }).selectOption("w1");
    await fileInput.setInputFiles({ name: "data.csv", mimeType: "text/csv", buffer: Buffer.from("a,b") });
    await expect(page.getByText("الملف لازم يكون Excel بامتداد .xlsx")).toBeVisible();
    await previewButton(page).click();
    await expect(page.getByText("الملف لازم يكون Excel بامتداد .xlsx")).toBeVisible();

    await fileInput.setInputFiles({ ...XLSX, buffer: Buffer.alloc(6 * 1024 * 1024) });
    await expect(page.getByText("حجم الملف لازم يكون أقل من 5 ميجا")).toBeVisible();
    await previewButton(page).click();
    expect(calls).toEqual([]);
  });

  test("opening stock: the preview is multipart with file + warehouseId and ?dryRun=true", async ({ page }) => {
    let calls;
    await open(page, "/import", async () => {
      await mockGet(page, "/inventory", [WAREHOUSE]);
      await mockGet(page, "/branch", [BRANCH]);
      calls = await mockImport(page, "opening-stock", () => ({ json: { message: "ok", data: OK_PREVIEW } }));
    });
    await page.getByRole("radio", { name: /^الأرصدة الافتتاحية/ }).check();
    await page.getByRole("combobox", { name: /^المخزن/ }).selectOption("w1");
    await page.locator("#import-file").setInputFiles({ ...XLSX, name: "stock.xlsx" });
    await previewButton(page).click();
    await expect(page.getByText("3 صف · 3 سليم · 0 فيهم أخطاء")).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0].dryRun).toBe(true);
    expect(calls[0].contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(calls[0].body).toContain('name="file"; filename="stock.xlsx"');
    expect(calls[0].body).toMatch(/name="warehouseId"\r\n\r\nw1\r\n/);
  });

  test("a preview with errors → the table; an ok one → استيراد + confirm → the success and the list link", async ({ page }) => {
    let calls;
    let previewAnswer = BAD_PREVIEW;
    await open(page, "/import", async () => {
      calls = await mockImport(page, "products", (dryRun) => ({
        status: dryRun ? 200 : 201,
        json: { message: "ok", data: dryRun ? previewAnswer : { type: "products", created: 3 } },
      }));
    });
    await page.locator("#import-file").setInputFiles(XLSX);
    await expect(importButton(page)).toBeDisabled();
    await previewButton(page).click();
    await expect(page.getByText("3 صف · 2 سليم · 1 فيهم أخطاء")).toBeVisible();
    const errorRow = page.getByTestId("import-errors").getByRole("row").nth(1);
    await expect(errorRow).toContainText("3");
    await expect(errorRow).toContainText("المجموعة");
    await expect(errorRow).toContainText("مش موجود (اكتب الاسم زي ما هو في البرنامج)");
    await expect(errorRow).toContainText('category "معجون" does not exist');
    await expect(importButton(page)).toBeDisabled();

    previewAnswer = OK_PREVIEW;
    await previewButton(page).click();
    await expect(page.getByText("3 صف · 3 سليم · 0 فيهم أخطاء")).toBeVisible();
    await expect(importButton(page)).toBeEnabled();

    // Another type: the preview is no longer about it.
    await page.getByRole("radio", { name: /^العملاء/ }).check();
    await expect(importButton(page)).toBeDisabled();
    await expect(page.getByText("3 صف · 3 سليم")).toHaveCount(0);
    await page.getByRole("radio", { name: /^الأصناف/ }).check();
    await previewButton(page).click();
    await importButton(page).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("هيتم إضافة 3 صف. العملية بتتعمل مرة واحدة: يا كله يتسجل يا ولا حاجة.");
    await dialog.getByRole("button", { name: "استيراد" }).click();
    await expect(page.getByText("تم استيراد 3 صف")).toBeVisible();
    await expect(page.getByRole("link", { name: "عرض الأصناف" })).toHaveAttribute("href", "/products");
    expect(calls.map((call) => call.dryRun)).toEqual([true, true, true, false]);
    await expect(importButton(page)).toBeDisabled(); // the file + preview were reset
  });

  test("a file error 400 → its Arabic text under the file box", async ({ page }) => {
    await open(page, "/import", async () => {
      await mockImport(page, "products", () => ({
        status: 400,
        json: badRequest("BAD_REQUEST", "file", "The file has no data rows"),
      }));
    });
    await page.locator("#import-file").setInputFiles(XLSX);
    await previewButton(page).click();
    await expect(page.getByText("الملف مفيهوش بيانات")).toBeVisible();
  });

  test("تحميل القالب → GET /import/templates/products and a download", async ({ page }) => {
    const requested = [];
    await open(page, "/import", async () => {
      await page.route(
        (url) => url.origin === API_URL && url.pathname === "/import/templates/products",
        (route) => {
          requested.push(route.request().url());
          return route.fulfill({ status: 200, headers: CORS, contentType: XLSX.mimeType, body: XLSX.buffer });
        },
      );
    });
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "تحميل القالب" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("products-template.xlsx");
    expect(requested).toHaveLength(1);
  });
});

test.describe("ETA fields", () => {
  // /customer: GET = the list; POST / PATCH bodies recorded, answered with `answer` (default 200).
  async function openCustomers(page, customers, answer) {
    const bodies = [];
    await open(page, "/customers", async () => {
      await page.route(
        (url) => url.origin === API_URL && url.pathname.startsWith("/customer"),
        (route) => {
          const request = route.request();
          if (request.method() === "GET") return route.fulfill({ headers: CORS, json: { message: "ok", data: customers } });
          bodies.push({ method: request.method(), body: request.postDataJSON() });
          if (answer) return route.fulfill({ status: answer.status, headers: CORS, json: answer.json });
          return route.fulfill({ headers: CORS, json: { message: "ok", data: customers[0] ?? CUSTOMER } });
        },
      );
    });
    return bodies;
  }

  const etaToggle = (page) => page.getByRole("button", { name: /بيانات الفاتورة الإلكترونية/ });

  test("customer create: a 3-digit national ID → client error; the filled section → the keys in the body", async ({ page }) => {
    const bodies = await openCustomers(page, []);
    await page.getByRole("button", { name: "إضافة عميل" }).first().click();
    await page.getByLabel("الاسم").fill("عميل ETA");
    await expect(etaToggle(page)).toHaveAttribute("aria-expanded", "false");
    await etaToggle(page).click();
    await page.getByLabel("الرقم القومي").fill("123");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByText("الرقم القومي لازم يكون 14 رقم")).toBeVisible();
    expect(bodies).toEqual([]);

    await page.getByLabel("نوع العميل").selectOption("BUSINESS");
    await page.getByLabel("الرقم القومي").fill("29901011234567");
    await page.getByLabel("المحافظة").fill(" القاهرة ");
    await page.getByLabel("رقم المبنى").fill("12");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect.poll(() => bodies.length).toBe(1);
    expect(bodies[0].method).toBe("POST");
    expect(bodies[0].body).toMatchObject({ customerType: "BUSINESS", nationalId: "29901011234567", governorate: "القاهرة", buildingNumber: "12" });
    expect(bodies[0].body).not.toHaveProperty("city"); // empty on create → left out
    expect(bodies[0].body).not.toHaveProperty("street");
  });

  test("customer edit: the section starts open, an emptied field → null; a 400 nationalId → under the field", async ({ page }) => {
    const saved = { ...CUSTOMER, customerType: "PERSON", nationalId: "29901011234567", governorate: "الجيزة", city: null, street: null, buildingNumber: null };
    const bodies = await openCustomers(page, [saved], {
      status: 400,
      json: badRequest("VALIDATION_FAILED", "nationalId", ["nationalId must be 14 digits"]),
    });
    await page.getByRole("button", { name: `تعديل ${CUSTOMER.name}` }).click();
    await expect(etaToggle(page)).toHaveAttribute("aria-expanded", "true");
    await page.getByLabel("المحافظة").fill("");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect.poll(() => bodies.length).toBe(1);
    expect(bodies[0].method).toBe("PATCH");
    expect(bodies[0].body).toMatchObject({ governorate: null, customerType: "PERSON", nationalId: "29901011234567", city: null });
    await expect(page.getByRole("dialog").getByText("الرقم القومي لازم يكون 14 رقم")).toBeVisible();
  });

  test("product edit: نوع كود الصنف GS1 is sent", async ({ page }) => {
    const bodies = [];
    await open(page, "/products", async () => {
      await mockGet(page, "/categories", [PRODUCT.category]);
      await mockGet(page, "/item-unit", [PRODUCT.primaryItemUnit]);
      await mockGet(page, "/products/p1", { ...PRODUCT, units: [] });
      await page.route(
        (url) => url.origin === API_URL && url.pathname === "/products",
        (route) => route.fulfill({ headers: CORS, json: { message: "ok", data: [PRODUCT] } }),
      );
      await page.route(
        (url) => url.origin === API_URL && url.pathname === "/products/p1",
        (route) => {
          if (route.request().method() === "GET") return route.fallback();
          bodies.push(route.request().postDataJSON());
          return route.fulfill({ headers: CORS, json: { message: "ok", data: PRODUCT } });
        },
      );
    });
    await page.getByRole("button", { name: `تعديل ${PRODUCT.name}` }).click();
    await etaToggle(page).click();
    await page.getByLabel("نوع كود الصنف").selectOption("GS1");
    await page.getByLabel("كود الصنف عند المصلحة").fill("EG-123");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect.poll(() => bodies.length).toBe(1);
    expect(bodies[0]).toMatchObject({ etaCodeType: "GS1", etaItemCode: "EG-123" });
  });
});

test("branch delete refused (400 BAD_REQUEST field id) → the Arabic text", async ({ page }) => {
  await open(page, "/branches", async () => {
    await mockGet(page, "/accounts/cash", []);
    await page.route(
      (url) => url.origin === API_URL && url.pathname.startsWith("/branch"),
      (route) => {
        if (route.request().method() === "GET") return route.fulfill({ headers: CORS, json: { message: "ok", data: [BRANCH] } });
        return route.fulfill({
          status: 400,
          headers: CORS,
          json: badRequest("BAD_REQUEST", "id", "Branch has 2 warehouse(s), 1 employee(s): move or delete them first"),
        });
      },
    );
  });
  await page.getByRole("button", { name: `حذف ${BRANCH.name}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "حذف الفرع" }).click();
  await expect(page.getByText("الفرع ده لسه عليه مخازن أو موظفين أو مستخدمين: انقلهم أو امسحهم الأول")).toBeVisible();
  await expect(page.getByRole("cell", { name: BRANCH.name, exact: true })).toBeVisible();
});
