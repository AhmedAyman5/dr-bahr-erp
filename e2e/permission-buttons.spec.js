// Week 5 (Prompt 43): every screen shows only the buttons / links the session user may use, + "السجل" (audit.view).
// - DocumentActions: an action with `permission(s)` is not rendered without it (week5flow §6.6);
// - Button `to`: renders NOTHING when its page is refused (routes/pagePermissions.js canOpenPage, "?…" ignored);
// - PageLink: the plain text when its page is refused.
// No backend: fake sessions (setFakeSession) + every API call mocked (permission-fixtures.js).
import { test, expect, setFakeSession, FAKE_USER } from "./helpers";
import { ACCOUNTANT_USER, SALES_USER, VIEWER_USER, mockGet, mockOtherApi } from "./permission-fixtures";
import {
  CUSTOMER,
  MANUAL_ENTRY,
  PRODUCT,
  PRODUCT_UNITS,
  mockDetailsLists,
  mockItemCardLists,
  purchaseInvoice,
  salesInvoice,
} from "./fake-records";

// The details header (PageHeader's action slot) and the role of each kind of button there.
function header(page) {
  return page.locator("main").locator("div.mb-6").first();
}

async function openSalesInvoice(page, user, status) {
  await mockOtherApi(page);
  await setFakeSession(page, user);
  await mockDetailsLists(page);
  await mockGet(page, "/sales-invoices/si1", salesInvoice(status));
  await page.goto("/sales-invoices/si1");
  await expect(page.getByRole("heading", { name: /فاتورة بيع SI-2026-000001/ })).toBeVisible();
}

async function openCustomers(page, user) {
  await mockOtherApi(page);
  await setFakeSession(page, user);
  await mockGet(page, "/customer", [CUSTOMER]);
  await page.goto("/customers");
  await expect(page.getByRole("cell", { name: CUSTOMER.code })).toBeVisible();
}

async function openProducts(page, user) {
  await mockOtherApi(page);
  await setFakeSession(page, user);
  await mockGet(page, "/products", [PRODUCT]);
  await mockGet(page, "/categories", [PRODUCT.category]);
  await mockGet(page, "/item-unit", [PRODUCT.primaryItemUnit, { id: "unit2", name: "كرتونة" }]);
  await mockGet(page, "/products/p1/units", PRODUCT_UNITS);
  await page.goto("/products");
  await expect(page.getByRole("cell", { name: PRODUCT.code })).toBeVisible();
}

const CUSTOMER_ROW_BUTTONS = [
  `كشف حساب ${CUSTOMER.name}`,
  `سند قبض من ${CUSTOMER.name}`,
  `تعديل ${CUSTOMER.name}`,
  `السجل — ${CUSTOMER.name}`,
  `حذف ${CUSTOMER.name}`,
];

test.describe("بياع (role-sales)", () => {
  test("a DRAFT sales invoice: تعديل · ترحيل · حذف, no «السجل»", async ({ page }) => {
    await openSalesInvoice(page, SALES_USER, "DRAFT");
    const actions = header(page);
    await expect(actions.getByRole("link", { name: "تعديل" })).toBeVisible();
    await expect(actions.getByRole("button", { name: "ترحيل" })).toBeVisible();
    await expect(actions.getByRole("button", { name: "حذف" })).toBeVisible();
    await expect(page.getByText("السجل", { exact: true })).toHaveCount(0);
  });

  test("a POSTED sales invoice: no إلغاء / عمل مرتجع / تحصيل / عرض القيد; refused pages = plain text", async ({ page }) => {
    await openSalesInvoice(page, SALES_USER, "POSTED");
    const actions = header(page);
    for (const name of ["إلغاء الفاتورة", "عمل مرتجع", "تحصيل", "عرض القيد", "السجل"]) {
      await expect(actions.getByText(name, { exact: true }), name).toHaveCount(0);
    }
    // PageLink: the quotation (sales-quotations.view) is a link; the return (no sales-returns.view) is text.
    await expect(page.getByRole("link", { name: "SQ-2026-000001" })).toBeVisible();
    await expect(page.getByText("SR-2026-000001", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "SR-2026-000001" })).toHaveCount(0);
    // Link-only parts to refused pages are hidden: the statement + "عرض في قائمة المرتجعات".
    await expect(page.getByText("كشف الحساب", { exact: true })).toHaveCount(0);
    await expect(page.getByText("عرض في قائمة المرتجعات")).toHaveCount(0);
  });

  test("the customers list: add / edit / delete, NO كشف حساب, NO سند قبض, NO السجل", async ({ page }) => {
    await openCustomers(page, SALES_USER);
    await expect(page.getByRole("button", { name: "إضافة عميل" })).toBeVisible();
    await expect(page.getByRole("button", { name: `تعديل ${CUSTOMER.name}` })).toBeVisible();
    await expect(page.getByRole("button", { name: `حذف ${CUSTOMER.name}` })).toBeVisible();
    for (const name of [`كشف حساب ${CUSTOMER.name}`, `سند قبض من ${CUSTOMER.name}`, `السجل — ${CUSTOMER.name}`]) {
      await expect(page.getByLabel(name), name).toHaveCount(0);
    }
  });
});

test.describe("محاسب (role-accountant)", () => {
  test("a POSTED purchase invoice: no تعديل / ترحيل / إلغاء / عمل مرتجع; «السجل» + «عرض القيد»", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page, ACCOUNTANT_USER);
    await mockDetailsLists(page);
    await mockGet(page, "/purchase-invoices/pi1", purchaseInvoice("POSTED"));
    await page.goto("/purchase-invoices/pi1");
    await expect(page.getByRole("heading", { name: /فاتورة شراء PI-2026-000001/ })).toBeVisible();

    const actions = header(page);
    for (const name of ["تعديل", "ترحيل", "إلغاء الفاتورة", "عمل مرتجع"]) {
      await expect(actions.getByText(name, { exact: true }), name).toHaveCount(0);
    }
    await expect(actions.getByRole("link", { name: "عرض القيد" })).toBeVisible();
    // payment-vouchers.create → "سداد" stays (a remaining amount).
    await expect(actions.getByRole("link", { name: "سداد" })).toBeVisible();
    const audit = actions.getByRole("link", { name: "السجل" });
    await expect(audit).toHaveAttribute(
      "href",
      "/audit-logs?entityType=PurchaseInvoice&entityId=pi1&entityCode=PI-2026-000001",
    );
    await audit.click();
    await expect(page).toHaveURL(/\/audit-logs\?entityType=PurchaseInvoice&entityId=pi1/);
  });

  test("a DRAFT manual journal entry: تعديل · ترحيل · حذف + السجل", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page, ACCOUNTANT_USER);
    await mockGet(page, "/journal-entries/je1", MANUAL_ENTRY);
    await page.goto("/journal-entries/je1");
    await expect(page.getByRole("heading", { name: /JE-2026-000001/ })).toBeVisible();

    const actions = header(page);
    await expect(actions.getByRole("link", { name: "تعديل" })).toBeVisible();
    await expect(actions.getByRole("button", { name: "ترحيل" })).toBeVisible();
    await expect(actions.getByRole("button", { name: "حذف" })).toBeVisible();
    await expect(actions.getByRole("link", { name: "السجل" })).toHaveAttribute(
      "href",
      "/audit-logs?entityType=JournalEntry&entityId=je1&entityCode=JE-2026-000001",
    );
  });
});

test.describe("عرض فقط (role-viewer)", () => {
  test("the products list: no add / edit / delete; the units modal lists without editing", async ({ page }) => {
    await openProducts(page, VIEWER_USER);
    await expect(page.getByRole("button", { name: "إضافة صنف" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: `تعديل ${PRODUCT.name}` })).toHaveCount(0);
    await expect(page.getByRole("button", { name: `حذف ${PRODUCT.name}` })).toHaveCount(0);
    await expect(page.getByLabel(`السجل — ${PRODUCT.name}`)).toHaveCount(0);

    await page.getByRole("button", { name: `وحدات ${PRODUCT.name}` }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("cell", { name: "كرتونة", exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "إضافة وحدة" })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "تعديل وحدة كرتونة" })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "حذف وحدة كرتونة" })).toHaveCount(0);
    await expect(dialog.getByRole("columnheader", { name: "الإجراءات" })).toHaveCount(0);
  });

  test("the item card: a document number is a link only when its page may be opened", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page, VIEWER_USER);
    await mockItemCardLists(page);
    await page.goto("/item-card?product=p1&inventory=w1");
    // purchase-invoices.view → a link; no purchase-returns.view → plain text.
    await expect(page.getByRole("link", { name: "PI-2026-000001" })).toHaveAttribute("href", "/purchase-invoices/pi1");
    await expect(page.getByText("PR-2026-000001", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "PR-2026-000001" })).toHaveCount(0);
  });

  test("the customers list: nothing to do on a row → no actions column", async ({ page }) => {
    await openCustomers(page, VIEWER_USER);
    await expect(page.getByRole("button", { name: "إضافة عميل" })).toHaveCount(0);
    await expect(page.getByRole("columnheader", { name: "الإجراءات" })).toHaveCount(0);
    for (const name of CUSTOMER_ROW_BUTTONS) await expect(page.getByLabel(name), name).toHaveCount(0);
  });
});

test.describe("the system administrator sees every button as before + «السجل»", () => {
  test("a POSTED sales invoice", async ({ page }) => {
    await openSalesInvoice(page, FAKE_USER, "POSTED");
    const actions = header(page);
    await expect(actions.getByRole("link", { name: "عمل مرتجع" })).toHaveAttribute("href", "/sales-returns/new?invoice=si1");
    await expect(actions.getByRole("button", { name: "إلغاء الفاتورة" })).toBeEnabled();
    await expect(actions.getByRole("link", { name: "تحصيل" })).toBeVisible();
    await expect(actions.getByRole("link", { name: "عرض القيد" })).toBeVisible();
    await expect(actions.getByRole("link", { name: "السجل" })).toHaveAttribute(
      "href",
      "/audit-logs?entityType=SalesInvoice&entityId=si1&entityCode=SI-2026-000001",
    );
    await expect(page.getByRole("link", { name: "كشف الحساب" })).toBeVisible();
    await expect(page.getByRole("link", { name: "SR-2026-000001" })).toBeVisible();
    await expect(page.getByRole("link", { name: "عرض في قائمة المرتجعات" })).toBeVisible();
  });

  test("the customers list: the 4 row buttons of before + السجل; the products list: add / edit / delete", async ({
    page,
  }) => {
    await openCustomers(page, FAKE_USER);
    await expect(page.getByRole("button", { name: "إضافة عميل" })).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: CUSTOMER.code });
    await expect(row.getByRole("link").or(row.getByRole("button"))).toHaveCount(5);
    for (const name of CUSTOMER_ROW_BUTTONS) await expect(row.getByLabel(name), name).toBeVisible();
    await expect(row.getByLabel(`السجل — ${CUSTOMER.name}`)).toHaveAttribute(
      "href",
      `/audit-logs?entityType=Customer&entityId=c1&entityCode=${CUSTOMER.code}`,
    );

    await openProducts(page, FAKE_USER);
    await expect(page.getByRole("button", { name: "إضافة صنف" })).toBeVisible();
    await expect(page.getByRole("button", { name: `تعديل ${PRODUCT.name}` })).toBeVisible();
    await expect(page.getByRole("button", { name: `حذف ${PRODUCT.name}` })).toBeVisible();
    await expect(page.getByLabel(`السجل — ${PRODUCT.name}`)).toBeVisible();
  });
});
