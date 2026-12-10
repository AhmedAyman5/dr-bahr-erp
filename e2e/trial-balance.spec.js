// Trial balance (ميزان المراجعة, /trial-balance). Docs: ../backend/doc/week4/statements.txt §4, week4flow.txt W4-22.
// Read only on real data: every check compares the screen with the answer of the page's own request (other specs
// post / cancel at the same time, so the numbers move between two requests). One MOCKED answer for "not balanced".
import { test, expect, setSession, setFakeSession, isApiUp, apiLogin, typedDate, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { openAllSidebarGroups } from "./session-helpers";

const HEADERS = { "Access-Control-Allow-Origin": "*" };

test.use({ timezoneId: "Africa/Cairo" });

function money(value) {
  return Math.abs(Number(value)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function bodyRows(page) {
  return page.locator("main table tbody tr");
}

function trialBalanceResponse(page, query = "") {
  return page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      response.url().startsWith(`${API_URL}/accounts/trial-balance`) &&
      response.url().includes(query),
  );
}

// One row per account + الإجمالي with the server's 4 totals; an amount of 0 is empty.
async function expectTableMatches(page, trialBalance) {
  await expect(bodyRows(page)).toHaveCount(trialBalance.accounts.length + 1);
  const total = bodyRows(page).last();
  await expect(total.locator("td").nth(0)).toHaveText("الإجمالي");
  const keys = ["debit", "credit", "balanceDebit", "balanceCredit"];
  for (const [index, key] of keys.entries()) {
    await expect(total.locator("td").nth(index + 1)).toHaveText(money(trialBalance.totals[key]));
  }
  const first = trialBalance.accounts[0];
  const row = bodyRows(page).first();
  await expect(row.getByRole("link", { name: `${first.code} — ${first.name}` })).toBeVisible();
  for (const [index, key] of keys.entries()) {
    await expect(row.locator("td").nth(index + 1)).toHaveText(Number(first[key]) === 0 ? "" : money(first[key]));
  }
}

test.describe("with backend", () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    const session = await apiLogin(request);
    await setSession(page, session.access_token, session.user);
  });

  test("balanced: green alert + the server's totals; includeZero adds the accounts without lines; حتى تاريخ reloads; a link opens the ledger", async ({
    page,
  }) => {
    const loaded = trialBalanceResponse(page);
    await openAllSidebarGroups(page);
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "ميزان المراجعة" }).click();
    await expect(page.getByRole("heading", { name: "ميزان المراجعة" })).toBeVisible();
    const trialBalance = (await (await loaded).json()).data;
    expect(trialBalance.balanced, "the local books are not balanced: a backend / data problem").toBe(true);
    await expect(page.getByRole("alert").filter({ hasText: "الميزان متوازن ✓" })).toContainText(
      `مجموع الأرصدة ${money(trialBalance.totals.balanceDebit)} مدين = ${money(trialBalance.totals.balanceCredit)} دائن`,
    );
    await expectTableMatches(page, trialBalance);

    // includeZero: every active leaf, also those with no line (e.g. 1102 البنك or a demo account).
    const withZero = trialBalanceResponse(page, "includeZero=true");
    await page.getByLabel("إظهار الحسابات بدون حركة").check();
    const all = (await (await withZero).json()).data;
    await expectTableMatches(page, all);
    const shownCodes = new Set(trialBalance.accounts.map((account) => account.code));
    const noLines = all.accounts.find((account) => !shownCodes.has(account.code));
    if (noLines) {
      const row = bodyRows(page).filter({ has: page.getByRole("link", { name: `${noLines.code} — ${noLines.name}` }) });
      await expect(row).toHaveCount(1);
      for (const index of [1, 2, 3, 4]) await expect(row.locator("td").nth(index)).toHaveText("");
    }
    await page.getByLabel("إظهار الحسابات بدون حركة").uncheck();

    // حتى تاريخ: a half-typed date sends nothing; a full one reloads with dateTo.
    const dated = trialBalanceResponse(page, "dateTo=2001-01-15");
    await page.getByLabel("حتى تاريخ").fill(typedDate("2001-01-15"));
    const until = (await (await dated).json()).data;
    expect(until.dateTo).toContain("2001-01-15");
    if (until.accounts.length === 0) await expect(page.getByText("لا توجد أرصدة حتى هذا التاريخ")).toBeVisible();
    else await expectTableMatches(page, until);
    await page.getByRole("button", { name: "مسح الفلاتر" }).click();
    await expect(page.getByLabel("حتى تاريخ")).toHaveValue("");

    // The account name → its ledger.
    await page.getByRole("link", { name: "1101 — الخزنة الرئيسية" }).click();
    await expect(page).toHaveURL(/\/accounts\/acc-1101\/ledger$/);
    await expect(page.getByRole("heading", { name: "كشف حساب: الخزنة الرئيسية" })).toBeVisible();
  });
});

test("mocked: not balanced → the red alert with the link to فحص السلامة", async ({ page }) => {
  await setFakeSession(page);
  const totals = { debit: "100.00", credit: "90.00", balanceDebit: "100.00", balanceCredit: "90.00" };
  await page.route(
    (url) => url.href.startsWith(`${API_URL}/accounts/trial-balance`),
    (route) =>
      route.fulfill({
        headers: HEADERS,
        json: {
          message: "ok",
          data: {
            dateTo: null,
            accounts: [
              { accountId: "acc-1101", code: "1101", name: "الخزنة الرئيسية", type: "ASSET", debit: "100.00", credit: "0.00", balanceDebit: "100.00", balanceCredit: "0.00" },
              { accountId: "acc-3101", code: "3101", name: "رأس المال", type: "EQUITY", debit: "0.00", credit: "90.00", balanceDebit: "0.00", balanceCredit: "90.00" },
            ],
            totals,
            balanced: false,
          },
        },
      }),
  );
  await page.route(
    (url) => url.href.startsWith(`${API_URL}/accounts/integrity`),
    (route) => route.fulfill({ headers: HEADERS, json: { message: "ok", data: { ok: true, checks: [] } } }),
  );
  // The print header (company block) reads GET /settings: the fake token would get a 401 from the real API.
  await page.route(
    (url) => url.href === `${API_URL}/settings`,
    (route) => route.fulfill({ headers: HEADERS, json: { message: "ok", data: { id: "company", companyName: "" } } }),
  );
  await page.goto("/trial-balance");
  const alert = page.getByRole("alert").filter({ hasText: "الميزان غير متوازن: بلّغ الدعم الفني." });
  await expect(alert).toBeVisible();
  await expect(bodyRows(page)).toHaveCount(3);
  await expect(bodyRows(page).nth(1).locator("td").nth(2)).toHaveText("90.00");
  await expect(bodyRows(page).nth(1).locator("td").nth(1)).toHaveText("");
  await alert.getByRole("link", { name: "فتح فحص السلامة" }).click();
  await expect(page).toHaveURL(/\/integrity-check$/);
});
