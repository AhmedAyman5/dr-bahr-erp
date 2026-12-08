// Receipt / payment vouchers (سندات القبض / سندات الصرف): the money and the state machine (TEMPORARY testing rule:
// only the risky part). Docs: ../backend/doc/week4/vouchers.txt + week4flow.txt (W4-7 … W4-12, §6.3).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down. Every voucher a test posts is
// dated 2001 (TEST_DOC_DATE: RV-2001-… / PV-2001-…) and its notes contain "e2e-<tag>"; it uses the PERMANENT test
// customer and an EXISTING branch (read only), cash box 1101. Whatever a test posts it cancels (the reversal makes
// the net 0 on every account and on the customer's balance, which the leftover check compares).
// afterEach: POSTED → cancelled, DRAFT → deleted (found with ?search=<tag>). The leftover check allows a NEW voucher
// only POSTED / CANCELLED with "e2e-" in its notes or reference (a DRAFT left behind is reported).
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  createByApi,
  getE2eCustomer,
  getE2eSupplier,
  getOldestRecord,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";

const VOUCHER_PATHS = ["/receipt-vouchers", "/payment-vouchers"];
const MAIN_CASH = "acc-1101";

test.use({ timezoneId: "Africa/Cairo" });

// Today as "DD/MM/YYYY" (the tests run in the Cairo time zone).
function typedToday() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

// 12345 cents → "123.45" (the amount without its sign, like BalanceCell / formatMoney).
function money(cents) {
  return (Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function toCents(value) {
  return Math.round(Number(value) * 100);
}

async function headingCode(page, pattern) {
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toContainText(pattern);
  return (await heading.locator("span[dir=ltr]").first().textContent()).trim();
}

async function chooseOption(page, combobox, text) {
  await combobox.fill(text);
  await page.getByRole("listbox").getByRole("option", { name: new RegExp(text) }).first().click();
}

// The value shown under an InfoItem label of the details card.
function infoValue(page, label) {
  return page.locator("dl > div", { has: page.locator("dt", { hasText: new RegExp(`^${label}$`) }) }).locator("dd");
}

test.describe("with backend", () => {
  let token;
  let tag;
  let branch;
  let request; // the API request fixture of the running test (set in beforeEach)

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-${tag}`;

  async function apiGet(path) {
    const response = await request.get(`${API_URL}${path}`, { headers: headers() });
    return (await response.json()).data;
  }

  async function customerBalance(customerId) {
    return (await apiGet(`/customer/${customerId}`)).balance;
  }

  test.beforeEach(async ({ page, request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    request = apiRequest;
    tag = randomTag();
    const session = await apiLogin(apiRequest);
    token = session.access_token;
    // An EXISTING branch, read only (never created / deleted here).
    // The OLDEST branch: [0] could be another spec's tagged branch, deleted in the middle of this test.
    branch = await getOldestRecord(apiRequest, token, "/branch");
    expect(branch, "no branch in the database: the voucher tests need one").toBeTruthy();
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    if (!token || !tag) return;
    for (const path of VOUCHER_PATHS) {
      const { items } = await apiGet(`${path}?search=${encodeURIComponent(tagText())}&pageSize=100`);
      for (const voucher of items ?? []) {
        if (voucher.status === "POSTED") await request.post(`${API_URL}${path}/${voucher.id}/cancel`, { headers: headers() });
        if (voucher.status === "DRAFT") await request.delete(`${API_URL}${path}/${voucher.id}`, { headers: headers() });
      }
    }
    tag = undefined;
  });

  test("receipt from a customer: branch cash default, balance preview, DRAFT → edit → post (1101 Dr / 1103 Cr) → cancel", async ({
    page,
  }) => {
    const customer = await getE2eCustomer(request, token);
    const beforeCents = toCents(await customerBalance(customer.id));

    await page.goto("/receipt-vouchers");
    await page.getByRole("link", { name: "سند قبض جديد" }).click();
    await expect(page.getByRole("heading", { name: "سند قبض جديد" })).toBeVisible();
    await expect(page.getByLabel("تاريخ السند")).toHaveValue(typedToday());
    await expect(page.getByRole("radio", { name: /عميل/ })).toBeChecked();

    // The cash box follows the branch: its cashAccountId, else 1101 — with the hint "خزنة الفرع".
    await page.getByLabel("الفرع").selectOption(branch.id);
    await expect(page.getByLabel("الخزنة / البنك")).toHaveValue(branch.cashAccountId ?? MAIN_CASH);
    await expect(page.getByText("خزنة الفرع", { exact: true })).toBeVisible();
    if (branch.cashAccountId && branch.cashAccountId !== MAIN_CASH) {
      await page.getByLabel("الخزنة / البنك").selectOption(MAIN_CASH);
    }

    await page.getByLabel("تاريخ السند").fill(typedDate(TEST_DOC_DATE)); // it will be posted: 2001
    await chooseOption(page, page.getByRole("combobox", { name: /العميل/ }), customer.name);

    // Balance preview: current → after (a receipt lowers a customer's balance), in cents.
    const preview = page.getByTestId("party-balance-preview");
    await expect(preview).toContainText("الرصيد الحالي");
    await expect(preview).toContainText(money(beforeCents));
    await expect(preview).not.toContainText("الرصيد بعد السند");
    await page.getByLabel("المبلغ").fill("150.10");
    await expect(preview).toContainText("الرصيد بعد السند");
    await expect(preview).toContainText(money(beforeCents - 15010));
    await page.getByLabel("المبلغ").fill("1.234");
    await expect(preview).not.toContainText("الرصيد بعد السند");

    await page.getByLabel("المبلغ").fill("150.10");
    await page.getByLabel("رقم الإيصال / التحويل").fill(`REF-${tag}`);
    await page.getByLabel("البيان").fill(`سند اختبار ${tagText()}`);
    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/receipt-vouchers` && req.method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const body = (await sent).postDataJSON();
    expect(body).toEqual({
      voucherDate: TEST_DOC_DATE,
      branchId: branch.id,
      cashAccountId: MAIN_CASH,
      partyType: "CUSTOMER",
      customerId: customer.id,
      amount: 150.1,
      reference: `REF-${tag}`,
      notes: `سند اختبار ${tagText()}`,
    });
    const code = await headingCode(page, /RV-2001-\d{6}/);
    await expect(page.getByText(`تم حفظ سند قبض ${code} كمسودة — راجعه ثم رحّله`)).toBeVisible();
    await expect(infoValue(page, "القيد")).toHaveText("يُنشأ عند الترحيل");
    await expect(page.getByRole("link", { name: "عرض القيد" })).toHaveCount(0);

    // Edit the amount (PATCH sends ONLY the customer as the party).
    await page.getByRole("link", { name: "تعديل" }).click();
    await expect(page.getByRole("heading", { name: new RegExp(`تعديل سند قبض ${code}`) })).toBeVisible();
    await page.getByLabel("المبلغ").fill("200");
    const patched = page.waitForRequest((req) => req.url().includes("/receipt-vouchers/") && req.method() === "PATCH");
    await page.getByRole("button", { name: "حفظ" }).click();
    const patchBody = (await patched).postDataJSON();
    expect(patchBody.amount).toBe(200);
    expect(patchBody).not.toHaveProperty("supplierId");
    expect(patchBody).not.toHaveProperty("accountId");
    await expect(page.getByText(`تم حفظ تعديلات سند قبض ${code}`)).toBeVisible();
    await expect(infoValue(page, "المبلغ")).toHaveText("200.00");

    // Post: the confirm names the cash box and the customer.
    await page.getByRole("button", { name: "ترحيل" }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل سند قبض" });
    await expect(postDialog).toContainText("سيدخل 200.00 إلى «الخزنة الرئيسية»");
    await expect(postDialog).toContainText(`ويقل رصيد «${customer.name}» بنفس المبلغ.`);
    await postDialog.getByRole("button", { name: "ترحيل سند قبض" }).click();
    await expect(page.getByText(`تم ترحيل سند قبض ${code}`)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مُرحّل");
    await expect(page.getByRole("link", { name: "عرض القيد" })).toBeVisible();
    await expect.poll(async () => toCents(await customerBalance(customer.id))).toBe(beforeCents - 20000);
    await expect(infoValue(page, "رصيد العميل الآن")).toContainText(money(beforeCents - 20000));

    // The entry: 1101 debit 200 / 1103 credit 200 with the customer.
    const entryLink = infoValue(page, "القيد").getByRole("link");
    await expect(entryLink).toHaveText(/JE-2001-\d{6}/);
    await entryLink.click();
    await expect(page).toHaveURL(/\/journal-entries\/[^/]+$/);
    const entryId = page.url().split("/").pop();
    const entry = await apiGet(`/journal-entries/${entryId}`);
    expect(entry.sourceType).toBe("RV");
    expect(entry.sourceCode).toBe(code);
    const lines = entry.lines.map((line) => ({
      accountId: line.accountId,
      debit: Number(line.debit),
      credit: Number(line.credit),
      customerId: line.customerId ?? null,
    }));
    expect(lines).toEqual([
      { accountId: MAIN_CASH, debit: 200, credit: 0, customerId: null },
      { accountId: "acc-1103", debit: 0, credit: 200, customerId: customer.id },
    ]);

    // Cancel → CANCELLED, the balance back.
    await page.goBack();
    await page.getByRole("button", { name: "إلغاء سند قبض" }).click();
    const cancelDialog = page.getByRole("dialog", { name: "إلغاء سند قبض" });
    await expect(cancelDialog).toContainText("سيتم إلغاء سند قبض وعكس قيده بنفس التاريخ.");
    await cancelDialog.getByRole("button", { name: "إلغاء سند قبض" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("ملغي");
    await expect(page.getByRole("link", { name: "عرض القيود" })).toBeVisible();
    await expect.poll(async () => toCents(await customerBalance(customer.id))).toBe(beforeCents);
  });

  test("payment on an account (5201): refused accounts hidden, post (5201 Dr / 1101 Cr) → cancel", async ({ page }) => {
    await page.goto("/payment-vouchers/new");
    await expect(page.getByRole("heading", { name: "سند صرف جديد" })).toBeVisible();
    await expect(page.getByRole("radio", { name: /مورد/ })).toBeChecked();
    await page.getByRole("radio", { name: /حساب آخر/ }).check();
    await page.getByLabel("تاريخ السند").fill(typedDate(TEST_DOC_DATE));
    await page.getByLabel("الفرع").selectOption(branch.id);
    await page.getByLabel("الخزنة / البنك").selectOption(MAIN_CASH);

    // 1103 / 2101 / 1104 and the chosen cash box are not offered; another cash box (a cash LEAF: 1102 البنك, or the
    // demo بنك مصر 110201 once 1102 became a group) is.
    const accountBox = page.getByRole("combobox", { name: /الحساب/ });
    for (const hidden of ["1103", "2101", "1104", "1101"]) {
      await accountBox.fill(hidden);
      await expect(page.getByRole("listbox").getByRole("option", { name: new RegExp(`^${hidden} — `) })).toHaveCount(0);
    }
    const otherCash = (await apiGet("/accounts/cash")).find((account) => account.id !== MAIN_CASH);
    if (otherCash) {
      await chooseOption(page, accountBox, `${otherCash.code} — `);
      // The cash box becomes the chosen account → the account is cleared.
      await page.getByLabel("الخزنة / البنك").selectOption(otherCash.id);
      await expect(accountBox).toHaveValue("");
    }
    await page.getByLabel("الخزنة / البنك").selectOption(MAIN_CASH);
    await chooseOption(page, accountBox, "5201 — ");

    await page.getByLabel("المبلغ").fill("75.25");
    await page.getByLabel("البيان").fill(`كهرباء ${tagText()}`);
    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/payment-vouchers` && req.method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const body = (await sent).postDataJSON();
    expect(body.partyType).toBe("ACCOUNT");
    expect(body.accountId).toBe("acc-5201");
    expect(body).not.toHaveProperty("customerId");
    expect(body).not.toHaveProperty("supplierId");
    expect(body).not.toHaveProperty("reference");
    const code = await headingCode(page, /PV-2001-\d{6}/);
    await expect(infoValue(page, "الطرف")).toContainText("5201");

    await page.getByRole("button", { name: "ترحيل" }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل سند صرف" });
    await expect(postDialog).toContainText("سيخرج 75.25 من «الخزنة الرئيسية» ويُسجل على حساب «");
    await postDialog.getByRole("button", { name: "ترحيل سند صرف" }).click();
    await expect(page.getByText(`تم ترحيل سند صرف ${code}`)).toBeVisible();

    const voucherId = page.url().split("/").pop();
    const voucher = await apiGet(`/payment-vouchers/${voucherId}`);
    const entry = await apiGet(`/journal-entries/${voucher.journalEntry.id}`);
    expect(entry.lines.map((line) => [line.accountId, Number(line.debit), Number(line.credit)])).toEqual([
      ["acc-5201", 75.25, 0],
      [MAIN_CASH, 0, 75.25],
    ]);

    await page.getByRole("button", { name: "إلغاء سند صرف" }).click();
    await page.getByRole("dialog", { name: "إلغاء سند صرف" }).getByRole("button", { name: "إلغاء سند صرف" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("ملغي");
  });

  test("a DRAFT receipt is deleted from the list; changing the party type clears the party", async ({ page }) => {
    const customer = await getE2eCustomer(request, token);
    const draft = await createByApi(request, token, "/receipt-vouchers", {
      voucherDate: TEST_DOC_DATE,
      branchId: branch.id,
      cashAccountId: MAIN_CASH,
      partyType: "CUSTOMER",
      customerId: customer.id,
      amount: 10,
      notes: `مسودة ${tagText()}`,
    });

    // The searched list (GET with ?search=<tag>). With < 20 vouchers on the DB the draft is ALREADY on the unfiltered
    // first page: acting before the search answer would delete while the search still loads.
    const searchAnswer = () =>
      page.waitForResponse((res) => {
        const url = new URL(res.url());
        return url.pathname === "/receipt-vouchers" && res.request().method() === "GET" && url.searchParams.get("search") === tagText();
      });
    await page.goto("/receipt-vouchers");
    const searched = searchAnswer();
    await page.getByPlaceholder("ابحث برقم السند أو رقم الإيصال أو البيان").fill(tagText());
    await searched;
    const row = page.locator("main table tbody tr", { hasText: draft.code });
    await expect(row).toHaveCount(1);
    await row.getByRole("button", { name: `حذف ${draft.code}` }).click();
    const refreshed = searchAnswer();
    await page.getByRole("dialog", { name: "حذف سند قبض" }).getByRole("button", { name: "حذف سند قبض" }).click();
    await expect(page.getByText(`تم حذف سند قبض ${draft.code}`)).toBeVisible();
    await refreshed;
    await expect(page.getByText("لا توجد سندات تطابق الفلاتر")).toBeVisible();

    await page.goto("/receipt-vouchers/new");
    await chooseOption(page, page.getByRole("combobox", { name: /العميل/ }), customer.name);
    await expect(page.getByTestId("party-balance-preview")).toBeVisible();
    await page.getByRole("radio", { name: /مورد/ }).check();
    await expect(page.getByRole("combobox", { name: /المورد/ })).toHaveValue("");
    await expect(page.getByTestId("party-balance-preview")).toHaveCount(0);
    await page.getByRole("radio", { name: /عميل/ }).check();
    await expect(page.getByRole("combobox", { name: /العميل/ })).toHaveValue("");
  });

  test("the تحصيل link prefills the customer and the notes, never the amount", async ({ page }) => {
    const customer = await getE2eCustomer(request, token);
    await page.goto(`/receipt-vouchers/new?customer=${customer.id}&source=SI-TEST`);
    await expect(page.getByRole("heading", { name: "سند قبض جديد" })).toBeVisible();
    await expect(page.getByRole("radio", { name: /عميل/ })).toBeChecked();
    await expect(page.getByRole("combobox", { name: /العميل/ })).toHaveValue(customer.name);
    await expect(page.getByLabel("البيان")).toHaveValue("تحصيل فاتورة SI-TEST");
    await expect(page.getByLabel("المبلغ")).toHaveValue("");
    await expect(page.getByTestId("party-balance-preview")).toContainText("الرصيد الحالي");
  });
  test("list filters on the spec's own vouchers: search (notes / reference), الحالة, نوع الطرف, الخزنة / البنك, dates", async ({
    page,
  }) => {
    const customer = await getE2eCustomer(request, token);
    // Another cash account (a leaf with isCash, e.g. the demo بنك مصر) for the الخزنة / البنك filter, if there is one.
    const otherCash = (await apiGet("/accounts/cash")).find((account) => account.id !== MAIN_CASH);
    const base = { branchId: branch.id, cashAccountId: MAIN_CASH, amount: 10 };
    const fromCustomer = await createByApi(request, token, "/receipt-vouchers", {
      ...base,
      voucherDate: TEST_DOC_DATE,
      partyType: "CUSTOMER",
      customerId: customer.id,
      reference: `REF-${tag}`,
      notes: `مسودة عميل ${tagText()}`,
    });
    const onAccount = await createByApi(request, token, "/receipt-vouchers", {
      ...base,
      voucherDate: "2001-01-20",
      cashAccountId: otherCash?.id ?? MAIN_CASH,
      partyType: "ACCOUNT",
      accountId: "acc-4101",
      notes: `مسودة حساب ${tagText()}`,
    });
    // Posted, then cancelled: a CANCELLED row (net 0 on the customer).
    const cancelled = await createByApi(request, token, "/receipt-vouchers", {
      ...base,
      voucherDate: TEST_DOC_DATE,
      partyType: "CUSTOMER",
      customerId: customer.id,
      notes: `ملغي ${tagText()}`,
    });
    for (const action of ["post", "cancel"]) {
      const response = await request.post(`${API_URL}/receipt-vouchers/${cancelled.id}/${action}`, { headers: headers() });
      expect(response.ok(), `${action} the test voucher`).toBeTruthy();
    }

    // Every filter change loads the list again: wait for THAT answer (its params) before counting rows. Under load (a
    // parallel spec) the debounced search or a slow answer would otherwise leave the old rows on screen.
    function listAnswer(params) {
      return page.waitForResponse((res) => {
        const url = new URL(res.url());
        if (url.origin !== API_URL || url.pathname !== "/receipt-vouchers" || res.request().method() !== "GET") return false;
        return Object.entries(params).every(([key, value]) => (url.searchParams.get(key) ?? "") === value);
      });
    }
    // The other list filters, all empty unless given.
    const NONE = { status: "", partyType: "", cashAccountId: "", dateFrom: "", dateTo: "" };
    async function changeFilter(change, params) {
      const answer = listAnswer({ search: tagText(), ...NONE, ...params });
      await change();
      await answer;
    }

    await page.goto("/receipt-vouchers");
    const search = page.getByPlaceholder("ابحث برقم السند أو رقم الإيصال أو البيان");
    await changeFilter(() => search.fill(tagText()), {});
    const rows = page.locator("main table tbody tr");
    await expect(rows).toHaveCount(3);
    // Newest voucherDate first; a DRAFT can be edited / deleted, a CANCELLED one can't.
    await expect(rows.first()).toContainText(onAccount.code);
    await expect(rows.first()).toContainText("حساب 4101");
    const cancelledRow = rows.filter({ hasText: cancelled.code });
    await expect(cancelledRow).toContainText("ملغي");
    await expect(cancelledRow.getByRole("button", { name: `حذف ${cancelled.code}` })).toBeDisabled();

    // The reference is searched too.
    await changeFilter(() => search.fill(`REF-${tag}`), { search: `REF-${tag}` });
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(fromCustomer.code);
    await changeFilter(() => search.fill(tagText()), {});
    await expect(rows).toHaveCount(3);

    const status = page.getByLabel("الحالة");
    await changeFilter(() => status.selectOption("DRAFT"), { status: "DRAFT" });
    await expect(rows).toHaveCount(2);
    await changeFilter(() => status.selectOption("CANCELLED"), { status: "CANCELLED" });
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(cancelled.code);
    await changeFilter(() => status.selectOption(""), {});

    const partyType = page.getByLabel("نوع الطرف");
    await changeFilter(() => partyType.selectOption("ACCOUNT"), { partyType: "ACCOUNT" });
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(onAccount.code);
    await changeFilter(() => partyType.selectOption("CUSTOMER"), { partyType: "CUSTOMER" });
    await expect(rows).toHaveCount(2);
    await changeFilter(() => partyType.selectOption(""), {});

    if (otherCash) {
      const cash = page.getByLabel("الخزنة / البنك");
      await changeFilter(() => cash.selectOption(otherCash.id), { cashAccountId: otherCash.id });
      await expect(rows).toHaveCount(1);
      await expect(rows.first()).toContainText(onAccount.code);
      await changeFilter(() => cash.selectOption(MAIN_CASH), { cashAccountId: MAIN_CASH });
      await expect(rows).toHaveCount(2);
      await changeFilter(() => cash.selectOption(""), {});
    }

    // Dates: a date-only column → the plain day.
    await changeFilter(async () => {
      await page.getByLabel("من تاريخ").fill(typedDate("2001-01-20"));
      await page.getByLabel("إلى تاريخ").fill(typedDate("2001-01-20"));
    }, { dateFrom: "2001-01-20", dateTo: "2001-01-20" });
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(onAccount.code);

    await page.getByRole("button", { name: "مسح الفلاتر" }).first().click();
    await expect(search).toHaveValue("");
    await expect(page.getByLabel("من تاريخ")).toHaveValue("");
  });

  test("the customers row «سند قبض» opens a new receipt with the customer chosen", async ({ page }) => {
    const customer = await getE2eCustomer(request, token);
    await page.goto("/customers");
    await page.getByRole("link", { name: `سند قبض من ${customer.name}` }).click();
    await expect(page).toHaveURL(new RegExp(`/receipt-vouchers/new\\?customer=${customer.id}$`));
    await expect(page.getByRole("heading", { name: "سند قبض جديد" })).toBeVisible();
    await expect(page.getByRole("radio", { name: /عميل/ })).toBeChecked();
    await expect(page.getByRole("combobox", { name: /العميل/ })).toHaveValue(customer.name);
    await expect(page.getByLabel("المبلغ")).toHaveValue("");
    await expect(page.getByTestId("party-balance-preview")).toContainText("الرصيد الحالي");
  });

  test("payment to the permanent supplier (from the suppliers row): post → 2101 Dr with the supplier / 1101 Cr → cancel, the balance back", async ({
    page,
  }) => {
    const supplier = await getE2eSupplier(request, token);
    const supplierBalance = async () => toCents((await apiGet(`/supplier/${supplier.id}`)).balance);
    const beforeCents = await supplierBalance();

    await page.goto("/suppliers");
    await page.getByRole("link", { name: `سند صرف إلى ${supplier.name}` }).click();
    await expect(page.getByRole("heading", { name: "سند صرف جديد" })).toBeVisible();
    await expect(page.getByRole("radio", { name: /مورد/ })).toBeChecked();
    await expect(page.getByRole("combobox", { name: /المورد/ })).toHaveValue(supplier.name);

    await page.getByLabel("تاريخ السند").fill(typedDate(TEST_DOC_DATE));
    await page.getByLabel("الفرع").selectOption(branch.id);
    await page.getByLabel("الخزنة / البنك").selectOption(MAIN_CASH);
    await page.getByLabel("المبلغ").fill("120.50");
    // A payment lowers what we owe the supplier.
    await expect(page.getByTestId("party-balance-preview")).toContainText(money(beforeCents - 12050));
    await page.getByLabel("البيان").fill(`سداد اختبار ${tagText()}`);
    const sent = page.waitForRequest((req) => req.url() === `${API_URL}/payment-vouchers` && req.method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const body = (await sent).postDataJSON();
    expect(body).toEqual({
      voucherDate: TEST_DOC_DATE,
      branchId: branch.id,
      cashAccountId: MAIN_CASH,
      partyType: "SUPPLIER",
      supplierId: supplier.id,
      amount: 120.5,
      notes: `سداد اختبار ${tagText()}`,
    });
    const code = await headingCode(page, /PV-2001-\d{6}/);

    await page.getByRole("button", { name: "ترحيل" }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل سند صرف" });
    await expect(postDialog).toContainText("سيخرج 120.50 من «الخزنة الرئيسية»");
    await postDialog.getByRole("button", { name: "ترحيل سند صرف" }).click();
    await expect(page.getByText(`تم ترحيل سند صرف ${code}`)).toBeVisible();
    await expect.poll(supplierBalance).toBe(beforeCents - 12050);
    await expect(infoValue(page, "رصيد المورد الآن")).toContainText(money(beforeCents - 12050));

    const voucher = await apiGet(`/payment-vouchers/${page.url().split("/").pop()}`);
    const entry = await apiGet(`/journal-entries/${voucher.journalEntry.id}`);
    expect(entry.sourceType).toBe("PV");
    expect(entry.sourceCode).toBe(code);
    expect(
      entry.lines.map((line) => [line.accountId, Number(line.debit), Number(line.credit), line.supplierId ?? null]),
    ).toEqual([
      ["acc-2101", 120.5, 0, supplier.id],
      [MAIN_CASH, 0, 120.5, null],
    ]);

    await page.getByRole("button", { name: "إلغاء سند صرف" }).click();
    await page.getByRole("dialog", { name: "إلغاء سند صرف" }).getByRole("button", { name: "إلغاء سند صرف" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("ملغي");
    await expect.poll(supplierBalance).toBe(beforeCents);
  });
});
