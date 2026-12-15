// Week 9 PART 1 (prompt 90): the product's «نسبة الضريبة %» (a NEW product starts with the settings' default, the
// client checks = the server's rules, the body, the list column) and «تعديل الضريبة» (products.manage: exactly ONE of
// productIds / categoryId, the messages, the errors). Mocked (no backend), + ONE real bulk edit on 2 tagged products
// (14 → 0 by «أصناف مختارة», then back to 14 by «تصنيف كامل»), checked with GET /products/:id.
import {
  test,
  expect,
  API_URL,
  API_DOWN_MESSAGE,
  apiLogin,
  createByApi,
  deleteByTag,
  isApiUp,
  randomTag,
  setSession,
} from "./helpers";
import { CORS, VIEWER_USER, mockGet, openMocked } from "./permission-fixtures";
import { AUDIT_FIELDS } from "./fake-records";

const CATEGORY = { id: "cat1", code: "category-000001", name: "أدوات العناية", ...AUDIT_FIELDS };
const OTHER_CATEGORY = { id: "cat2", code: "category-000002", name: "أجهزة", ...AUDIT_FIELDS };
const UNIT = { id: "unit1", code: "unit-000001", name: "قطعة", ...AUDIT_FIELDS };

function product(id, name, taxPercent, category = CATEGORY) {
  return {
    id,
    code: `PRD-00000${id.slice(1)}`,
    barcode: null,
    name,
    categoryId: category.id,
    category,
    primaryItemUnitId: UNIT.id,
    primaryItemUnit: UNIT,
    itemType: "STOCK",
    costingMethod: "WEIGHTED_AVERAGE",
    retailPrice: "15",
    wholesalePrice: "13",
    bulkWholesalePrice: "12",
    reorderLimit: "0",
    hasExpiryDate: false,
    warrantyMonths: null,
    taxPercent,
    image: null,
    ...AUDIT_FIELDS,
  };
}
const BRUSH = product("p1", "فرشة", "14");
const PASTE = product("p2", "معجون نعناع", "0");
const ELECTRIC = product("p3", "فرشة كهربائية", "0", OTHER_CATEGORY);
const PRODUCTS = [BRUSH, PASTE, ELECTRIC];

const RANGE = "النسبة لازم تكون من 0 لـ 100";
const DECIMALS = "رقمين عشريين بالكتير";
const HINT = "تغيير النسبة بيأثر على المستندات الجديدة بس";

function apiError(status, code, field, message = "x") {
  return { statusCode: status, message, error: "Bad Request", code, field };
}

// Opens /products with the mocked lists (+ the default rate 14). Returns the counter of GET /products (the refresh).
async function openProducts(page, user) {
  const loads = { products: 0 };
  await openMocked(
    page,
    "/products",
    async () => {
      await mockGet(page, "/settings", { id: "company", companyName: "", logo: null, defaultTaxPercent: "14" });
      await mockGet(page, "/categories", [CATEGORY, OTHER_CATEGORY]);
      await mockGet(page, "/item-unit", [UNIT]);
      await page.route(
        (url) => url.origin === API_URL && url.pathname === "/products",
        (route) => {
          if (route.request().method() !== "GET") return route.fallback();
          loads.products += 1;
          return route.fulfill({ headers: CORS, json: { message: "ok", data: PRODUCTS } });
        },
      );
    },
    user,
  );
  await expect(page.getByRole("heading", { level: 1, name: "الأصناف" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: BRUSH.name }).first()).toBeVisible();
  return loads;
}

// Answers PATCH /products/tax-percent with `answer` ({ status, json }) and records the bodies.
async function mockBulk(page, answer) {
  const bodies = [];
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/products/tax-percent",
    (route) => {
      bodies.push(route.request().postDataJSON());
      return route.fulfill({ status: answer.status ?? 200, headers: CORS, json: answer.json });
    },
  );
  return bodies;
}

async function openBulk(page) {
  await page.getByRole("button", { name: "تعديل الضريبة" }).click();
  const dialog = page.getByRole("dialog", { name: "تعديل الضريبة" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe("mocked", () => {
  test.use({ allowedConsoleErrors: [/status of (400|403|404)/] });

  test("a NEW product starts with the settings' rate; «معفي» at 0; the client checks; the body has a number", async ({ page }) => {
    await openProducts(page);
    const posts = [];
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/products",
      (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        posts.push(route.request().postDataJSON());
        return route.fulfill({ status: 201, headers: CORS, json: { message: "ok", data: product("p9", "جديد", "12.5") } });
      },
    );
    await page.getByRole("button", { name: "إضافة صنف" }).click();
    const dialog = page.getByRole("dialog", { name: "إضافة صنف" });
    const tax = dialog.getByLabel("نسبة الضريبة %");
    await expect(tax).toHaveValue("14");
    await expect(dialog.getByText(HINT)).toBeVisible();
    await expect(dialog.getByText("معفي", { exact: true })).toHaveCount(0);

    await dialog.getByLabel("الاسم").fill("خيط أسنان");
    await dialog.getByRole("combobox", { name: /^التصنيف/ }).selectOption(CATEGORY.id);
    await dialog.getByLabel("الوحدة الأساسية").selectOption(UNIT.id);
    await dialog.getByLabel("سعر التجزئة").fill("15");
    await dialog.getByLabel("سعر الجملة").fill("13");
    await dialog.getByLabel("سعر جملة الجملة").fill("12");

    await tax.fill("0");
    await expect(dialog.getByText("معفي", { exact: true })).toBeVisible();

    const save = dialog.getByRole("button", { name: "حفظ" });
    for (const [typed, message] of [
      ["100.5", RANGE],
      ["-1", RANGE],
      ["12.345", DECIMALS],
      ["", "نسبة الضريبة مطلوبة"],
    ]) {
      await tax.fill(typed);
      await save.click();
      await expect(dialog.getByText(message, { exact: true })).toBeVisible();
      await expect(dialog.getByText(HINT)).toHaveCount(0); // the error replaces the hint
    }
    expect(posts).toEqual([]);

    await tax.fill("12.5");
    await save.click();
    await expect(dialog).toBeHidden();
    expect(posts).toHaveLength(1);
    expect(posts[0].taxPercent).toBe(12.5);
  });

  test("the server's 400 taxPercent → the text under the field (never its English message)", async ({ page }) => {
    await openProducts(page);
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/products/p1",
      (route) =>
        route.request().method() === "PATCH"
          ? route.fulfill({ status: 400, headers: CORS, json: apiError(400, "VALIDATION_FAILED", "taxPercent", ["taxPercent must not be greater than 100"]) })
          : route.fulfill({ headers: CORS, json: { message: "ok", data: { ...BRUSH, units: [] } } }),
    );
    await page.getByRole("button", { name: `تعديل ${BRUSH.name}`, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل الصنف" });
    await expect(dialog.getByLabel("نسبة الضريبة %")).toHaveValue("14");
    await dialog.getByLabel("الاسم").fill("فرشة ناعمة");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    // "14" passes the client checks, so both rules are said.
    await expect(dialog.getByText(`${RANGE}، ${DECIMALS}`)).toBeVisible();
    await expect(dialog.getByText("must not")).toHaveCount(0);
  });

  test("the list column «الضريبة %»: 14% / «معفي»; edit sends the rate as a number", async ({ page }) => {
    await openProducts(page);
    const table = page.getByRole("table");
    await expect(table.getByRole("columnheader", { name: "الضريبة %" })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: BRUSH.name }).first().getByRole("cell", { name: "14%" })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: PASTE.name }).getByRole("cell", { name: "معفي" })).toBeVisible();

    const patches = [];
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/products/p2",
      (route) => {
        if (route.request().method() === "PATCH") {
          patches.push(route.request().postDataJSON());
          return route.fulfill({ headers: CORS, json: { message: "ok", data: PASTE } });
        }
        return route.fulfill({ headers: CORS, json: { message: "ok", data: { ...PASTE, units: [] } } });
      },
    );
    await page.getByRole("button", { name: `تعديل ${PASTE.name}`, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل الصنف" });
    await expect(dialog.getByLabel("نسبة الضريبة %")).toHaveValue("0");
    await expect(dialog.getByText("معفي", { exact: true })).toBeVisible();
    await dialog.getByLabel("نسبة الضريبة %").fill("14");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog).toBeHidden();
    expect(patches).toHaveLength(1);
    expect(patches[0].taxPercent).toBe(14);
  });

  test("«تعديل الضريبة» is not shown without products.manage", async ({ page }) => {
    await openProducts(page, VIEWER_USER);
    await expect(page.getByRole("button", { name: "تعديل الضريبة" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "إضافة صنف" })).toHaveCount(0);
  });

  test("«أصناف مختارة»: the confirm step, the body = productIds + taxPercent only, the message, the list refreshed", async ({ page }) => {
    const loads = await openProducts(page);
    const bodies = await mockBulk(page, { json: { message: "Products tax updated successfully", data: { updated: 2 } } });
    const dialog = await openBulk(page);
    await expect(dialog.getByText("مفيش ولا صنف بيتغير")).toBeVisible(); // all or nothing, said in the modal

    // Nothing chosen, no rate → the client errors, nothing sent.
    await dialog.getByRole("button", { name: "متابعة" }).click();
    await expect(dialog.getByText("اختار صنف واحد على الأقل")).toBeVisible();
    await expect(dialog.getByText("نسبة الضريبة مطلوبة")).toBeVisible();

    await dialog.getByLabel("ابحث عن صنف").fill("PRD-000002");
    await expect(dialog.getByRole("checkbox")).toHaveCount(1);
    await dialog.getByRole("checkbox", { name: /معجون نعناع/ }).check();
    await dialog.getByLabel("ابحث عن صنف").fill("");
    await dialog.getByRole("checkbox", { name: /^فرشة كهربائية/ }).check();
    await expect(dialog.getByText("اخترت 2 صنف")).toBeVisible();
    await dialog.getByLabel("النسبة %").fill("14");
    await dialog.getByRole("button", { name: "متابعة" }).click();

    await expect(dialog.getByText("«نسبة الضريبة» هتبقى 14% في 2 صنف مختار.")).toBeVisible();
    // «رجوع» goes back to the form, the choice kept.
    await dialog.getByRole("button", { name: "رجوع" }).click();
    await expect(dialog.getByText("اخترت 2 صنف")).toBeVisible();
    await dialog.getByRole("button", { name: "متابعة" }).click();

    const before = loads.products;
    await dialog.getByRole("button", { name: "تعديل الضريبة" }).click();
    await expect(dialog).toBeHidden();
    expect(bodies).toEqual([{ productIds: ["p2", "p3"], taxPercent: 14 }]);
    await expect(page.getByRole("alert").filter({ hasText: "اتعدّلت نسبة 2 صنف" })).toBeVisible();
    await expect.poll(() => loads.products).toBeGreaterThan(before);
  });

  test("«تصنيف كامل»: the body = categoryId + taxPercent only; updated 0 → «نسبتها كده أصلًا»", async ({ page }) => {
    await openProducts(page);
    const bodies = await mockBulk(page, { json: { message: "ok", data: { updated: 0 } } });
    const dialog = await openBulk(page);
    await dialog.getByText("تصنيف كامل").click();
    await dialog.getByRole("combobox", { name: /^التصنيف/ }).selectOption(CATEGORY.id);
    await expect(dialog.getByText("فيه دلوقتي 2 صنف في التصنيف ده")).toBeVisible();
    await dialog.getByLabel("النسبة %").fill("0");
    await dialog.getByRole("button", { name: "متابعة" }).click();
    await expect(
      dialog.getByText("«نسبة الضريبة» هتبقى 0% (معفي) في كل الأصناف النشطة في التصنيف «أدوات العناية» (2 صنف)."),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "تعديل الضريبة" }).click();
    await expect(dialog).toBeHidden();
    expect(bodies).toEqual([{ categoryId: "cat1", taxPercent: 0 }]);
    await expect(page.getByRole("alert").filter({ hasText: "كل الأصناف دي نسبتها كده أصلًا" })).toBeVisible();
  });

  test("the server's refusals: by code + field, under their field; a missing category → the lists reload", async ({ page }) => {
    const loads = await openProducts(page);
    let answer;
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/products/tax-percent",
      (route) => route.fulfill({ status: answer.status, headers: CORS, json: answer.json }),
    );
    const dialog = await openBulk(page);

    async function send() {
      await dialog.getByRole("button", { name: "متابعة" }).click();
      await dialog.getByRole("button", { name: "تعديل الضريبة" }).click();
    }

    // The category deleted meanwhile → under التصنيف, the choice cleared, the lists reloaded.
    await dialog.getByText("تصنيف كامل").click();
    await dialog.getByRole("combobox", { name: /^التصنيف/ }).selectOption(CATEGORY.id);
    await dialog.getByLabel("النسبة %").fill("5");
    answer = { status: 400, json: apiError(400, "DOES_NOT_EXIST", "categoryId", "categoryId does not exist") };
    const before = loads.products;
    await send();
    await expect(dialog.getByText("التصنيف مش موجود أو اتمسح")).toBeVisible();
    await expect(dialog.getByRole("combobox", { name: /^التصنيف/ })).toHaveValue("");
    await expect.poll(() => loads.products).toBeGreaterThan(before);

    // A chosen product deleted meanwhile.
    await dialog.getByText("أصناف مختارة").click();
    await dialog.getByRole("checkbox", { name: /^فرشة كهربائية/ }).check();
    answer = { status: 400, json: apiError(400, "DOES_NOT_EXIST", "productIds", "productIds does not exist") };
    await send();
    await expect(dialog.getByText("صنف من المختارين مش موجود أو اتمسح")).toBeVisible();

    // VALIDATION_FAILED productIds (neither / both / empty / > 500 / twice).
    answer = { status: 400, json: apiError(400, "VALIDATION_FAILED", "productIds", ["send productIds or categoryId (exactly one of the two)"]) };
    await send();
    await expect(dialog.getByText("اختار أصناف (من 1 لـ 500، من غير تكرار) أو تصنيف، واحد بس منهم")).toBeVisible();

    // VALIDATION_FAILED taxPercent → under «النسبة %».
    answer = { status: 400, json: apiError(400, "VALIDATION_FAILED", "taxPercent", ["taxPercent must not be greater than 100"]) };
    await send();
    await expect(dialog.getByText(`${RANGE}، ${DECIMALS}`)).toBeVisible();

    // 403 → the app's FORBIDDEN text in the modal's Alert.
    answer = { status: 403, json: { statusCode: 403, message: "You do not have permission to do this", error: "Forbidden", code: "FORBIDDEN", field: null } };
    await send();
    await expect(dialog.getByText("ليس لديك صلاحية لتنفيذ هذه العملية")).toBeVisible();
    await expect(dialog.getByText("You do not have")).toHaveCount(0);
  });
});

test.describe("real API", () => {
  let token;
  let tag;

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    const session = await apiLogin(request);
    token = session.access_token;
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    await deleteByTag(request, token, "/products", tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    tag = undefined;
  });

  test("a bulk edit on 2 tagged products: 14 → 0 by «أصناف مختارة», then 14 again by «تصنيف كامل»", async ({ page, request }) => {
    const category = await createByApi(request, token, "/categories", { name: `تصنيف ضريبة ${tag}` });
    const unit = await createByApi(request, token, "/item-unit", { name: `وحدة ضريبة ${tag}` });
    const made = [];
    for (const name of [`صنف ضريبة أ ${tag}`, `صنف ضريبة ب ${tag}`]) {
      made.push(
        await createByApi(request, token, "/products", {
          name,
          categoryId: category.id,
          primaryItemUnitId: unit.id,
          retailPrice: 10,
          wholesalePrice: 8,
          bulkWholesalePrice: 7,
          taxPercent: 14,
        }),
      );
    }
    async function rates() {
      const result = [];
      for (const item of made) {
        const answer = await request.get(`${API_URL}/products/${item.id}`, { headers: { Authorization: `Bearer ${token}` } });
        result.push((await answer.json()).data.taxPercent);
      }
      return result;
    }
    expect(await rates()).toEqual(["14", "14"]);

    await page.goto("/products");
    await expect(page.getByRole("row").filter({ hasText: made[0].name })).toBeVisible();

    // 1. The two products → 0.
    let dialog = await openBulk(page);
    await dialog.getByLabel("ابحث عن صنف").fill(tag);
    await expect(dialog.getByRole("checkbox")).toHaveCount(2);
    await dialog.getByRole("button", { name: "اختار الظاهرين (2)" }).click();
    await dialog.getByLabel("النسبة %").fill("0");
    await dialog.getByRole("button", { name: "متابعة" }).click();
    await dialog.getByRole("button", { name: "تعديل الضريبة" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "اتعدّلت نسبة 2 صنف" })).toBeVisible();
    expect(await rates()).toEqual(["0", "0"]);
    await expect(page.getByRole("row").filter({ hasText: made[0].name }).getByRole("cell", { name: "معفي" })).toBeVisible();

    // 2. The whole tagged category → 14 again.
    dialog = await openBulk(page);
    await dialog.getByText("تصنيف كامل").click();
    await dialog.getByRole("combobox", { name: /^التصنيف/ }).selectOption({ label: category.name });
    await dialog.getByLabel("النسبة %").fill("14");
    await dialog.getByRole("button", { name: "متابعة" }).click();
    await dialog.getByRole("button", { name: "تعديل الضريبة" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "اتعدّلت نسبة 2 صنف" })).toBeVisible();
    expect(await rates()).toEqual(["14", "14"]);
    await expect(page.getByRole("row").filter({ hasText: made[1].name }).getByRole("cell", { name: "14%" })).toBeVisible();
  });
});
