// Week 5 (Prompt 45): hidden cost. Without cost.view (بياع, أمين مخزن, عرض فقط) the server REMOVES 8 keys at any depth
// (costPrice, unitCost, totalCost, avgCostAfter, avgCost, stockUnitCost, lineCost, grossProfit): the screens never
// render those columns / fields (no "-", no 0). The admin sees exactly what he saw before.
// Mocked: fake sessions + answers built from ONE admin answer, the viewer's = stripCost(admin's) (like the backend's
// CostFieldsInterceptor). One real-API test: a tagged بياع opens a POSTED sales invoice.
import {
  test,
  expect,
  setFakeSession,
  setSession,
  FAKE_USER,
  API_URL,
  API_DOWN_MESSAGE,
  apiLogin,
  createByApi,
  isApiUp,
  randomTag,
} from "./helpers";
import {
  CUSTOMER,
  ITEM_CARD,
  PRODUCT,
  PRODUCT_UNITS,
  SALES_USER,
  VIEWER_USER,
  mockDetailsLists,
  mockGet,
  mockItemCardLists,
  mockOtherApi,
  purchaseInvoice,
  salesInvoice,
} from "./permission-fixtures";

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

// The backend's stripCost (doc/week5/00-overview.txt "Hidden cost fields").
const COST_KEYS = ["costPrice", "unitCost", "totalCost", "avgCostAfter", "avgCost", "stockUnitCost", "lineCost", "grossProfit"];
function stripCost(value) {
  if (Array.isArray(value)) return value.map(stripCost);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !COST_KEYS.includes(key))
        .map(([key, item]) => [key, stripCost(item)]),
    );
  }
  return value;
}
const answerFor = (user, adminAnswer) => (user === FAKE_USER ? adminAnswer : stripCost(adminAnswer));

const LINE_PRODUCT = { id: "p1", code: PRODUCT.code, name: PRODUCT.name, itemType: "STOCK" };
const UNIT = { id: "unit1", name: "قطعة" };
const BRANCH_2 = { id: "b2", name: "فرع الإسكندرية" };
const AUDIT = { createdAt: "2026-12-01T10:00:00.000Z", updatedAt: "2026-12-01T10:00:00.000Z", createdByUser: { id: "u1", username: "admin" } };

const SALES_INVOICE = {
  ...salesInvoice("POSTED"),
  totalCost: "605",
  grossProfit: "395",
  lines: [
    { id: "sil1", productId: "p1", product: LINE_PRODUCT, itemUnitId: "unit1", itemUnit: UNIT, unitFactor: "1", quantity: "10",
      baseQuantity: "10", unitPrice: "100", discountPercent: null, discountValue: null, lineTotal: "1000", notes: null,
      stockUnitCost: "60.5", lineCost: "605" },
  ],
};
const PURCHASE_INVOICE = {
  ...purchaseInvoice("POSTED"),
  lines: [
    { id: "pil1", productId: "p1", product: LINE_PRODUCT, itemUnitId: "unit1", itemUnit: UNIT, unitFactor: "1", quantity: "10",
      baseQuantity: "10", unitCost: "100", discountPercent: null, discountValue: null, lineTotal: "1000", notes: null,
      stockUnitCost: "100", batchNumber: null, expiryDate: null },
  ],
};
const MOVEMENT_FIELDS = { productId: "p1", product: LINE_PRODUCT, warehouseId: "w1", warehouse: { id: "w1", name: "مخزن العبور" } };
const CARD = {
  ...ITEM_CARD,
  avgCost: "12.5",
  movements: ITEM_CARD.movements.map((m, i) => ({ ...m, unitCost: i === 0 ? "12.5" : "12.75", avgCostAfter: "12.5" })),
};
const MOVEMENTS = {
  items: [{ ...CARD.movements[0], ...MOVEMENT_FIELDS, totalCost: "125" }],
  meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
};
const TRANSFER = {
  id: "st1", code: "ST-2026-000001", status: "POSTED", transferDate: "2026-12-01T00:00:00.000Z",
  fromWarehouseId: "w1", fromWarehouse: { id: "w1", name: "مخزن العبور", branch: { id: "b1", name: "فرع القاهرة" } },
  toWarehouseId: "w2", toWarehouse: { id: "w2", name: "مخزن سموحة", branch: BRANCH_2 },
  notes: null, totalCost: "125.5",
  lines: [{ id: "stl1", productId: "p1", product: LINE_PRODUCT, itemUnitId: "unit1", itemUnit: UNIT, unitFactor: "1",
    quantity: "10", baseQuantity: "10", unitCost: "12.55", notes: null }],
  ...AUDIT,
};
const COUNT = {
  id: "sc1", code: "SC-2026-000001", status: "POSTED", countDate: "2026-12-01T00:00:00.000Z", warehouseId: "w1",
  warehouse: { id: "w1", name: "مخزن العبور", branch: { id: "b1", name: "فرع القاهرة" } }, notes: null,
  lines: [{ id: "scl1", productId: "p1", product: { id: "p1", code: PRODUCT.code, name: PRODUCT.name },
    systemQuantity: "10", countedQuantity: "8", difference: "-2", unitCost: "12.55" }],
  ...AUDIT,
};
const STOCK_ROWS = [{ id: "row1", productId: "p1", inventoryId: "w1", quantity: "50", costPrice: "12.3456", product: PRODUCT }];

// No "NaN" / "undefined" anywhere, no empty-looking cost "0.00" in a table cell, none of these texts / values.
async function expectNoCost(page, texts) {
  const main = page.locator("main");
  for (const text of [...texts, "NaN", "undefined"]) {
    await expect(main.getByText(text), text).toHaveCount(0);
  }
  await expect(main.getByRole("cell", { name: "0.00", exact: true })).toHaveCount(0);
}

async function open(page, user, path, mocks) {
  await mockOtherApi(page);
  await setFakeSession(page, user);
  await mocks();
  await page.goto(path);
}

for (const [name, user] of [["بياع", SALES_USER], ["admin", FAKE_USER]]) {
  test(`${name}: POSTED sales invoice details`, async ({ page }) => {
    await open(page, user, "/sales-invoices/si1", async () => {
      await mockDetailsLists(page);
      await mockGet(page, "/sales-invoices/si1", answerFor(user, SALES_INVOICE));
    });
    await expect(page.getByRole("heading", { name: /فاتورة بيع SI-2026-000001/ })).toBeVisible();
    await expect(page.getByRole("cell", { name: new RegExp(PRODUCT.name) })).toBeVisible();
    await expect(page.getByText("1,000.00").first()).toBeVisible();
    const costTexts = ["تكلفة القطعة", "تكلفة البند", "التكلفة والربح", "مجمل الربح", "605.00", "395.00"];
    if (user === FAKE_USER) {
      for (const text of costTexts) await expect(page.getByText(text).first(), text).toBeVisible();
    } else {
      await expectNoCost(page, costTexts);
    }
  });

  test(`${name}: new sales invoice form, the stock hint`, async ({ page }) => {
    await open(page, user, "/sales-invoices/new", async () => {
      await mockGet(page, "/customer", [CUSTOMER]);
      await mockGet(page, "/branch", [{ id: "b1", code: "branch-1", name: "فرع القاهرة" }]);
      await mockGet(page, "/inventory", [{ id: "w1", name: "مخزن العبور", branchId: "b1" }]);
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/currency", [{ id: "cur1", code: "EGP", name: "جنيه مصري", symbol: "ج.م", isDefault: true }]);
      await mockGet(page, "/products/p1/units", PRODUCT_UNITS);
      await mockGet(page, "/product-inventory/inventory/w1", answerFor(user, STOCK_ROWS));
    });
    await expect(page.getByLabel("المخزن")).toHaveValue("w1");
    await page.getByRole("combobox", { name: "الصنف — البند 1" }).fill(PRODUCT.name);
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(PRODUCT.name) }).click();
    await expect(page.getByText("المتاح في المخزن: 50 قطعة")).toBeVisible();
    if (user === FAKE_USER) await expect(page.getByText("متوسط التكلفة 12.3456")).toBeVisible();
    else await expectNoCost(page, ["متوسط التكلفة", "12.3456"]);
  });
}

for (const [name, user] of [["عرض فقط", VIEWER_USER], ["admin", FAKE_USER]]) {
  test(`${name}: POSTED purchase invoice details`, async ({ page }) => {
    await open(page, user, "/purchase-invoices/pi1", async () => {
      await mockDetailsLists(page);
      await mockGet(page, "/purchase-invoices/pi1", answerFor(user, PURCHASE_INVOICE));
    });
    await expect(page.getByRole("heading", { name: /PI-2026-000001/ })).toBeVisible();
    await expect(page.getByRole("cell", { name: new RegExp(PRODUCT.name) })).toBeVisible();
    await expect(page.getByRole("cell", { name: "1,000.00", exact: true })).toBeVisible();
    const costTexts = ["سعر شراء الوحدة", "تكلفة القطعة في المخزن"];
    if (user === FAKE_USER) {
      for (const text of costTexts) await expect(page.getByText(text).first(), text).toBeVisible();
    } else {
      await expectNoCost(page, [...costTexts, "100.00"]);
    }
  });
}

for (const [name, user] of [["أمين مخزن", STOREKEEPER_USER], ["admin", FAKE_USER]]) {
  const isAdmin = user === FAKE_USER;

  test(`${name}: item card`, async ({ page }) => {
    await open(page, user, "/item-card?product=p1&inventory=w1", async () => {
      await mockItemCardLists(page);
      await mockGet(page, "/stock-movements/item-card", answerFor(user, CARD));
    });
    await expect(page.getByRole("group", { name: "الرصيد الحالي" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "PI-2026-000001" })).toBeVisible();
    const costTexts = ["متوسط التكلفة", "قيمة المخزون", "تكلفة القطعة", "المتوسط بعدها", "12.75", "62.50"];
    if (isAdmin) for (const text of costTexts) await expect(page.getByText(text).first(), text).toBeVisible();
    else await expectNoCost(page, costTexts);
  });

  test(`${name}: stock movements`, async ({ page }) => {
    await open(page, user, "/stock-movements", async () => {
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/inventory", [{ id: "w1", name: "مخزن العبور", branchId: "b1" }]);
      await mockGet(page, "/branch", [{ id: "b1", code: "branch-1", name: "فرع القاهرة" }]);
      await mockGet(page, "/stock-movements", answerFor(user, MOVEMENTS));
    });
    await expect(page.getByRole("cell", { name: "+10" })).toBeVisible();
    if (isAdmin) await expect(page.getByText("× 12.50 = 125.00")).toBeVisible();
    else await expectNoCost(page, ["×", "12.50", "125.00"]);
  });

  test(`${name}: POSTED transfer details`, async ({ page }) => {
    await open(page, user, "/stock-transfers/st1", async () => {
      await mockDetailsLists(page);
      await mockGet(page, "/stock-transfers/st1", answerFor(user, TRANSFER));
    });
    await expect(page.getByRole("heading", { name: /ST-2026-000001/ })).toBeVisible();
    await expect(page.getByRole("cell", { name: new RegExp(PRODUCT.name) })).toBeVisible();
    const costTexts = ["قيمة التحويل", "تكلفة القطعة", "125.50", "12.55"];
    if (isAdmin) for (const text of costTexts) await expect(page.getByText(text).first(), text).toBeVisible();
    else await expectNoCost(page, costTexts);
  });

  test(`${name}: POSTED transfers list`, async ({ page }) => {
    await open(page, user, "/stock-transfers", async () => {
      await mockGet(page, "/inventory", [{ id: "w1", name: "مخزن العبور", branchId: "b1" }]);
      await mockGet(page, "/branch", [{ id: "b1", code: "branch-1", name: "فرع القاهرة" }]);
      await mockGet(page, "/currency", [{ id: "cur1", code: "EGP", name: "جنيه مصري", symbol: "ج.م", isDefault: true }]);
      const row = { ...TRANSFER, lines: undefined, _count: { lines: 1 } };
      await mockGet(page, "/stock-transfers", answerFor(user, { items: [row], meta: MOVEMENTS.meta }));
    });
    await expect(page.getByRole("link", { name: "ST-2026-000001", exact: true })).toBeVisible();
    if (isAdmin) await expect(page.getByRole("columnheader", { name: "قيمة التحويل" })).toBeVisible();
    else await expectNoCost(page, ["قيمة التحويل", "125.50"]);
  });

  test(`${name}: POSTED count result`, async ({ page }) => {
    await open(page, user, "/stock-counts/sc1", async () => {
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/currency", [{ id: "cur1", code: "EGP", name: "جنيه مصري", symbol: "ج.م", isDefault: true }]);
      await mockGet(page, "/stock-counts/sc1", answerFor(user, COUNT));
    });
    await expect(page.getByRole("heading", { name: "نتيجة الجرد" })).toBeVisible();
    await expect(page.getByRole("cell", { name: new RegExp(PRODUCT.code) })).toBeVisible();
    if (isAdmin) await expect(page.getByRole("columnheader", { name: "تكلفة القطعة" })).toBeVisible();
    else await expectNoCost(page, ["تكلفة القطعة", "12.55"]);
  });

  test(`${name}: warehouse stock`, async ({ page }) => {
    await open(page, user, "/stock?inventory=w1", async () => {
      await mockGet(page, "/inventory", [{ id: "w1", name: "مخزن العبور", branchId: "b1" }]);
      await mockGet(page, "/branch", [{ id: "b1", code: "branch-1", name: "فرع القاهرة" }]);
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/product-inventory/inventory/w1", answerFor(user, STOCK_ROWS));
    });
    await expect(page.getByRole("cell", { name: PRODUCT.code })).toBeVisible();
    if (isAdmin) await expect(page.getByRole("columnheader", { name: "متوسط التكلفة" })).toBeVisible();
    else await expectNoCost(page, ["متوسط التكلفة", "12.3456", "وتكلفتها"]);
  });
}

// Real backend: a tagged بياع of the branch of a POSTED sales invoice opens it: the answer has no cost key, the page
// shows none. The user is deleted at the end (soft delete: it leaves the users list).
test("real API: a بياع gets a POSTED sales invoice without the cost keys", async ({ page, request }) => {
  test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
  const tag = randomTag();
  const admin = await apiLogin(request);
  const headers = { Authorization: `Bearer ${admin.access_token}` };
  const list = await request.get(`${API_URL}/sales-invoices`, { headers, params: { page: 1, pageSize: 1, status: "POSTED" } });
  const invoice = (await list.json()).data.items[0];
  test.skip(!invoice, "No POSTED sales invoice exists in the database (run npm run seed:demo)");

  const username = `cost.${tag}`.toLowerCase();
  const password = "Cost@1234";
  const user = await createByApi(request, admin.access_token, "/users", {
    username,
    password,
    roleId: "role-sales",
    branchId: invoice.branchId,
  });
  try {
    const session = await apiLogin(request, username, password);
    await setSession(page, session.access_token, session.user);
    const answer = page.waitForResponse(
      (response) => response.url() === `${API_URL}/sales-invoices/${invoice.id}` && response.request().method() === "GET",
    );
    await page.goto(`/sales-invoices/${invoice.id}`);
    const data = (await (await answer).json()).data;
    expect(data.code).toBe(invoice.code);
    expect(data.netTotal).toBeDefined();
    for (const key of ["totalCost", "grossProfit"]) expect(data, key).not.toHaveProperty(key);
    for (const line of data.lines) {
      expect(line).not.toHaveProperty("lineCost");
      expect(line).not.toHaveProperty("stockUnitCost");
      expect(line.lineTotal).toBeDefined();
    }
    await expect(page.getByRole("heading", { name: new RegExp(invoice.code) })).toBeVisible();
    await expect(page.getByRole("heading", { name: "البنود" })).toBeVisible();
    await expectNoCost(page, ["تكلفة القطعة", "تكلفة البند", "التكلفة والربح", "مجمل الربح"]);
  } finally {
    await request.delete(`${API_URL}/users/${user.id}`, { headers });
  }
});
