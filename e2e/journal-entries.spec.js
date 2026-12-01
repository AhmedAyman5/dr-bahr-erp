// Manual journal entries (القيود اليومية — قيد يدوي): the money math of the form and the state machine
// (TEMPORARY testing rule: only the risky part). Docs: ../backend/doc/week4/journal-entries.txt + week4flow.txt
// (W4-4 … W4-6, §6.1).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down. Every entry a test makes is
// dated 2001 (TEST_DOC_DATE: JE-2001-… numbers, at the END of the list) and its description contains "e2e-<tag>".
// Whatever a test posts it cancels (the reversing entry makes the net 0 on every account and on the PERMANENT test
// customer, whose balance the leftover check compares). afterEach: POSTED → cancelled, DRAFT → deleted.
// Journal entries themselves are not snapshotted by the leftover check (by design).
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  createByApi,
  getE2eCustomer,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";

const CODE_PATTERN = /JE-\d{4}-\d{6}/;

test.use({ timezoneId: "Africa/Cairo" });

// Today as "DD/MM/YYYY" (the tests run in the Cairo time zone).
function typedToday() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

// The red error text under a form field.
function fieldError(page, text) {
  return page.locator("main p.text-red-600", { hasText: text });
}

function bodyRows(page) {
  return page.locator("main table tbody tr");
}

function accountBox(page, row) {
  return page.getByRole("combobox", { name: `الحساب — السطر ${row}` });
}

// Chooses a leaf account on a row by its code ("1101").
async function chooseAccount(page, row, code) {
  await accountBox(page, row).fill(code);
  await page.getByRole("listbox").getByRole("option", { name: new RegExp(`^${code} — `) }).click();
}

// The header "البيان"* (its label has the required star; the rows have "البيان — السطر N").
function descriptionInput(page) {
  return page.getByPlaceholder("مثال: رأس المال");
}

function amountInput(page, side, row) {
  return page.getByLabel(`${side} — السطر ${row}`);
}

function totalsBar(page) {
  return page.getByTestId("entry-totals");
}

async function headingCode(page) {
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toContainText(CODE_PATTERN);
  return (await heading.locator("span[dir=ltr]").first().textContent()).trim();
}

test.describe("with backend", () => {
  let token;
  let tag;
  let session;

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-${tag}`;

  async function customerBalance(request, customerId) {
    const response = await request.get(`${API_URL}/customer/${customerId}`, { headers: headers() });
    return (await response.json()).data.balance;
  }

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    token = session.access_token;
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    const response = await request.get(`${API_URL}/journal-entries`, {
      headers: headers(),
      params: { sourceType: "MANUAL", search: tagText(), pageSize: 100 },
    });
    for (const entry of (await response.json()).data?.items ?? []) {
      if (entry.status === "POSTED" && !entry.isReversal) {
        await request.post(`${API_URL}/journal-entries/${entry.id}/cancel`, { headers: headers() });
      }
      if (entry.status === "DRAFT") await request.delete(`${API_URL}/journal-entries/${entry.id}`, { headers: headers() });
    }
    tag = undefined;
  });

  test("new form: 2 rows, live totals in cents (الفرق 0.10 blocks saving), one side per line", async ({ page }) => {
    let posts = 0;
    page.on("request", (req) => {
      if (req.url() === `${API_URL}/journal-entries` && req.method() === "POST") posts += 1;
    });
    await page.goto("/journal-entries");
    await page.getByRole("link", { name: "قيد يدوي جديد" }).click();
    await expect(page.getByRole("heading", { name: "قيد يدوي جديد" })).toBeVisible();
    await expect(page.getByLabel("تاريخ القيد")).toHaveValue(typedToday());
    await expect(page.getByRole("combobox", { name: /^الحساب — السطر/ })).toHaveCount(2);
    // Two rows → each has its delete button (hidden only on the last row left).
    await expect(page.getByRole("button", { name: "حذف السطر" })).toHaveCount(2);
    await expect(totalsBar(page)).toContainText("—");

    await descriptionInput(page).fill(`قيد غير متوازن ${tagText()}`);
    await chooseAccount(page, 1, "1101");
    await amountInput(page, "مدين", 1).fill("250.10");
    await chooseAccount(page, 2, "5201");
    await amountInput(page, "دائن", 2).fill("250");
    await expect(totalsBar(page)).toContainText("إجمالي المدين: 250.10");
    await expect(totalsBar(page)).toContainText("إجمالي الدائن: 250.00");
    await expect(totalsBar(page)).toContainText("غير متوازن: الفرق 0.10");

    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "القيد غير متوازن: مجموع المدين لا يساوي مجموع الدائن" })).toBeVisible();
    expect(posts).toBe(0);

    // 0.1 + 0.2 style sums stay exact: 250.10 = 250.10.
    await amountInput(page, "دائن", 2).fill("250.10");
    await expect(totalsBar(page)).toContainText("متوازن ✓");
    await expect(totalsBar(page)).not.toContainText("غير متوازن");
    await expect(page.getByRole("alert").filter({ hasText: "القيد غير متوازن" })).toHaveCount(0);

    // A credit typed on the debit row clears its debit (a line is a debit OR a credit).
    await amountInput(page, "دائن", 1).fill("5");
    await expect(amountInput(page, "مدين", 1)).toHaveValue("");
    await expect(totalsBar(page)).toContainText("إجمالي المدين: 0.00");
    expect(posts).toBe(0);
  });

  test("1103 العملاء shows العميل* (required); another account removes it", async ({ page, request }) => {
    const customer = await getE2eCustomer(request, token);
    let posts = 0;
    page.on("request", (req) => {
      if (req.url() === `${API_URL}/journal-entries` && req.method() === "POST") posts += 1;
    });
    await page.goto("/journal-entries/new");
    await expect(page.getByRole("heading", { name: "قيد يدوي جديد" })).toBeVisible();
    await descriptionInput(page).fill(`قيد عميل ${tagText()}`);
    await expect(page.getByRole("combobox", { name: /العميل/ })).toHaveCount(0);
    await chooseAccount(page, 1, "1103");
    const customerBox = page.getByRole("combobox", { name: /العميل/ });
    await expect(customerBox).toBeVisible();
    await amountInput(page, "مدين", 1).fill("100");
    await chooseAccount(page, 2, "1101");
    await amountInput(page, "دائن", 2).fill("100");

    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(fieldError(page, "اختر العميل")).toBeVisible();
    await expect(page.getByRole("alert").first()).toContainText("راجع الحقول المحددة باللون الأحمر");
    expect(posts).toBe(0);

    // Choosing the customer clears its error; another account on the row removes the picker.
    await customerBox.fill(customer.name);
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(customer.name) }).click();
    await expect(fieldError(page, "اختر العميل")).toHaveCount(0);
    await chooseAccount(page, 1, "5201");
    await expect(page.getByRole("combobox", { name: /العميل/ })).toHaveCount(0);
  });

  test("save DRAFT (with a customer line) → edit → post → cancel → the reversing entry", async ({ page, request }) => {
    const customer = await getE2eCustomer(request, token);
    const balanceBefore = await customerBalance(request, customer.id);
    const description = `قيد اختبار ${tagText()}`;

    await page.goto("/journal-entries/new");
    await page.getByLabel("تاريخ القيد").fill(typedDate(TEST_DOC_DATE)); // it will be posted: 2001
    await descriptionInput(page).fill(description);
    await chooseAccount(page, 1, "5201");
    await amountInput(page, "مدين", 1).fill("200");
    await page.getByLabel("البيان — السطر 1").fill("مصروف اختبار");
    await chooseAccount(page, 2, "1101");
    await amountInput(page, "دائن", 2).fill("300");
    await page.getByRole("button", { name: "إضافة سطر" }).click();
    await chooseAccount(page, 3, "1103");
    await page.getByRole("combobox", { name: /العميل/ }).fill(customer.name);
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(customer.name) }).click();
    await amountInput(page, "مدين", 3).fill("100");
    await expect(totalsBar(page)).toContainText("متوازن ✓");

    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/journal-entries` && req.method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    expect((await sent).postDataJSON()).toEqual({
      entryDate: TEST_DOC_DATE,
      description,
      lines: [
        { accountId: "acc-5201", debit: 200, description: "مصروف اختبار" },
        { accountId: "acc-1101", credit: 300 },
        { accountId: "acc-1103", debit: 100, customerId: customer.id },
      ],
    });

    // Details: DRAFT + the message + the lines.
    await expect(page).toHaveURL(/\/journal-entries\/[^/]+$/);
    const code = await headingCode(page);
    expect(code).toMatch(/^JE-2001-/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
    await expect(page.getByRole("alert").filter({ hasText: `تم حفظ القيد ${code} كمسودة — راجعه ثم رحّله` })).toBeVisible();
    await expect(bodyRows(page)).toHaveCount(4); // 3 lines + الإجمالي
    await expect(bodyRows(page).nth(2)).toContainText(`العميل: ${customer.name}`);

    // Edit: another description + an amount on both sides; the FULL lines are sent.
    await page.getByRole("link", { name: "تعديل" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`تعديل القيد ${code}`);
    await expect(totalsBar(page)).toContainText("متوازن ✓");
    await descriptionInput(page).fill(`${description} معدل`);
    await amountInput(page, "مدين", 1).fill("250");
    await expect(totalsBar(page)).toContainText("غير متوازن: الفرق 50.00");
    await amountInput(page, "دائن", 2).fill("350");
    await expect(totalsBar(page)).toContainText("متوازن ✓");
    const patched = page.waitForRequest((req) => req.url().startsWith(`${API_URL}/journal-entries/`) && req.method() === "PATCH");
    await page.getByRole("button", { name: "حفظ" }).click();
    expect((await patched).postDataJSON()).toEqual({
      entryDate: TEST_DOC_DATE,
      description: `${description} معدل`,
      branchId: null,
      lines: [
        { accountId: "acc-5201", debit: 250, description: "مصروف اختبار" },
        { accountId: "acc-1101", credit: 350 },
        { accountId: "acc-1103", debit: 100, customerId: customer.id },
      ],
    });
    await expect(page.getByRole("alert").filter({ hasText: `تم حفظ تعديلات القيد ${code}` })).toBeVisible();
    await expect(bodyRows(page).nth(3)).toContainText("350.00"); // the server's totals

    // ترحيل → POSTED.
    await page.getByRole("button", { name: "ترحيل", exact: true }).click();
    await page.getByRole("dialog", { name: "ترحيل القيد" }).getByRole("button", { name: "ترحيل القيد" }).click();
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText("مُرحّل");
    await expect(page.getByRole("link", { name: "تعديل" })).toHaveCount(0);

    // إلغاء القيد → CANCELLED + the link to the reversing entry.
    await page.getByRole("button", { name: "إلغاء القيد" }).click();
    await page.getByRole("dialog", { name: "إلغاء القيد" }).getByRole("button", { name: "إلغاء القيد" }).click();
    await expect(heading).toContainText("ملغي");
    const reversalLink = page.getByRole("link", { name: CODE_PATTERN }).filter({ hasNotText: code });
    await expect(reversalLink).toHaveCount(1);
    const reversalCode = (await reversalLink.textContent()).trim();
    await reversalLink.click();

    // The reversing entry: badge, same lines with debit ↔ credit, a link back, no actions.
    await expect(heading).toContainText(reversalCode);
    await expect(heading).toContainText("قيد عكسي");
    await expect(heading).toContainText("مُرحّل");
    const firstRow = bodyRows(page).nth(0);
    await expect(firstRow).toContainText("5201");
    await expect(firstRow.locator("td").nth(3)).toHaveText(""); // مدين empty
    await expect(firstRow.locator("td").nth(4)).toContainText("250.00"); // now a credit
    const secondRow = bodyRows(page).nth(1);
    await expect(secondRow).toContainText("1101");
    await expect(secondRow.locator("td").nth(3)).toContainText("350.00"); // now a debit
    await expect(page.getByRole("link", { name: code })).toBeVisible();
    await expect(page.getByRole("button", { name: "إلغاء القيد" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "ترحيل", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "تعديل" })).toHaveCount(0);

    // Original + reversal = 0 on the permanent customer.
    expect(await customerBalance(request, customer.id)).toBe(balanceBefore);
  });

  test("a DRAFT is deleted → the list with the message", async ({ page, request }) => {
    const entry = await createByApi(request, token, "/journal-entries", {
      entryDate: TEST_DOC_DATE,
      description: `مسودة للحذف ${tagText()}`,
      lines: [
        { accountId: "acc-5201", debit: 10 },
        { accountId: "acc-1101", credit: 10 },
      ],
    });
    await page.goto(`/journal-entries/${entry.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مسودة");
    await page.getByRole("button", { name: "حذف", exact: true }).click();
    await page.getByRole("dialog", { name: "حذف القيد" }).getByRole("button", { name: "حذف القيد" }).click();
    await expect(page).toHaveURL(/\/journal-entries$/);
    await expect(page.getByRole("alert").filter({ hasText: `تم حذف القيد ${entry.code}` })).toBeVisible();
  });
});
