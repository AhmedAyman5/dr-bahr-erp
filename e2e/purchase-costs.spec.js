// Week 10 (Prompt 100), MOCKED: مصاريف الشراء screens without a backend (every call mocked, permission-fixtures.js).
//   - the details buttons follow the status AND the keys (purchase-costs.create / .post / .cancel);
//   - the form sends exactly ONE of cashAccountId / supplierId (the payment switch), never a total; «اتدفع من» lists
//     no van custody account (acc-1106 children);
//   - without cost.view: no «نصيب الصنف» / «على المخزون» / «على تكلفة المبيعات» / totals line, «الموجود في المخزن» stays;
//   - the list's payee filter is labelled «المدفوع له» and sends supplierId.
import { test, expect, API_URL, FAKE_USER } from "./helpers";
import { CORS, mockGet, openMocked } from "./permission-fixtures";

const SUPPLIER = { id: "s1", code: "SUP-1", name: "شركة النيل للأدوات", phone: null };
const SHIPPER = { id: "s2", code: "SUP-2", name: "شركة الشحن السريع", phone: null };
const BRANCH = { id: "b1", code: "BR-1", name: "فرع المعادي" };
const WAREHOUSE = { id: "w1", name: "مخزن المعادي" };
const MAIN_CASH = { id: "acc-1101", code: "1101", name: "الخزنة الرئيسية", parentId: "acc-11", isCash: true };
const VAN_CUSTODY = { id: "acc-1106-1", code: "110601", name: "عهدة عربية ن ق ل 123", parentId: "acc-1106", isCash: true };

const INVOICE = {
  id: "pi1",
  code: "PI-2026-000002",
  status: "POSTED",
  invoiceDate: "2026-12-01T00:00:00.000Z",
  supplierId: SUPPLIER.id,
  supplier: SUPPLIER,
  branchId: BRANCH.id,
  branch: BRANCH,
  warehouseId: WAREHOUSE.id,
  warehouse: WAREHOUSE,
  netTotal: "1000",
  currency: { id: "egp", code: "EGP" },
  lines: [
    { id: "pil-1", productId: "p1", product: { id: "p1", code: "P-1", name: "معجون نعناع", itemType: "STOCK" }, baseQuantity: "12", stockUnitCost: "20" },
    { id: "pil-2", productId: "p2", product: { id: "p2", code: "P-2", name: "فرشة كهربائية", itemType: "STOCK" }, baseQuantity: "2", stockUnitCost: "380" },
  ],
};

// GET /purchase-costs/:id (purchase-costs.txt) in a status; with cost = the cost keys present (cost.view).
function purchaseCost(status, { cost = true } = {}) {
  const posted = status !== "DRAFT";
  const allocation = (id, product, baseQuantity, landedCost, share, stockCost, cogsCost) => ({
    id,
    purchaseInvoiceLineId: `pil-${id}`,
    productId: product.id,
    product,
    baseQuantity,
    onHandShare: posted ? share : null,
    ...(cost && { landedCost, stockCost: posted ? stockCost : null, cogsCost: posted ? cogsCost : null }),
  });
  return {
    id: "lc1",
    code: "LC-2026-000002",
    status,
    costDate: "2026-12-05T00:00:00.000Z",
    purchaseInvoiceId: INVOICE.id,
    purchaseInvoice: { id: INVOICE.id, code: INVOICE.code, invoiceDate: INVOICE.invoiceDate, supplier: SUPPLIER },
    branchId: BRANCH.id,
    branch: BRANCH,
    warehouseId: WAREHOUSE.id,
    warehouse: WAREHOUSE,
    allocationMethod: "VALUE",
    cashAccountId: MAIN_CASH.id,
    cashAccount: MAIN_CASH,
    supplierId: null,
    supplier: null,
    totalAmount: "250",
    reference: null,
    notes: null,
    lines: [{ id: "lcl1", type: "CUSTOMS", amount: "250", notes: null }],
    allocations: [
      allocation("1", INVOICE.lines[0].product, "12", "60", "0.75", "45", "15"),
      allocation("2", INVOICE.lines[1].product, "2", "190", "0.25", "47.5", "142.5"),
    ],
    createdDate: "2026-12-05T10:00:00.000Z",
    createdByUser: { id: "u1", username: "sara" },
  };
}

function user(permissions) {
  return { id: "e2e-lc", username: "e2e-lc", branchId: null, role: { id: "role-x", name: "دور تجربة", isSuperAdmin: false }, permissions };
}

async function mockWrite(page, method, pathname, status, data) {
  const bodies = [];
  await page.route(
    (url) => url.origin === API_URL && url.pathname === pathname,
    (route) => {
      if (route.request().method() !== method) return route.fallback();
      bodies.push(route.request().postDataJSON());
      const json = status < 300 ? { message: "ok", data } : data;
      return route.fulfill({ status, headers: CORS, json });
    },
  );
  return bodies;
}

async function openDetails(page, status, sessionUser = FAKE_USER, options = {}) {
  await openMocked(page, "/purchase-costs/lc1", async () => mockGet(page, "/purchase-costs/lc1", purchaseCost(status, options)), sessionUser);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("LC-2026-000002");
}

test.describe("purchase costs (mocked)", () => {
  test("details buttons: by status and by key", async ({ page }) => {
    await openDetails(page, "DRAFT");
    for (const name of ["تعديل", "ترحيل", "حذف"]) await expect(page.getByRole("main").getByRole("button", { name }).or(page.getByRole("main").getByRole("link", { name })).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "عرض القيد" })).toHaveCount(0);
    // A DRAFT has no split yet: no «الموجود في المخزن».
    await expect(page.getByRole("columnheader", { name: "الموجود في المخزن" })).toHaveCount(0);

    // View only: no write button at all.
    await openDetails(page, "DRAFT", user(["purchase-costs.view", "cost.view"]));
    for (const name of ["تعديل", "ترحيل", "حذف"]) {
      await expect(page.getByRole("main").getByRole("button", { name, exact: true })).toHaveCount(0);
      await expect(page.getByRole("main").getByRole("link", { name, exact: true })).toHaveCount(0);
    }

    // POSTED: only «إلغاء المصاريف» (.cancel) + «عرض القيد»; without .cancel → nothing.
    await openDetails(page, "POSTED");
    await expect(page.getByRole("button", { name: "إلغاء المصاريف" })).toBeVisible();
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "عرض القيد" })).toHaveAttribute(
      "href",
      "/journal-entries?sourceType=LC&sourceCode=LC-2026-000002",
    );
    await openDetails(page, "POSTED", user(["purchase-costs.view", "purchase-costs.create", "purchase-costs.post", "cost.view"]));
    await expect(page.getByRole("button", { name: "إلغاء المصاريف" })).toHaveCount(0);

    // CANCELLED: no action, «عرض القيود».
    await openDetails(page, "CANCELLED");
    await expect(page.getByRole("button", { name: "إلغاء المصاريف" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "عرض القيود" })).toBeVisible();
  });

  test("posted without cost.view: no cost column / total, «الموجود في المخزن» still shown", async ({ page }) => {
    await openDetails(page, "POSTED", FAKE_USER);
    await expect(page.getByRole("columnheader", { name: "نصيب الصنف" })).toBeVisible();
    await expect(page.getByRole("main")).toContainText("من إجمالي 250.00: 92.50 على المخزون، 157.50 على تكلفة المبيعات");

    await openDetails(page, "POSTED", user(["purchase-costs.view", "purchase-costs.cancel"]), { cost: false });
    const table = page.locator("main table:visible").filter({ has: page.getByRole("columnheader", { name: "الموجود في المخزن" }) });
    await expect(table).toBeVisible();
    for (const name of ["نصيب الصنف", "على المخزون", "على تكلفة المبيعات"]) {
      await expect(page.getByRole("columnheader", { name })).toHaveCount(0);
    }
    await expect(table.locator("tbody tr")).toHaveCount(2); // no totals row
    await expect(table.locator("tbody tr").first()).toContainText("75%");
    await expect(page.getByRole("main")).not.toContainText("على تكلفة المبيعات");
    await expect(page.getByRole("main")).not.toContainText("من إجمالي");
  });

  test("form: exactly one of cashAccountId / supplierId, no van custody, no total sent", async ({ page }) => {
    await openMocked(page, `/purchase-costs/new?invoice=${INVOICE.id}`, async () => {
      await mockGet(page, "/accounts/cash", [MAIN_CASH, VAN_CUSTODY]);
      await mockGet(page, "/supplier", [SUPPLIER, SHIPPER]);
      await mockGet(page, `/purchase-invoices/${INVOICE.id}`, INVOICE);
    });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("مصاريف شراء جديدة");
    await expect(page.getByRole("main")).toContainText(INVOICE.code);

    // Cash first: the van custody is not offered.
    const cashBox = page.getByLabel(/^اتدفع من/);
    await expect(cashBox.locator("option", { hasText: MAIN_CASH.name })).toHaveCount(1);
    await expect(cashBox.locator("option", { hasText: VAN_CUSTODY.name })).toHaveCount(0);
    await cashBox.selectOption(MAIN_CASH.id);
    await page.getByLabel("النوع — البند 1").selectOption("SHIPPING");
    await page.getByLabel("المبلغ — البند 1").fill("150");
    // The preview by value: 36.00 / 114.00.
    await expect(page.locator("main table:visible tbody tr").filter({ hasText: "معجون نعناع" })).toContainText("36.00");
    await expect(page.locator("main table:visible tbody tr").filter({ hasText: "فرشة كهربائية" })).toContainText("114.00");

    // Then «آجل» to the shipper: only supplierId goes.
    await page.getByRole("radio", { name: /آجل/ }).check();
    const supplierBox = page.getByRole("combobox", { name: /^المورد/ });
    await supplierBox.fill("الشحن");
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(SHIPPER.name) }).click();
    const posted = await mockWrite(page, "POST", "/purchase-costs", 201, purchaseCost("DRAFT"));
    await mockGet(page, "/purchase-costs/lc1", purchaseCost("DRAFT"));
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page).toHaveURL(/\/purchase-costs\/lc1$/);
    expect(posted).toHaveLength(1);
    expect(posted[0]).toEqual({
      costDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      purchaseInvoiceId: INVOICE.id,
      allocationMethod: "VALUE",
      supplierId: SHIPPER.id,
      lines: [{ type: "SHIPPING", amount: 150 }],
    });
  });

  test("list: the payee filter is «المدفوع له» and sends supplierId", async ({ page }) => {
    const requests = [];
    const listItem = { ...purchaseCost("POSTED"), purchaseInvoice: { id: INVOICE.id, code: INVOICE.code }, allocations: undefined, lines: undefined };
    await openMocked(page, "/purchase-costs", async () => {
      await mockGet(page, "/purchase-invoices", { items: [INVOICE], meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 } });
      await mockGet(page, "/supplier", [SUPPLIER, SHIPPER]);
      await page.route(
        (url) => url.origin === API_URL && url.pathname === "/purchase-costs",
        (route) => {
          requests.push(new URL(route.request().url()).searchParams);
          return route.fulfill({
            headers: CORS,
            json: { message: "ok", data: { items: [listItem], meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 } } },
          });
        },
      );
    });
    const row = page.locator("main table:visible tbody tr").first();
    await expect(row).toContainText("LC-2026-000002");
    await expect(row).toContainText(SUPPLIER.name); // the goods' supplier under the invoice (from the invoice list)
    await expect(row).toContainText(MAIN_CASH.name);
    await expect(row).toContainText("250.00");
    const payee = page.getByRole("combobox", { name: "المدفوع له" });
    await expect(payee).toBeVisible();
    await payee.fill("الشحن");
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(SHIPPER.name) }).click();
    await expect.poll(() => requests.at(-1)?.get("supplierId")).toBe(SHIPPER.id);
  });
});
