// Statements (كشوف الحساب): customer / supplier statement + an account's ledger (ONE component, three routes).
// Docs: ../backend/doc/week4/statements.txt §1–3, week4flow.txt W4-19 … W4-21.
//
// READ ONLY on real data: the permanent e2e customer / supplier, 1101 and a group account. Every number on screen
// must be the SERVER's: each check compares the screen with the answer of the page's own request (captured with
// waitForResponse), so the specs that post / cancel on the same party at the same moment never make it flaky.
// The header balance = GET /customer/:id "balance": compared inside toPass (a post in between → load again).
// The group ledger is 52 مصروفات التشغيل (5201 + the demo 5202), not 11: 11 has thousands of lines on the local DB.
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  getE2eCustomer,
  getE2eSupplier,
  getOldestRecord,
  typedDate,
  API_URL,
  API_DOWN_MESSAGE,
} from "./helpers";

test.use({ timezoneId: "Africa/Cairo" });

// "1234.5" / "-1234.50" → "1,234.50" (the amount without its sign, like formatMoney in BalanceCell).
function money(value) {
  return Math.abs(Number(value)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function bodyRows(page) {
  return page.locator("main table tbody tr");
}

// The value under an InfoItem label (dl > div > dt + dd).
function infoValue(page, label) {
  return page.locator("dl > div", { has: page.locator("dt", { hasText: label }) }).locator("dd");
}

// Waits for the page's GET of a statement (path = "/customer/<id>/statement"; `query` = a text the URL must contain).
function statementResponse(page, path, query = "") {
  return page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url().startsWith(`${API_URL}${path}`) &&
      response.url().includes(query),
  );
}

async function jsonData(response) {
  return (await response.json()).data;
}

// The table = (opening) + one row per line + الإجمالي, each amount from the answer.
async function expectTableMatches(page, statement, { withOpening = false } = {}) {
  const offset = withOpening ? 1 : 0;
  await expect(bodyRows(page)).toHaveCount(statement.lines.length + offset + 1);
  if (withOpening) {
    const opening = bodyRows(page).first();
    await expect(opening).toContainText("رصيد أول المدة");
    await expect(opening.locator("td").nth(6).locator("span[dir=ltr]")).toHaveText(money(statement.openingBalance));
  }
  const total = bodyRows(page).last();
  await expect(total).toContainText("الإجمالي");
  await expect(total.locator("td").nth(4)).toHaveText(money(statement.totalDebit));
  await expect(total.locator("td").nth(5)).toHaveText(money(statement.totalCredit));
  await expect(total.locator("td").nth(6).locator("span[dir=ltr]")).toHaveText(money(statement.closingBalance));
  if (statement.lines.length > 0) {
    // The last line's running balance = the closing balance; its amounts (0 → empty).
    const line = statement.lines.at(-1);
    const row = bodyRows(page).nth(statement.lines.length + offset - 1);
    await expect(row.locator("td").nth(1)).toHaveText(line.entryCode);
    await expect(row.locator("td").nth(4)).toHaveText(Number(line.debit) === 0 ? "" : money(line.debit));
    await expect(row.locator("td").nth(5)).toHaveText(Number(line.credit) === 0 ? "" : money(line.credit));
    await expect(row.locator("td").nth(6).locator("span[dir=ltr]")).toHaveText(money(line.balance));
  }
}

test.describe("with backend", () => {
  let token;
  let request;

  async function apiGet(path) {
    const response = await request.get(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    return (await response.json()).data;
  }

  test.beforeEach(async ({ page, request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    request = apiRequest;
    const session = await apiLogin(apiRequest);
    token = session.access_token;
    await setSession(page, session.access_token, session.user);
  });

  test("customer (from the customers row): balance = GET balance, the totals, links; a من تاريخ adds رصيد أول المدة", async ({
    page,
  }) => {
    const customer = await getE2eCustomer(request, token);
    const path = `/customer/${customer.id}/statement`;

    await page.goto("/customers");
    const loaded = statementResponse(page, path);
    await page.getByRole("link", { name: `كشف حساب ${customer.name}` }).click();
    await expect(page).toHaveURL(new RegExp(`/customers/${customer.id}/statement$`));
    await expect(page.getByRole("heading", { name: `كشف حساب عميل: ${customer.name}` })).toBeVisible();
    let statement = await jsonData(await loaded);
    await expectTableMatches(page, statement);
    await expect(infoValue(page, "الحد الائتماني")).toHaveText(
      Number(statement.customer.creditLimit) > 0 ? money(statement.customer.creditLimit) : "بدون حد",
    );
    await expect(infoValue(page, /^الرصيد الحالي$/).locator("span[dir=ltr]")).toHaveText(money(statement.closingBalance));

    // The closing balance is the customer's balance (another spec may post on it meanwhile: load again until both agree).
    await expect(async () => {
      const reloaded = statementResponse(page, path);
      await page.reload();
      statement = await jsonData(await reloaded);
      expect(statement.closingBalance).toBe((await apiGet(`/customer/${customer.id}`)).balance);
    }).toPass({ timeout: 20_000 });
    await expect(infoValue(page, /^الرصيد الحالي$/).locator("span[dir=ltr]")).toHaveText(money(statement.closingBalance));

    // The links of a line: the entry number → the entry; a document number → its page.
    const documentIndex = statement.lines.findIndex((line) => line.sourceType === "SI");
    if (documentIndex !== -1) {
      const line = statement.lines[documentIndex];
      const row = bodyRows(page).nth(documentIndex);
      await expect(row.getByRole("link", { name: line.sourceCode })).toHaveAttribute("href", `/sales-invoices/${line.sourceId}`);
      await row.getByRole("link", { name: line.entryCode }).click();
      await expect(page).toHaveURL(new RegExp(`/journal-entries/${line.entryId}$`));
      await expect(page.getByRole("heading", { level: 1 })).toContainText(line.entryCode);
      await page.goBack();
    }

    // من تاريخ (the test documents are dated 2001-01-15): the opening balance row + the header item.
    const filtered = statementResponse(page, path, "dateFrom=2001-01-16");
    await page.getByLabel("من تاريخ").fill(typedDate("2001-01-16"));
    statement = await jsonData(await filtered);
    await expectTableMatches(page, statement, { withOpening: true });
    await expect(infoValue(page, /^رصيد أول المدة/).locator("span[dir=ltr]")).toHaveText(money(statement.openingBalance));
    await expect(infoValue(page, "الرصيد في نهاية الفترة").locator("span[dir=ltr]")).toHaveText(
      money(statement.closingBalance),
    );
    await page.getByRole("button", { name: "مسح الفلاتر" }).click();
    await expect(page.getByText("رصيد أول المدة")).toHaveCount(0);
  });

  test("supplier (from the suppliers row): the server's totals, balance = GET /supplier/:id balance", async ({ page }) => {
    const supplier = await getE2eSupplier(request, token);
    const path = `/supplier/${supplier.id}/statement`;

    await page.goto("/suppliers");
    const loaded = statementResponse(page, path);
    await page.getByRole("link", { name: `كشف حساب ${supplier.name}` }).click();
    await expect(page.getByRole("heading", { name: `كشف حساب مورد: ${supplier.name}` })).toBeVisible();
    let statement = await jsonData(await loaded);
    await expectTableMatches(page, statement);
    await expect(page.getByText("الحد الائتماني")).toHaveCount(0);

    await expect(async () => {
      const reloaded = statementResponse(page, path);
      await page.reload();
      statement = await jsonData(await reloaded);
      expect(statement.closingBalance).toBe((await apiGet(`/supplier/${supplier.id}`)).balance);
    }).toPass({ timeout: 20_000 });
    await expect(infoValue(page, /^الرصيد الحالي$/).locator("span[dir=ltr]")).toHaveText(money(statement.closingBalance));

    const documentIndex = statement.lines.findIndex((line) => line.sourceType === "PI");
    if (documentIndex !== -1) {
      const line = statement.lines[documentIndex];
      await expect(bodyRows(page).nth(documentIndex).getByRole("link", { name: line.sourceCode })).toHaveAttribute(
        "href",
        `/purchase-invoices/${line.sourceId}`,
      );
    }
  });

  test("1101 ledger: type + balance side, MANUAL lines = قيد يدوي, the الفرع filter reloads", async ({ page }) => {
    const path = "/accounts/acc-1101/ledger";
    const loaded = statementResponse(page, path);
    await page.goto("/accounts/acc-1101/ledger");
    await expect(page.getByRole("heading", { name: "كشف حساب: الخزنة الرئيسية" })).toBeVisible();
    let statement = await jsonData(await loaded);
    await expectTableMatches(page, statement);
    await expect(infoValue(page, "نوع الحساب")).toHaveText("أصول");
    const balance = infoValue(page, /^الرصيد الحالي$/);
    await expect(balance.locator("span[dir=ltr]")).toHaveText(money(statement.closingBalance));
    if (Number(statement.closingBalance) !== 0) {
      await expect(balance.getByText(Number(statement.closingBalance) > 0 ? "مدين" : "دائن", { exact: true })).toBeVisible();
    }
    const manualIndex = statement.lines.findIndex((line) => line.sourceType === "MANUAL");
    if (manualIndex !== -1) await expect(bodyRows(page).nth(manualIndex).locator("td").nth(2)).toHaveText("قيد يدوي");

    // الفرع: an existing branch (read only) → only its lines.
    const branch = await getOldestRecord(request, token, "/branch");
    const filtered = statementResponse(page, path, `branchId=${branch.id}`);
    await page.getByLabel("الفرع").selectOption(branch.id);
    statement = await jsonData(await filtered);
    if (statement.lines.length === 0) await expect(page.getByText("لا توجد حركات")).toBeVisible();
    else await expectTableMatches(page, statement);
    await expect(page.getByRole("button", { name: "مسح الفلاتر" })).toBeVisible();
  });

  test("a GROUP ledger (52 مصروفات التشغيل): the group note + «حساب <code>» under each line", async ({ page }) => {
    const path = "/accounts/acc-52/ledger";
    const loaded = statementResponse(page, path);
    await page.goto("/accounts");
    await page.getByRole("link", { name: "كشف حساب مصروفات التشغيل" }).click();
    await expect(page.getByRole("heading", { name: "كشف حساب: مصروفات التشغيل" })).toBeVisible();
    const statement = await jsonData(await loaded);
    await expect(infoValue(page, "نوع الحساب")).toContainText("مصروفات");
    await expect(infoValue(page, "نوع الحساب")).toContainText("حساب رئيسي — يجمع حركات الحسابات تحته");
    if (statement.lines.length === 0) {
      await expect(page.getByText("لا توجد حركات", { exact: true })).toBeVisible();
      return;
    }
    await expectTableMatches(page, statement);
    for (const [index, line] of statement.lines.slice(0, 5).entries()) {
      await expect(bodyRows(page).nth(index).locator("td").nth(3)).toContainText(`حساب ${line.accountCode}`);
    }
  });

  test.describe("not found", () => {
    test.use({ allowedConsoleErrors: [/status of 404/] });

    test("a missing customer / account → the not-found state with the way back", async ({ page }) => {
      await page.goto("/customers/missing-e2e-id/statement");
      await expect(page.getByText("العميل غير موجود أو محذوف")).toBeVisible();
      await page.getByRole("link", { name: "العودة إلى العملاء" }).click();
      await expect(page).toHaveURL(/\/customers$/);

      await page.goto("/accounts/missing-e2e-id/ledger");
      await expect(page.getByText("الحساب غير موجود أو محذوف")).toBeVisible();
      await expect(page.getByRole("link", { name: "العودة إلى دليل الحسابات" })).toBeVisible();
    });
  });
});
