// Week 5 (Prompt 45): hidden cost. Without cost.view (بياع, أمين مخزن, عرض فقط) the server REMOVES 8 keys at any depth
// (costPrice, unitCost, totalCost, avgCostAfter, avgCost, stockUnitCost, lineCost, grossProfit): the screens never
// render those columns / fields (no "-", no 0). The admin sees exactly what he saw before.
// Mocked: fake sessions + answers built from ONE admin answer, the viewer's = stripCost(admin's) (like the backend's
// CostFieldsInterceptor). One real-API test: a tagged بياع opens a POSTED sales invoice.
import {
  test,
  expect,
  setSession,
  FAKE_USER,
  API_URL,
  API_DOWN_MESSAGE,
  apiLogin,
  createByApi,
  isApiUp,
  randomTag,
} from "./helpers";
import { ACCOUNTANT_USER, SALES_USER, STOREKEEPER_USER, VIEWER_USER, mockGet, openMocked } from "./permission-fixtures";
import {
  AUDIT_FIELDS,
  CUSTOMER,
  EGP,
  ITEM_CARD,
  PRODUCT,
  PRODUCT_UNITS,
  mockDetailsLists,
  mockItemCardLists,
  purchaseInvoice,
  salesInvoice,
} from "./fake-records";

// The backend's stripCost (doc/week5/00-overview.txt "Hidden cost fields" + Week 6: stockValue, grossMargin + Week 10).
const COST_KEYS = [
  "costPrice",
  "unitCost",
  "totalCost",
  "avgCostAfter",
  "avgCost",
  "stockUnitCost",
  "lineCost",
  "grossProfit",
  "stockValue",
  "grossMargin",
  // Week 10 (FRONTEND_WEEK10_READ_FIRST 0.3): the purchase costs' keys.
  "landedCost",
  "landedUnitCost",
  "stockCost",
  "cogsCost",
];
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
// Week 10 (prompt 101): a POSTED purchase cost of 50 on the invoice → the header landedCost + each line's share and
// landed unit cost (all three are cost keys: ABSENT without cost.view).
const PURCHASE_INVOICE = {
  ...purchaseInvoice("POSTED"),
  landedCost: "50",
  lines: [
    { id: "pil1", productId: "p1", product: LINE_PRODUCT, itemUnitId: "unit1", itemUnit: UNIT, unitFactor: "1", quantity: "10",
      baseQuantity: "10", unitCost: "100", discountPercent: null, discountValue: null, lineTotal: "1000", notes: null,
      stockUnitCost: "100", batchNumber: null, expiryDate: null, landedCost: "50", landedUnitCost: "105" },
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
  ...AUDIT_FIELDS,
};
const COUNT = {
  id: "sc1", code: "SC-2026-000001", status: "POSTED", countDate: "2026-12-01T00:00:00.000Z", warehouseId: "w1",
  warehouse: { id: "w1", name: "مخزن العبور", branch: { id: "b1", name: "فرع القاهرة" } }, notes: null,
  lines: [{ id: "scl1", productId: "p1", product: { id: "p1", code: PRODUCT.code, name: PRODUCT.name },
    systemQuantity: "10", countedQuantity: "8", difference: "-2", unitCost: "12.55" }],
  ...AUDIT_FIELDS,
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

for (const [name, user] of [["بياع", SALES_USER], ["admin", FAKE_USER]]) {
  test(`${name}: POSTED sales invoice details`, async ({ page }) => {
    await openMocked(page, "/sales-invoices/si1", async () => {
      await mockDetailsLists(page);
      await mockGet(page, "/sales-invoices/si1", answerFor(user, SALES_INVOICE));
    }, user);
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
    await openMocked(page, "/sales-invoices/new", async () => {
      await mockGet(page, "/customer", [CUSTOMER]);
      await mockGet(page, "/branch", [{ id: "b1", code: "branch-1", name: "فرع القاهرة" }]);
      await mockGet(page, "/inventory", [{ id: "w1", name: "مخزن العبور", branchId: "b1" }]);
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/currency", [EGP]);
      await mockGet(page, "/products/p1/units", PRODUCT_UNITS);
      await mockGet(page, "/product-inventory/inventory/w1", answerFor(user, STOCK_ROWS));
    }, user);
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
    await openMocked(page, "/purchase-invoices/pi1", async () => {
      await mockDetailsLists(page);
      await mockGet(page, "/purchase-invoices/pi1", answerFor(user, PURCHASE_INVOICE));
    }, user);
    await expect(page.getByRole("heading", { name: /PI-2026-000001/ })).toBeVisible();
    await expect(page.getByRole("cell", { name: new RegExp(PRODUCT.name) })).toBeVisible();
    await expect(page.getByRole("cell", { name: "1,000.00", exact: true })).toBeVisible();
    const costTexts = ["سعر شراء الوحدة", "تكلفة القطعة في المخزن"];
    const landedTexts = ["نصيب المصاريف", "التكلفة الواصلة للقطعة", "المصاريف دي اتدفعت لجهات تانية، مش للمورد"];
    if (user === FAKE_USER) {
      for (const text of [...costTexts, ...landedTexts]) await expect(page.getByText(text).first(), text).toBeVisible();
      await expect(page.getByRole("cell", { name: "105.00", exact: true })).toBeVisible();
    } else {
      await expectNoCost(page, [...costTexts, ...landedTexts, "100.00", "105.00"]);
    }
  });
}

for (const [name, user] of [["أمين مخزن", STOREKEEPER_USER], ["admin", FAKE_USER]]) {
  const isAdmin = user === FAKE_USER;

  test(`${name}: item card`, async ({ page }) => {
    await openMocked(page, "/item-card?product=p1&inventory=w1", async () => {
      await mockItemCardLists(page);
      await mockGet(page, "/stock-movements/item-card", answerFor(user, CARD));
    }, user);
    await expect(page.getByRole("group", { name: "الرصيد الحالي" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "PI-2026-000001" })).toBeVisible();
    const costTexts = ["متوسط التكلفة", "قيمة المخزون", "تكلفة القطعة", "المتوسط بعدها", "12.75", "62.50"];
    if (isAdmin) for (const text of costTexts) await expect(page.getByText(text).first(), text).toBeVisible();
    else await expectNoCost(page, costTexts);
  });

  test(`${name}: stock movements`, async ({ page }) => {
    await openMocked(page, "/stock-movements", async () => {
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/inventory", [{ id: "w1", name: "مخزن العبور", branchId: "b1" }]);
      await mockGet(page, "/branch", [{ id: "b1", code: "branch-1", name: "فرع القاهرة" }]);
      await mockGet(page, "/stock-movements", answerFor(user, MOVEMENTS));
    }, user);
    await expect(page.getByRole("cell", { name: "+10" })).toBeVisible();
    if (isAdmin) await expect(page.getByText("× 12.50 = 125.00")).toBeVisible();
    else await expectNoCost(page, ["×", "12.50", "125.00"]);
  });

  test(`${name}: POSTED transfer details`, async ({ page }) => {
    await openMocked(page, "/stock-transfers/st1", async () => {
      await mockDetailsLists(page);
      await mockGet(page, "/stock-transfers/st1", answerFor(user, TRANSFER));
    }, user);
    await expect(page.getByRole("heading", { name: /ST-2026-000001/ })).toBeVisible();
    await expect(page.getByRole("cell", { name: new RegExp(PRODUCT.name) })).toBeVisible();
    const costTexts = ["قيمة التحويل", "تكلفة القطعة", "125.50", "12.55"];
    if (isAdmin) for (const text of costTexts) await expect(page.getByText(text).first(), text).toBeVisible();
    else await expectNoCost(page, costTexts);
  });

  test(`${name}: POSTED transfers list`, async ({ page }) => {
    await openMocked(page, "/stock-transfers", async () => {
      await mockGet(page, "/inventory", [{ id: "w1", name: "مخزن العبور", branchId: "b1" }]);
      await mockGet(page, "/branch", [{ id: "b1", code: "branch-1", name: "فرع القاهرة" }]);
      await mockGet(page, "/currency", [EGP]);
      const row = { ...TRANSFER, lines: undefined, _count: { lines: 1 } };
      await mockGet(page, "/stock-transfers", answerFor(user, { items: [row], meta: MOVEMENTS.meta }));
    }, user);
    await expect(page.getByRole("link", { name: "ST-2026-000001", exact: true })).toBeVisible();
    if (isAdmin) await expect(page.getByRole("columnheader", { name: "قيمة التحويل" })).toBeVisible();
    else await expectNoCost(page, ["قيمة التحويل", "125.50"]);
  });

  test(`${name}: POSTED count result`, async ({ page }) => {
    await openMocked(page, "/stock-counts/sc1", async () => {
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/currency", [EGP]);
      await mockGet(page, "/stock-counts/sc1", answerFor(user, COUNT));
    }, user);
    await expect(page.getByRole("heading", { name: "نتيجة الجرد" })).toBeVisible();
    await expect(page.getByRole("cell", { name: new RegExp(PRODUCT.code) })).toBeVisible();
    if (isAdmin) await expect(page.getByRole("columnheader", { name: "تكلفة القطعة" })).toBeVisible();
    else await expectNoCost(page, ["تكلفة القطعة", "12.55"]);
  });

  test(`${name}: warehouse stock`, async ({ page }) => {
    await openMocked(page, "/stock?inventory=w1", async () => {
      await mockGet(page, "/inventory", [{ id: "w1", name: "مخزن العبور", branchId: "b1" }]);
      await mockGet(page, "/branch", [{ id: "b1", code: "branch-1", name: "فرع القاهرة" }]);
      await mockGet(page, "/products", [PRODUCT]);
      await mockGet(page, "/product-inventory/inventory/w1", answerFor(user, STOCK_ROWS));
    }, user);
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

// Week 6 (FRONTEND_WEEK6_READ_FIRST 0.3): stockValue of the integrity check INVENTORY_VALUE is a hidden cost key now.
// Without cost.view the "قيمة البضاعة" column is NOT rendered; ledger + الفرق stay (the server still sends them).
const ACCOUNTANT_NO_COST = {
  ...ACCOUNTANT_USER,
  permissions: ACCOUNTANT_USER.permissions.filter((key) => key !== "cost.view"),
};
const INTEGRITY = {
  ok: true,
  checks: [
    {
      name: "INVENTORY_VALUE",
      ok: true,
      details: {
        warehouses: [{ warehouseId: "w1", name: "مخزن العبور", ledger: "2709.78", stockValue: "2709.77", difference: "0.01" }],
        total: { ledger: "2709.78", stockValue: "2709.77", difference: "0.01" },
      },
    },
  ],
};

for (const [name, user] of [["محاسب بدون cost.view", ACCOUNTANT_NO_COST], ["محاسب", ACCOUNTANT_USER]]) {
  const showCost = user === ACCOUNTANT_USER;

  test(`${name}: integrity check INVENTORY_VALUE`, async ({ page }) => {
    await openMocked(page, "/integrity-check", async () => {
      await mockGet(page, "/accounts/integrity", showCost ? INTEGRITY : stripCost(INTEGRITY));
    }, user);
    const card = page.locator("main section");
    await expect(card.getByRole("columnheader", { name: "رصيد حساب المخزون" })).toBeVisible();
    await expect(card.getByRole("columnheader", { name: "الفرق" })).toBeVisible();
    await expect(card.getByRole("cell", { name: "2,709.78" }).first()).toBeVisible();
    await expect(card.getByRole("cell", { name: "0.01" }).first()).toBeVisible();
    const valueHeader = card.getByRole("columnheader", { name: "قيمة البضاعة" });
    if (showCost) {
      await expect(valueHeader).toBeVisible();
      await expect(card.getByRole("cell", { name: "2,709.77" }).first()).toBeVisible();
    } else {
      await expect(valueHeader).toHaveCount(0);
      await expectNoCost(page, ["2,709.77"]);
    }
  });
}
