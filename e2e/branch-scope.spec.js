// Week 5 (Prompt 44): BRANCH SCOPE. A user without "branches.all" (and not the system administrator) works on
// user.branchId only (FRONTEND_WEEK5_READ_FIRST PART 4): his branch locked + preselected on the forms, his warehouses
// only, no branch filter on the lists, a transfer of another branch read only, FORBIDDEN texts under the field.
// Mocked tests: fake sessions + every API call mocked (permission-fixtures.js). One real-API test at the end: another
// branch's sales invoice opened by URL = the not-found state.
import {
  test,
  expect,
  setFakeSession,
  setSession,
  FAKE_USER,
  API_URL,
  API_DOWN_MESSAGE,
  allowConsoleErrorOnce,
  apiLogin,
  createByApi,
  deleteByTag,
  isApiUp,
  randomTag,
} from "./helpers";
import { CORS, CUSTOMER, PRODUCT, PRODUCT_UNITS, SALES_USER, mockGet, mockOtherApi } from "./permission-fixtures";

const B1 = { id: "b1", code: "branch-1", name: "فرع القاهرة", cashAccountId: null };
const B2 = { id: "b2", code: "branch-2", name: "فرع الإسكندرية", cashAccountId: null };
const W1 = { id: "w1", name: "مخزن العبور", branchId: "b1" };
const W1B = { id: "w1b", name: "مخزن مدينة نصر", branchId: "b1" };
const W2 = { id: "w2", name: "مخزن سموحة", branchId: "b2" };
const EGP = { id: "cur1", code: "EGP", name: "جنيه مصري", symbol: "ج.م", isDefault: true };
const AUDIT_FIELDS = {
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  createdByUser: { id: "u1", username: "admin" },
};
const EMPTY_PAGE = { items: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 } };

// أمين مخزن of branch b1 (../backend/doc/week5/00-overview.txt "The default roles", 8 keys).
const STOREKEEPER_USER = {
  id: "e2e-storekeeper",
  username: "e2e-storekeeper",
  branchId: "b1",
  role: { id: "role-storekeeper", name: "أمين مخزن", isSuperAdmin: false },
  permissions: [
    "products.view",
    "stock-counts.create",
    "stock-counts.post",
    "stock-counts.view",
    "stock-transfers.create",
    "stock-transfers.post",
    "stock-transfers.view",
    "stock.view",
  ],
};

// A custom role with manual entries but without branches.all.
const BRANCH_ACCOUNTANT_USER = {
  id: "e2e-branch-accountant",
  username: "e2e-branch-accountant",
  branchId: "b1",
  role: { id: "role-e2e-branch-accountant", name: "محاسب فرع", isSuperAdmin: false },
  permissions: ["accounts.view", "journal-entries.create", "journal-entries.view"],
};

// A DRAFT transfer from b2 (سموحة) to b1 (العبور): the answer has fromWarehouse.branch, never a branchId key.
const TRANSFER_FROM_B2 = {
  id: "st1",
  code: "ST-2026-000001",
  status: "DRAFT",
  transferDate: "2026-12-01T00:00:00.000Z",
  fromWarehouseId: "w2",
  toWarehouseId: "w1",
  fromWarehouse: { id: "w2", name: W2.name, branch: { id: "b2", code: B2.code, name: B2.name } },
  toWarehouse: { id: "w1", name: W1.name, branch: { id: "b1", code: B1.code, name: B1.name } },
  notes: null,
  lines: [],
  _count: { lines: 0 },
  ...AUDIT_FIELDS,
};

async function mockBranchesAndWarehouses(page) {
  await mockGet(page, "/branch", [B1, B2]);
  await mockGet(page, "/inventory", [W1, W1B, W2]);
}

// The values of a Select's options (the placeholder "" left out).
async function optionValues(select) {
  const values = await select.locator("option").evaluateAll((options) => options.map((option) => option.value));
  return values.filter(Boolean);
}

async function openNewSalesInvoice(page, user) {
  await mockOtherApi(page);
  await setFakeSession(page, user);
  await mockBranchesAndWarehouses(page);
  await mockGet(page, "/customer", [CUSTOMER]);
  await mockGet(page, "/currency", [EGP]);
  await mockGet(page, "/products", [PRODUCT]);
  await page.goto("/sales-invoices/new");
  await expect(page.getByRole("heading", { name: "فاتورة بيع جديدة" })).toBeVisible();
}

async function openSalesInvoices(page, user) {
  await mockOtherApi(page);
  await setFakeSession(page, user);
  await mockBranchesAndWarehouses(page);
  await mockGet(page, "/customer", [CUSTOMER]);
  await mockGet(page, "/sales-invoices", EMPTY_PAGE);
  await page.goto("/sales-invoices");
  await expect(page.getByText("لا توجد فواتير بيع بعد")).toBeVisible();
}

async function mockTransferLists(page) {
  await mockBranchesAndWarehouses(page);
  await mockGet(page, "/products", [PRODUCT]);
  await mockGet(page, "/currency", [EGP]);
}

test.describe("بياع of branch b1 (scoped)", () => {
  test("new sales invoice: his branch only, preselected and disabled; his warehouses only", async ({ page }) => {
    await openNewSalesInvoice(page, SALES_USER);
    const branch = page.getByLabel("الفرع");
    await expect(branch).toBeDisabled();
    await expect(branch).toHaveValue("b1");
    expect(await optionValues(branch)).toEqual(["b1"]);
    // Two warehouses in b1: none chosen by itself, sorted as the API sent them; سموحة (b2) is not offered.
    const warehouse = page.getByLabel("المخزن");
    await expect(warehouse).toBeEnabled();
    expect(await optionValues(warehouse)).toEqual(["w1", "w1b"]);
    // His account has a branch: no amber alert, حفظ usable.
    await expect(page.getByText("حسابك مش مربوط بفرع")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "حفظ" })).toBeEnabled();
  });

  test("sales invoices list: no branch filter, the warehouse filter lists his warehouses", async ({ page }) => {
    await openSalesInvoices(page, SALES_USER);
    await expect(page.getByLabel("الفرع")).toHaveCount(0);
    expect(await optionValues(page.getByLabel("المخزن"))).toEqual(["w1", "w1b"]);
  });

  test("an account without a branch: the amber alert + حفظ disabled", async ({ page }) => {
    await openNewSalesInvoice(page, { ...SALES_USER, branchId: null });
    await expect(page.getByRole("alert").filter({ hasText: "حسابك مش مربوط بفرع: كلّم مدير النظام" })).toBeVisible();
    await expect(page.getByRole("button", { name: "حفظ" })).toBeDisabled();
    const branch = page.getByLabel("الفرع");
    await expect(branch).toBeDisabled();
    await expect(branch).toHaveValue("");
    expect(await optionValues(branch)).toEqual([]);
  });
});

test.describe("أمين مخزن of branch b1 (scoped)", () => {
  test("new transfer: «من مخزن» = his warehouses, «إلى مخزن» = every warehouse; 403 under «من مخزن»", async ({
    page,
  }) => {
    await mockOtherApi(page);
    await setFakeSession(page, STOREKEEPER_USER);
    await mockTransferLists(page);
    await mockGet(page, "/products/p1/units", PRODUCT_UNITS);
    await mockGet(page, "/product-inventory/inventory/w1", []);
    await page.goto("/stock-transfers/new");
    await expect(page.getByRole("heading", { name: "تحويل مخزني جديد" })).toBeVisible();

    const from = page.getByLabel("من مخزن");
    const to = page.getByLabel("إلى مخزن");
    expect(await optionValues(from)).toEqual(["w1", "w1b"]);
    expect(await optionValues(to)).toEqual(["w1", "w1b", "w2"]);

    await from.selectOption("w1");
    await to.selectOption("w2");
    const productBox = page.getByRole("combobox", { name: "الصنف — البند 1" });
    await productBox.fill(PRODUCT.name);
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(PRODUCT.name) }).click();
    await page.getByLabel("الكمية — البند 1").fill("2");

    // The server refuses the source (another branch, e.g. the warehouse moved meanwhile).
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/stock-transfers",
      (route) =>
        route.request().method() === "POST"
          ? route.fulfill({
              status: 403,
              headers: CORS,
              json: {
                statusCode: 403,
                message: "You can only work on your own branch",
                error: "Forbidden",
                code: "FORBIDDEN",
                field: "fromWarehouseId",
              },
            })
          : route.fallback(),
    );
    allowConsoleErrorOnce(page, /status of 403/);
    await page.getByRole("button", { name: "حفظ" }).click();
    const fromField = from.locator("xpath=..");
    await expect(fromField.getByText("مسموح لك تشتغل على فرعك بس", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/stock-transfers\/new$/);
  });

  test("a transfer from b2 to his branch is read only: details, list row and edit page", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page, STOREKEEPER_USER);
    await mockTransferLists(page);
    await mockGet(page, "/stock-transfers/st1", TRANSFER_FROM_B2);
    await mockGet(page, "/stock-transfers", { ...EMPTY_PAGE, items: [TRANSFER_FROM_B2], meta: { ...EMPTY_PAGE.meta, total: 1, totalPages: 1 } });

    await page.goto("/stock-transfers/st1");
    await expect(page.getByRole("heading", { name: /تحويل مخزني ST-2026-000001/ })).toBeVisible();
    const note = "التحويل ده من فرع تاني: تقدر تشوفه بس، والفرع المرسل هو اللي يعدّله أو يرحّله";
    await expect(page.getByText(note)).toBeVisible();
    for (const name of ["تعديل", "ترحيل", "حذف", "إلغاء التحويل"]) {
      await expect(page.getByRole("main").getByText(name, { exact: true }), name).toHaveCount(0);
    }

    // The list row: عرض only.
    await page.goto("/stock-transfers");
    await expect(page.getByRole("link", { name: "عرض ST-2026-000001" })).toBeVisible();
    await expect(page.getByLabel("تعديل ST-2026-000001")).toHaveCount(0);

    // The edit page by URL: the same note + عرض التفاصيل (never the form).
    await page.goto("/stock-transfers/st1/edit");
    await expect(page.getByText(note)).toBeVisible();
    await expect(page.getByRole("link", { name: "عرض التفاصيل" })).toBeVisible();
    await expect(page.getByLabel("من مخزن")).toHaveCount(0);
  });
});

test("a scoped user's manual journal entry always sends his branch", async ({ page }) => {
  await mockOtherApi(page);
  await setFakeSession(page, BRANCH_ACCOUNTANT_USER);
  await mockGet(page, "/branch", [B1, B2]);
  await mockGet(page, "/customer", []);
  await mockGet(page, "/supplier", []);
  await mockGet(page, "/accounts", [
    { id: "acc-1101", code: "1101", name: "الخزنة الرئيسية", type: "ASSET", isCash: true },
    { id: "acc-3101", code: "3101", name: "رأس المال", type: "EQUITY", isCash: false },
  ]);
  await page.goto("/journal-entries/new");
  await expect(page.getByRole("heading", { name: "قيد يدوي جديد" })).toBeVisible();

  const branch = page.getByLabel("الفرع");
  await expect(branch).toBeDisabled();
  await expect(branch).toHaveValue("b1");
  expect(await optionValues(branch)).toEqual(["b1"]);
  await expect(branch.locator('option[value=""]')).toHaveText("اختر الفرع"); // never "بدون فرع"

  await page.getByPlaceholder("مثال: رأس المال").fill("قيد فرع");
  for (const [row, code, side] of [
    [1, "1101", "مدين"],
    [2, "3101", "دائن"],
  ]) {
    await page.getByRole("combobox", { name: `الحساب — السطر ${row}` }).fill(code);
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(`^${code} — `) }).click();
    await page.getByLabel(`${side} — السطر ${row}`).fill("100");
  }

  const saved = { id: "je1", code: "JE-2026-000001", status: "DRAFT", sourceType: "MANUAL", branchId: "b1" };
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/journal-entries",
    (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 201, headers: CORS, json: { message: "ok", data: saved } })
        : route.fallback(),
  );
  // The details page after saving (not checked here).
  await mockGet(page, "/journal-entries/je1", {
    ...saved,
    entryDate: "2026-12-01T00:00:00.000Z",
    description: "قيد فرع",
    branch: B1,
    isReversal: false,
    sourceId: null,
    sourceCode: null,
    totalDebit: "100",
    totalCredit: "100",
    lines: [],
    ...AUDIT_FIELDS,
  });
  const sent = page.waitForRequest((req) => req.url() === `${API_URL}/journal-entries` && req.method() === "POST");
  await page.getByRole("button", { name: "حفظ" }).click();
  expect((await sent).postDataJSON().branchId).toBe("b1");
  await expect(page).toHaveURL(/\/journal-entries\/je1$/);
});

test.describe("the system administrator (not scoped)", () => {
  test("new sales invoice: every branch, the branch Select usable", async ({ page }) => {
    await openNewSalesInvoice(page, FAKE_USER);
    await mockGet(page, "/product-inventory/inventory/w2", []); // the stock hint of the chosen warehouse
    const branch = page.getByLabel("الفرع");
    await expect(branch).toBeEnabled();
    await expect(branch).toHaveValue("");
    expect(await optionValues(branch)).toEqual(["b1", "b2"]);
    await branch.selectOption("b2");
    await expect(page.getByLabel("المخزن")).toHaveValue("w2"); // the branch's only warehouse, as before
  });

  test("sales invoices list: the branch filter + every warehouse", async ({ page }) => {
    await openSalesInvoices(page, FAKE_USER);
    expect(await optionValues(page.getByLabel("الفرع"))).toEqual(["b1", "b2"]);
    expect(await optionValues(page.getByLabel("المخزن"))).toEqual(["w1", "w1b", "w2"]);
  });

  test("new transfer: «من مخزن» lists every warehouse", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page, FAKE_USER);
    await mockTransferLists(page);
    await page.goto("/stock-transfers/new");
    await expect(page.getByRole("heading", { name: "تحويل مخزني جديد" })).toBeVisible();
    expect(await optionValues(page.getByLabel("من مخزن"))).toEqual(["w1", "w1b", "w2"]);
  });
});

// Real backend: a بياع of a NEW test branch opens an existing sales invoice (necessarily of another branch) by URL.
test("real API: another branch's sales invoice opened by a scoped user = the not-found state", async ({
  page,
  request,
}) => {
  test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
  const tag = randomTag();
  const admin = await apiLogin(request);
  const headers = { Authorization: `Bearer ${admin.access_token}` };

  const listResponse = await request.get(`${API_URL}/sales-invoices`, { headers, params: { page: 1, pageSize: 1 } });
  const invoice = (await listResponse.json()).data.items[0];
  test.skip(!invoice, "No sales invoice exists in the database (run npm run seed:demo)");

  const branch = await createByApi(request, admin.access_token, "/branch", { name: `فرع نطاق ${tag}`, address: "عنوان" });
  const username = `scope.${tag}`.toLowerCase();
  const password = "Scope@123";
  const user = await createByApi(request, admin.access_token, "/users", {
    username,
    password,
    roleId: "role-sales",
    branchId: branch.id,
  });
  try {
    const session = await apiLogin(request, username, password);
    expect(session.user.branchId).toBe(branch.id);
    await setSession(page, session.access_token, session.user);
    // The 404 of GET /sales-invoices/:id (twice: the dev StrictMode loads twice on the first render).
    allowConsoleErrorOnce(page, /status of 404/);
    allowConsoleErrorOnce(page, /status of 404/);
    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByText("فاتورة البيع غير موجودة أو محذوفة")).toBeVisible();
    await expect(page.getByRole("link", { name: "العودة إلى فواتير البيع" })).toBeVisible();
  } finally {
    await request.delete(`${API_URL}/users/${user.id}`, { headers });
    await deleteByTag(request, admin.access_token, "/branch", tag);
  }
});
