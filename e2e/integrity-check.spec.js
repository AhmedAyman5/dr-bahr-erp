// Integrity check (فحص السلامة, /integrity-check). Docs: ../backend/doc/week4/statements.txt §5, week4flow.txt W4-24.
// Real answer: every check must be ok on the local DB (a failing check is a backend / data problem to REPORT, never
// hidden here). The screen is compared with the page's own answer (the numbers move while other specs run).
// Plus one MOCKED failing answer: the red banner, the problem lists with their links, the ltr technical note and a
// check name the frontend does not know.
import { test, expect, setSession, setFakeSession, isApiUp, apiLogin, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { openAllSidebarGroups } from "./session-helpers";

const HEADERS = { "Access-Control-Allow-Origin": "*" };
const CHECK_TITLES = [
  "كل قيد متوازن",
  "الدفتر كله متوازن",
  "كل مستند مرحّل له قيد",
  "كل سطر على العملاء / الموردين / المخزون / الموظفين له طرفه",
  "قيمة المخزون في الحسابات = قيمة البضاعة في المخازن",
];
const INVENTORY_TITLE = CHECK_TITLES[4];

function card(page, title) {
  return page.locator("main section", { has: page.locator("h2", { hasText: title }) });
}

function integrityResponse(page) {
  return page.waitForResponse(
    (response) => response.request().method() === "GET" && response.url() === `${API_URL}/accounts/integrity`,
  );
}

// formatNumber: Western digits with a thousands separator (1158 → "1,158").
function count(value) {
  return value.toLocaleString("en-US");
}

function isZero(value) {
  return Number(value) === 0;
}

test.describe("with backend", () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    const session = await apiLogin(request);
    await setSession(page, session.access_token, session.user);
  });

  test("the local books: every check سليم + the green banner; the inventory card shows only the differences; إعادة الفحص", async ({
    page,
  }) => {
    const loaded = integrityResponse(page);
    await openAllSidebarGroups(page);
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "فحص السلامة" }).click();
    await expect(page.getByRole("heading", { name: "فحص السلامة" })).toBeVisible();
    const integrity = (await (await loaded).json()).data;
    const failed = integrity.checks.filter((check) => !check.ok).map((check) => `${check.name}: ${JSON.stringify(check.details)}`);
    expect(failed, "GET /accounts/integrity is not ok on the local DB (backend / data problem: report it)").toEqual([]);

    await expect(page.getByRole("alert").filter({ hasText: "كل الفحوصات سليمة ✓" })).toBeVisible();
    await expect(page.locator("main section")).toHaveCount(integrity.checks.length);
    for (const title of CHECK_TITLES) {
      await expect(card(page, title).locator("h2")).toContainText("سليم");
      await expect(card(page, title).locator("h2")).not.toContainText("به مشكلة");
    }

    // INVENTORY_VALUE: only the warehouses with a difference (or "كل المخازن مطابقة ✓") + الإجمالي; the toggle shows all.
    const inventory = integrity.checks.find((check) => check.name === "INVENTORY_VALUE").details;
    const withDifference = inventory.warehouses.filter((warehouse) => !isZero(warehouse.difference));
    const inventoryCard = card(page, INVENTORY_TITLE);
    const rows = inventoryCard.locator("table tbody tr");
    if (withDifference.length === 0) {
      await expect(rows).toHaveCount(2);
      await expect(rows.first()).toContainText("كل المخازن مطابقة ✓");
    } else {
      await expect(rows).toHaveCount(withDifference.length + 1);
      for (const warehouse of withDifference.slice(0, 3)) await expect(inventoryCard).toContainText(warehouse.name);
    }
    await expect(rows.last()).toContainText("الإجمالي");
    await inventoryCard.getByRole("button", { name: `عرض كل المخازن (${count(inventory.warehouses.length)})` }).click();
    await expect(rows).toHaveCount(inventory.warehouses.length + 1);
    await inventoryCard.getByRole("button", { name: `عرض المخازن التي بها فرق فقط (${count(withDifference.length)})` }).click();
    await expect(rows).toHaveCount(Math.max(withDifference.length, 1) + 1);

    // إعادة الفحص: a new request, the result stays on screen meanwhile.
    const again = integrityResponse(page);
    await page.getByRole("button", { name: "إعادة الفحص" }).click();
    expect((await (await again).json()).data.ok).toBe(true);
    await expect(page.getByRole("alert").filter({ hasText: "كل الفحوصات سليمة ✓" })).toBeVisible();
    await expect(page.getByRole("button", { name: "إعادة الفحص" })).toBeEnabled();
  });
});

test("mocked failing answer: the red banner, the problem lists with links, the ltr note, an unknown check", async ({ page }) => {
  await setFakeSession(page);
  const checks = [
    {
      name: "ENTRIES_BALANCED",
      ok: false,
      details: {
        unbalanced: 1,
        entries: [{ id: "je1", code: "JE-2026-000099", totalDebit: "100.00", totalCredit: "100.00", linesDebit: "100.00", linesCredit: "90.00" }],
      },
    },
    { name: "LEDGER_BALANCED", ok: true, details: { totalDebit: "500.00", totalCredit: "500.00", difference: "0.00" } },
    {
      name: "DOCUMENTS_HAVE_ENTRIES",
      ok: false,
      details: {
        documents: 12,
        noEntryOnPurpose: 1,
        problemCount: 1,
        problems: [
          { type: "SI", id: "si1", code: "SI-2026-000009", status: "CANCELLED", problem: "the document is CANCELLED but its entry has no reversal" },
        ],
      },
    },
    {
      name: "PARTY_LINES",
      ok: true,
      // Week 7: + the employee lines and the vehicle lines.
      details: {
        customersLinesWithoutCustomerId: 0,
        suppliersLinesWithoutSupplierId: 0,
        inventoryLinesWithoutWarehouseId: 0,
        employeeLinesWithoutEmployeeId: 0,
        vehicleLinesOnNonExpenseAccounts: 0,
      },
    },
    {
      name: "INVENTORY_VALUE",
      ok: true,
      details: {
        warehouses: [{ warehouseId: "w1", name: "مخزن المعادي", ledger: "100.00", stockValue: "100.00", difference: "0.00" }],
        total: { ledger: "100.00", stockValue: "100.00", difference: "0.00" },
      },
    },
    { name: "NEW_CHECK", ok: false, details: { something: 1 } },
  ];
  await page.route(`${API_URL}/accounts/integrity`, (route) =>
    route.fulfill({ headers: HEADERS, json: { message: "Integrity check done", data: { ok: false, checks } } }),
  );
  await page.goto("/integrity-check");

  await expect(page.getByRole("alert").filter({ hasText: "يوجد 3 فحوصات بها مشكلة — بلّغ الدعم الفني بالتفاصيل" })).toBeVisible();
  await expect(page.locator("main section")).toHaveCount(6);

  const entries = card(page, "كل قيد متوازن");
  await expect(entries.locator("h2")).toContainText("به مشكلة");
  await expect(entries).toContainText("عدد القيود غير المتوازنة:1");
  await expect(entries.getByRole("link", { name: "JE-2026-000099" })).toHaveAttribute("href", "/journal-entries/je1");
  await expect(entries.locator("table tbody tr").first()).toContainText("90.00");

  const documents = card(page, "كل مستند مرحّل له قيد");
  await expect(documents.locator("h2")).toContainText("به مشكلة");
  await expect(documents).toContainText("عدد المستندات المفحوصة:12");
  const problem = documents.locator("li");
  await expect(problem.getByRole("link", { name: "SI-2026-000009" })).toHaveAttribute("href", "/sales-invoices/si1");
  await expect(problem).toContainText("ملغي");
  await expect(problem).toContainText("المستند ليس له قيد صحيح");
  const note = problem.locator("p[dir=ltr]");
  await expect(note).toHaveText("the document is CANCELLED but its entry has no reversal");

  await expect(card(page, "الدفتر كله متوازن").locator("h2")).toContainText("سليم");
  // Week 7: the two new PARTY_LINES numbers have Arabic labels.
  const partyLines = card(page, "كل سطر على العملاء / الموردين / المخزون / الموظفين له طرفه");
  await expect(partyLines).toContainText("سطور سلف وعهد الموظفين بدون موظف");
  await expect(partyLines).toContainText("سطور عليها عربية على حساب مش مصروفات");
  await expect(card(page, INVENTORY_TITLE).locator("table tbody tr").first()).toContainText("كل المخازن مطابقة ✓");

  // A check the frontend does not know: its name (ltr) + the badge, no details.
  const unknown = card(page, "NEW_CHECK");
  await expect(unknown.locator("h2 span[dir=ltr]")).toHaveText("NEW_CHECK");
  await expect(unknown.locator("h2")).toContainText("به مشكلة");
  await expect(unknown.locator("p")).toHaveCount(0);
});
