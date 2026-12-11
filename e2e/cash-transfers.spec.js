// تحويل النقدية (cash transfers, CT, Week 8): the money they move (TEMPORARY testing rule: only the risky part).
// Docs: ../backend/doc/week8/cash-transfers.txt + week8flow.txt (W8-2 … W8-4, §6.1).
//
// Mocked (no backend): the form's lists (a vehicle custody is never offered, «إلى» never lists «من»), the live
// "هيتخصم من" preview in integer cents, the exact POST body, an error under its field, and the buttons by key.
// Real API ("with backend", skipped when it is down): between two EXISTING cash accounts (1101 and another cash leaf
// that is not a vehicle custody; skipped with a message when there is none), on an EXISTING branch, dated 2001
// (TEST_DOC_DATE), notes "e2e-<tag>": post with a fee → the entry («إلى» Dr amount, 5207 Dr fee, «من» Cr amount + fee)
// and the balances' deltas, then cancel → the deltas back to 0. NO account is ever created (codes are never reused).
// afterEach: POSTED → cancelled, DRAFT → deleted (found with ?search=<tag>).
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  getOldestRecord,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  FAKE_USER,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";
import { BRANCH } from "./fake-records";
import { ACCOUNTANT_USER, CORS, mockGet, openMocked } from "./permission-fixtures";

const MAIN_CASH = "acc-1101";
const BANK_CHARGES = "acc-5207";

// Answers one method of <pathname> (the other methods go on to the earlier mocks) and keeps every body sent.
async function mockWrite(page, method, pathname, status, data) {
  const bodies = [];
  await page.route(
    (url) => url.pathname === pathname,
    (route) => {
      if (route.request().method() !== method) return route.fallback();
      bodies.push(route.request().postDataJSON());
      const json = status < 300 ? { message: "ok", data } : data;
      return route.fulfill({ status, headers: CORS, json });
    },
  );
  return bodies;
}

async function optionValues(select) {
  return select.locator("option").evaluateAll((options) => options.map((option) => option.value).filter(Boolean));
}

// The value shown under an InfoItem label of the details card.
function infoValue(page, label) {
  return page.locator("dl > div", { has: page.locator("dt", { hasText: new RegExp(`^${label}$`) }) }).locator("dd");
}

test.describe("mocked", () => {
  test.use({ allowedConsoleErrors: [/status of (400|404)/] });

  const CASH = { id: MAIN_CASH, code: "1101", name: "الخزنة الرئيسية", parentId: "acc-11", isCash: true, balance: "9071.56" };
  const BANK = { id: "bank1", code: "110201", name: "بنك مصر", parentId: "acc-1102", isCash: true, balance: "5000.00" };
  const CUSTODY = { id: "cust1", code: "110601", name: "عهدة عربية ن ص ر 1234", parentId: "acc-1106", isCash: true, balance: "0.00" };

  function transfer(status, extra = {}) {
    return {
      id: "ct9",
      code: "CT-2026-000009",
      transferDate: "2026-12-07T00:00:00.000Z",
      status,
      branchId: BRANCH.id,
      branch: BRANCH,
      fromAccountId: BANK.id,
      fromAccount: { id: BANK.id, code: BANK.code, name: BANK.name },
      toAccountId: MAIN_CASH,
      toAccount: { id: MAIN_CASH, code: "1101", name: CASH.name },
      amount: "500",
      feeAmount: "5",
      reference: null,
      notes: null,
      journalEntry: status === "DRAFT" ? null : { id: "je1", code: "JE-2026-000031" },
      createdDate: "2026-12-07T08:00:00.000Z",
      createdByUser: { id: "u1", username: "admin" },
      ...extra,
    };
  }

  async function openForm(page) {
    await openMocked(page, "/cash-transfers/new", async () => {
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/accounts/cash", [CASH, BANK, CUSTODY]);
    });
    await expect(page.getByRole("heading", { level: 1, name: "تحويل جديد" })).toBeVisible();
  }

  test("form: no vehicle custody, «إلى» never lists «من», the live preview in cents, the exact body", async ({ page }) => {
    await openForm(page);
    const from = page.getByLabel(/^من\*?$/);
    const to = page.getByLabel(/^إلى\*?$/);
    // The custody (parent acc-1106) is in GET /accounts/cash but never offered here (+ the placeholder option).
    await expect(from.locator("option")).toHaveCount(3);
    expect(await optionValues(from)).toEqual([MAIN_CASH, BANK.id]);
    await from.selectOption(BANK.id);
    expect(await optionValues(to)).toEqual([MAIN_CASH]);
    await to.selectOption(MAIN_CASH);
    // Choosing as «من» the account that is «إلى» clears «إلى».
    await from.selectOption(MAIN_CASH);
    await expect(to).toHaveValue("");
    await from.selectOption(BANK.id);
    await to.selectOption(MAIN_CASH);

    // The withdrawal of the story: 500 + a fee of 5 out of the bank (5,000.00 → 4,495.00).
    await page.getByLabel("المبلغ").fill("500");
    await page.getByLabel("رسوم بنكية").fill("5");
    await expect(page.getByText("هيتخصم من «بنك مصر»: 505.00")).toBeVisible();
    await expect(page.getByText("هيدخل «الخزنة الرئيسية»: 500.00")).toBeVisible();
    await expect(page.getByText("بعد الترحيل 4,495.00")).toBeVisible();
    // Cents, not floats: 0.1 + 0.2.
    await page.getByLabel("المبلغ").fill("0.1");
    await page.getByLabel("رسوم بنكية").fill("0.2");
    await expect(page.getByText("هيتخصم من «بنك مصر»: 0.30")).toBeVisible();
    await page.getByLabel("المبلغ").fill("500");
    await page.getByLabel("رسوم بنكية").fill("5");

    const posted = await mockWrite(page, "POST", "/cash-transfers", 201, transfer("DRAFT"));
    await mockGet(page, "/cash-transfers/ct9", transfer("DRAFT"));
    await page.getByLabel("الفرع").selectOption(BRANCH.id);
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page).toHaveURL(/\/cash-transfers\/ct9$/);
    expect(posted).toHaveLength(1);
    // Documented fields only: no empty reference / notes on create, never code / status.
    expect(posted[0]).toEqual({
      transferDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      branchId: BRANCH.id,
      fromAccountId: BANK.id,
      toAccountId: MAIN_CASH,
      amount: 500,
      feeAmount: 5,
    });
    await expect(page.getByText("تم حفظ التحويل CT-2026-000009 كمسودة — راجعه ثم رحّله")).toBeVisible();
  });

  test("a server error lands under its field («إلى» not a cash account) + the client amount check", async ({ page }) => {
    await openForm(page);
    await page.getByLabel("الفرع").selectOption(BRANCH.id);
    await page.getByLabel(/^من\*?$/).selectOption(MAIN_CASH);
    await page.getByLabel(/^إلى\*?$/).selectOption(BANK.id);
    await page.getByLabel("المبلغ").fill("100");

    // Same amount, but the bank became a group meanwhile: BAD_REQUEST toAccountId → "اختار خزنة أو بنك".
    await page.route(
      (url) => url.pathname === "/cash-transfers",
      (route) =>
        route.fulfill({
          status: 400,
          headers: CORS,
          json: { statusCode: 400, message: "x", error: "Bad Request", code: "BAD_REQUEST", field: "toAccountId" },
        }),
    );
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.locator("main p.text-red-600", { hasText: "اختار خزنة أو بنك" })).toBeVisible();

    // Client checks first (nothing sent): an amount of 0.
    await page.getByLabel("المبلغ").fill("0");
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.locator("main p.text-red-600", { hasText: "المبلغ يجب أن يكون أكبر من صفر" })).toBeVisible();
  });

  test("buttons by key: the admin on a DRAFT: تعديل · ترحيل · حذف + what leaves «من»", async ({ page }) => {
    await openMocked(page, "/cash-transfers/ct9", async () => {
      await mockGet(page, "/cash-transfers/ct9", transfer("DRAFT"));
    });
    await expect(page.getByRole("link", { name: "تعديل", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "حذف", exact: true })).toBeVisible();
    await expect(infoValue(page, "اتخصم من «من»")).toHaveText("505.00");
  });

  test("buttons by key: the accountant on a POSTED one: «إلغاء التحويل» + «عرض القيد»", async ({ page }) => {
    await openMocked(
      page,
      "/cash-transfers/ct9",
      async () => {
        await mockGet(page, "/cash-transfers/ct9", transfer("POSTED"));
      },
      ACCOUNTANT_USER,
    );
    await expect(page.getByRole("button", { name: "إلغاء التحويل" })).toBeVisible();
    await expect(page.getByRole("link", { name: "عرض القيد" })).toHaveAttribute(
      "href",
      "/journal-entries?sourceType=CT&sourceCode=CT-2026-000009",
    );
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toHaveCount(0);
  });

  test("buttons by key: a view-only user sees no action and no «تحويل جديد»", async ({ page }) => {
    const viewer = { ...FAKE_USER, role: { id: "r-view", name: "عرض", isSuperAdmin: false }, permissions: ["cash-transfers.view"] };
    await openMocked(
      page,
      "/cash-transfers/ct9",
      async () => {
        await mockGet(page, "/cash-transfers/ct9", transfer("DRAFT"));
        await mockGet(page, "/cash-transfers", { items: [transfer("DRAFT")], meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 } });
      },
      viewer,
    );
    await expect(page.getByRole("heading", { level: 1 })).toContainText("CT-2026-000009");
    await expect(page.getByRole("link", { name: "تعديل", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "حذف", exact: true })).toHaveCount(0);
    await page.goto("/cash-transfers");
    await expect(page.getByRole("heading", { level: 1, name: "تحويل النقدية" })).toBeVisible();
    await expect(page.locator("main table tbody tr")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "تحويل جديد" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "حذف CT-2026-000009" })).toHaveCount(0);
  });
});

test.describe("with backend", () => {
  test.use({ timezoneId: "Africa/Cairo" });

  let token;
  let tag;
  let branch;
  let other; // an existing cash leaf that is not 1101 and not a vehicle custody
  let request;

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-${tag}`;
  const toCents = (value) => Math.round(Number(value) * 100);

  async function apiGet(path) {
    const response = await request.get(`${API_URL}${path}`, { headers: headers() });
    expect(response.ok(), `GET ${path} → ${response.status()}`).toBeTruthy();
    return (await response.json()).data;
  }

  async function balanceCents(accountId) {
    return toCents((await apiGet(`/accounts/${accountId}`)).balance);
  }

  test.beforeEach(async ({ page, request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    request = apiRequest;
    tag = randomTag();
    const session = await apiLogin(apiRequest);
    token = session.access_token;
    // An EXISTING branch, read only (the OLDEST: a newer one could be another spec's tagged branch).
    branch = await getOldestRecord(apiRequest, token, "/branch");
    expect(branch, "no branch in the database: the cash transfer tests need one").toBeTruthy();
    const cash = await apiGet("/accounts/cash");
    other = cash.find((account) => account.id !== MAIN_CASH && account.parentId !== "acc-1106");
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    if (!token || !tag) return;
    const { items } = await apiGet(`/cash-transfers?search=${encodeURIComponent(tagText())}&pageSize=100`);
    for (const item of items ?? []) {
      if (item.status === "POSTED") await request.post(`${API_URL}/cash-transfers/${item.id}/cancel`, { headers: headers() });
      if (item.status === "DRAFT") await request.delete(`${API_URL}/cash-transfers/${item.id}`, { headers: headers() });
    }
    tag = undefined;
  });

  test("1101 → another cash account with a fee: post (to Dr, 5207 Dr, from Cr) + balances, cancel → back", async ({ page }) => {
    test.skip(!other, "no second cash account (1101 is the only cash leaf that is not a vehicle custody): add a bank first");
    await page.goto("/cash-transfers");
    await page.getByRole("link", { name: "تحويل جديد" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "تحويل جديد" })).toBeVisible();

    await page.getByLabel(/^التاريخ\*?$/).fill(typedDate(TEST_DOC_DATE)); // it will be posted: 2001
    await page.getByLabel("الفرع").selectOption(branch.id);
    await page.getByLabel(/^من\*?$/).selectOption(MAIN_CASH);
    await page.getByLabel(/^إلى\*?$/).selectOption(other.id);
    await page.getByLabel("المبلغ").fill("12.34");
    await page.getByLabel("رسوم بنكية").fill("0.66");
    await expect(page.getByText("هيتخصم من «الخزنة الرئيسية»: 13.00")).toBeVisible();
    await page.getByLabel("ملاحظات").fill(`${tagText()} ترحيل وإلغاء`);
    await page.getByRole("button", { name: "حفظ" }).click();

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(/CT-2001-\d{6}/);
    await expect(heading).toContainText("مسودة");
    const code = (await heading.locator("span[dir=ltr]").first().textContent()).trim();

    // Balances before the post (read just before: this spec runs alone on these accounts).
    const before = {
      from: await balanceCents(MAIN_CASH),
      to: await balanceCents(other.id),
      fee: await balanceCents(BANK_CHARGES),
    };

    await page.getByRole("button", { name: "ترحيل" }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل التحويل" });
    await expect(postDialog).toContainText("هيتخصم 13.00 من «الخزنة الرئيسية»");
    await postDialog.getByRole("button", { name: "ترحيل التحويل" }).click();
    await expect(heading).toContainText("مُرحّل");
    await expect(page.getByRole("link", { name: "عرض القيد" })).toBeVisible();

    // The entry: «إلى» Dr 12.34, 5207 Dr 0.66, 1101 Cr 13.00 (sourceType CT).
    const entryLink = infoValue(page, "القيد").getByRole("link");
    await expect(entryLink).toHaveText(/JE-2001-\d{6}/);
    const entries = await apiGet(`/journal-entries?sourceType=CT&sourceCode=${code}&pageSize=10`);
    expect(entries.items).toHaveLength(1);
    const entry = await apiGet(`/journal-entries/${entries.items[0].id}`);
    const lines = entry.lines
      .map((line) => ({ accountId: line.accountId, debit: toCents(line.debit), credit: toCents(line.credit) }))
      .sort((a, b) => a.accountId.localeCompare(b.accountId));
    const expected = [
      { accountId: other.id, debit: 1234, credit: 0 },
      { accountId: BANK_CHARGES, debit: 66, credit: 0 },
      { accountId: MAIN_CASH, debit: 0, credit: 1300 },
    ].sort((a, b) => a.accountId.localeCompare(b.accountId));
    expect(lines).toEqual(expected);

    // The balances moved by exactly that (every one is an ASSET / EXPENSE: + = debit).
    await expect.poll(() => balanceCents(MAIN_CASH)).toBe(before.from - 1300);
    await expect.poll(() => balanceCents(other.id)).toBe(before.to + 1234);
    await expect.poll(() => balanceCents(BANK_CHARGES)).toBe(before.fee + 66);

    // Cancel → the reversal with the same date: the deltas back to 0.
    await page.getByRole("button", { name: "إلغاء التحويل" }).click();
    const cancelDialog = page.getByRole("dialog", { name: "إلغاء التحويل" });
    await cancelDialog.getByRole("button", { name: "إلغاء التحويل" }).click();
    await expect(heading).toContainText("ملغي");
    await expect(page.getByRole("link", { name: "عرض القيود" })).toBeVisible();
    await expect.poll(() => balanceCents(MAIN_CASH)).toBe(before.from);
    await expect.poll(() => balanceCents(other.id)).toBe(before.to);
    await expect.poll(() => balanceCents(BANK_CHARGES)).toBe(before.fee);
    const after = await apiGet(`/journal-entries?sourceType=CT&sourceCode=${code}&pageSize=10`);
    expect(after.items).toHaveLength(2);
  });
});
