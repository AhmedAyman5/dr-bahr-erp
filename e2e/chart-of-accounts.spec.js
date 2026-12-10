// Chart of accounts (دليل الحسابات, /accounts). Docs: ../backend/doc/week4/accounts.txt + week4flow.txt §11.1.
//
// The tree is the REAL GET /accounts (the 25 default accounts + the demo ones). Every WRITE is MOCKED (page.route on
// POST / PATCH / DELETE, the GETs still go to the server): account codes are NEVER reused (a deleted child keeps its
// code) and a parent has at most 99 child codes, so real adds would use them up run after run. Nothing is written.
// Balances move while other specs post / cancel: only their side (مدين / دائن) and format are checked here.
import { test, expect, setSession, isApiUp, apiLogin, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { openAllSidebarGroups } from "./session-helpers";

const HEADERS = { "Access-Control-Allow-Origin": "*" };
const ROOTS = ["الأصول", "الخصوم", "حقوق الملكية", "الإيرادات", "المصروفات"];

function bodyRows(page) {
  return page.locator("main table tbody tr");
}

// The row of an account by its code (the code is the first ltr span of the account cell).
function accountRow(page, code) {
  return bodyRows(page).filter({ has: page.locator("td").first().locator("span[dir=ltr]", { hasText: new RegExp(`^${code}$`) }) });
}

// The codes of the visible rows, in order.
async function visibleCodes(page) {
  return bodyRows(page).evaluateAll((rows) =>
    rows.map((row) => row.querySelector("td span[dir=ltr]")?.textContent.trim()),
  );
}

function fail(status, code, field = null) {
  return { status, headers: HEADERS, json: { statusCode: status, message: "English text", error: "Error", code, field } };
}

// Mocks ONE write (method) on /accounts…; the GETs (tree, flat list) stay real. Returns the sent requests.
async function mockWrite(page, method, answer) {
  const sent = [];
  await page.route(
    (url) => url.href.startsWith(`${API_URL}/accounts`),
    async (route) => {
      if (route.request().method() !== method) return route.fallback();
      sent.push({ url: route.request().url(), body: route.request().postDataJSON() });
      return route.fulfill(typeof answer === "function" ? answer(sent.length) : answer);
    },
  );
  return sent;
}

test.describe("with backend", () => {
  let token;

  async function flatAccounts(request) {
    const response = await request.get(`${API_URL}/accounts?flat=true`, { headers: { Authorization: `Bearer ${token}` } });
    return (await response.json()).data;
  }

  async function branches(request) {
    const response = await request.get(`${API_URL}/branch`, { headers: { Authorization: `Bearer ${token}` } });
    return (await response.json()).data;
  }

  // A leaf that is not a system account / a branch cash box (the demo "إيجار" 5202 or "بنك مصر" 110201): its edit /
  // delete buttons are enabled. Skips the test when the database has none (no demo data).
  async function editableLeaf(request) {
    const cashIds = new Set((await branches(request)).map((branch) => branch.cashAccountId ?? "acc-1101"));
    const leaf = (await flatAccounts(request)).find(
      (account) => !account.isGroup && !account.systemKey && !cashIds.has(account.id),
    );
    test.skip(!leaf, "no added leaf account (run npm run seed:demo)");
    return leaf;
  }

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    const session = await apiLogin(request);
    token = session.access_token;
    await setSession(page, session.access_token, session.user);
  });

  test("the tree: 5 roots, collapse / expand a group, طي الكل / توسيع الكل", async ({ page, request }) => {
    const all = await flatAccounts(request);
    await openAllSidebarGroups(page);
    await page.goto("/");
    await page.getByRole("navigation").getByRole("link", { name: "دليل الحسابات" }).click();
    await expect(page.getByRole("heading", { name: "دليل الحسابات" })).toBeVisible();

    // Everything open: one row per account, in code order (= the flat list's order).
    await expect(bodyRows(page)).toHaveCount(all.length);
    expect(await visibleCodes(page)).toEqual(all.map((account) => account.code));

    // A group closes / opens with its chevron.
    await page.getByRole("button", { name: "طي الأصول المتداولة" }).click();
    await expect(accountRow(page, "1101")).toHaveCount(0);
    await expect(accountRow(page, "11")).toHaveCount(1);
    await page.getByRole("button", { name: "توسيع الأصول المتداولة" }).click();
    await expect(accountRow(page, "1101")).toHaveCount(1);

    await page.getByRole("button", { name: "طي الكل" }).click();
    await expect(bodyRows(page)).toHaveCount(5);
    for (const [index, name] of ROOTS.entries()) {
      await expect(bodyRows(page).nth(index)).toContainText(`${index + 1}${name}`);
      await expect(bodyRows(page).nth(index)).toContainText("رئيسي");
    }
    await page.getByRole("button", { name: "توسيع الكل" }).click();
    await expect(bodyRows(page)).toHaveCount(all.length);
  });

  test("search ignores hamza / ta marbuta; a matched group shows its branch, a leaf its ancestors", async ({ page }) => {
    await page.goto("/accounts");
    await expect(accountRow(page, "1101")).toHaveCount(1);
    const search = page.getByPlaceholder("ابحث بالكود أو الاسم");

    // "اصول متداوله" = "الأصول المتداولة": the 11 group with its whole branch (1101 … 1105 + any added child).
    await search.fill("اصول متداوله");
    const codes = await visibleCodes(page);
    expect(codes.slice(0, 2)).toEqual(["1", "11"]);
    for (const code of ["1101", "1102", "1103", "1104", "1105"]) expect(codes).toContain(code);
    expect(codes.every((code) => code.startsWith("1"))).toBe(true);

    // A leaf: only it and its ancestors.
    await search.fill("مصروفات عامة");
    await expect.poll(() => visibleCodes(page)).toEqual(["5", "52", "5201"]);

    await search.fill("لا يوجد حساب بهذا الاسم");
    await expect(page.getByText("لا توجد حسابات مطابقة للبحث")).toBeVisible();
    await page.getByRole("button", { name: "مسح الفلاتر" }).click();
    await expect(accountRow(page, "1101")).toHaveCount(1);
  });

  test("the balance column and the badges; acc-1101's blocked actions show their reason", async ({ page, request }) => {
    const cash = (await flatAccounts(request)).find((account) => account.id === "acc-1101");
    await page.goto("/accounts");
    const row = accountRow(page, "1101");

    // Badges: خزنة / بنك + حساب نظام + خزنة فرع (a branch with no cash box of its own uses 1101).
    await expect(row).toContainText("الخزنة الرئيسية");
    await expect(row.getByText("خزنة / بنك", { exact: true })).toBeVisible();
    await expect(row.getByText("حساب نظام", { exact: true })).toBeVisible();
    if ((await branches(request)).some((branch) => !branch.cashAccountId)) {
      await expect(row.getByText("خزنة فرع", { exact: true })).toBeVisible();
    }
    await expect(accountRow(page, "11").getByText("رئيسي", { exact: true })).toBeVisible();
    await expect(accountRow(page, "1103").getByText("حساب نظام", { exact: true })).toBeVisible();
    await expect(accountRow(page, "1103").getByText("خزنة / بنك", { exact: true })).toHaveCount(0);

    // The balance: amount without its sign + مدين / دائن by the ASSET side (no meaning line for an account).
    const balanceCell = row.locator("td").nth(2);
    await expect(balanceCell.locator("span[dir=ltr]")).toHaveText(/^[\d,]+\.\d{2}$/);
    const side = Number(cash.balance) > 0 ? "مدين" : Number(cash.balance) < 0 ? "دائن" : null;
    if (side) await expect(balanceCell.getByText(side, { exact: true })).toBeVisible();
    await expect(row.locator("td").nth(1)).toHaveText("أصول");

    // Blocked actions stay visible, disabled, the reason as the tooltip (on a wrapper).
    const addChild = row.getByRole("button", { name: "إضافة حساب فرعي تحت الخزنة الرئيسية" });
    await expect(addChild).toBeDisabled();
    await expect(addChild.locator("xpath=..")).toHaveAttribute("title", "حساب نظام: لا يمكن إضافة حسابات تحته");
    const remove = row.getByRole("button", { name: "حذف الخزنة الرئيسية" });
    await expect(remove).toBeDisabled();
    await expect(remove.locator("xpath=..")).toHaveAttribute("title", "حساب نظام لا يُحذف");
    await expect(row.getByRole("button", { name: "تعديل الخزنة الرئيسية" })).toBeEnabled();
    // A group can't be deleted while it has children.
    const groupDelete = accountRow(page, "11").getByRole("button", { name: "حذف الأصول المتداولة" });
    await expect(groupDelete.locator("xpath=..")).toHaveAttribute("title", "احذف الحسابات الفرعية أولًا");

    // كشف حساب → the ledger.
    await row.getByRole("link", { name: "كشف حساب الخزنة الرئيسية" }).click();
    await expect(page).toHaveURL(/\/accounts\/acc-1101\/ledger$/);
    await expect(page.getByRole("heading", { name: "كشف حساب: الخزنة الرئيسية" })).toBeVisible();
  });

  test.describe("mocked writes", () => {
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test("add from a row: the parent is fixed; body { name, parentId, isCash } → the mocked code in the message", async ({
      page,
    }) => {
      const sent = await mockWrite(page, "POST", (n) => ({
        status: 201,
        headers: HEADERS,
        json: {
          message: "Account created successfully",
          data: {
            id: `mock-${n}`,
            code: "5299",
            name: "صيانة اختبار",
            type: "EXPENSE",
            parentId: "acc-52",
            isGroup: false,
            isCash: false,
            systemKey: null,
          },
        },
      }));
      await page.goto("/accounts");
      await accountRow(page, "52").getByRole("button", { name: "إضافة حساب فرعي تحت مصروفات التشغيل" }).click();
      const dialog = page.getByRole("dialog", { name: "إضافة حساب" });
      await expect(dialog.getByLabel("الحساب الرئيسي")).toHaveValue("52 — مصروفات التشغيل");
      await expect(dialog.getByLabel("الحساب الرئيسي")).toHaveAttribute("readonly", "");
      await expect(dialog).toContainText("الكود: يتولد تلقائيًا · النوع: مصروفات");

      // Empty name → Arabic error, nothing sent.
      await dialog.getByRole("button", { name: "حفظ" }).click();
      await expect(dialog.getByText("اسم الحساب مطلوب (150 حرفًا بحد أقصى)")).toBeVisible();
      expect(sent).toHaveLength(0);

      await dialog.getByLabel("اسم الحساب").fill("  صيانة اختبار ");
      await dialog.getByRole("button", { name: "حفظ" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "تمت إضافة الحساب 5299 — صيانة اختبار" })).toBeVisible();
      await expect(dialog).toBeHidden();
      expect(sent.map((item) => item.body)).toEqual([{ name: "صيانة اختبار", parentId: "acc-52", isCash: false }]);
    });

    test("add from the header: the parent list hides system accounts / branch cash boxes; BAD_REQUEST / DOES_NOT_EXIST parentId", async ({
      page,
    }) => {
      const sent = await mockWrite(page, "POST", (n) =>
        n === 1 ? fail(400, "BAD_REQUEST", "parentId") : fail(400, "DOES_NOT_EXIST", "parentId"),
      );
      await page.goto("/accounts");
      await page.getByRole("button", { name: "إضافة حساب", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "إضافة حساب" });
      await expect(dialog).toContainText("النوع: يُحدد من الحساب الرئيسي");
      const parent = dialog.getByRole("combobox", { name: /الحساب الرئيسي/ });
      await expect(parent).toBeEnabled();

      // No system account (1101, 1103, 5201 …) and no branch cash box; groups like 11 / 52 are offered.
      for (const hidden of ["1101", "1103", "2101", "5201"]) {
        await parent.fill(hidden);
        await expect(page.getByRole("listbox").getByRole("option", { name: new RegExp(`^${hidden} — `) })).toHaveCount(0);
      }
      await parent.fill("مصروفات التشغيل");
      await page.getByRole("listbox").getByRole("option", { name: /^52 — مصروفات التشغيل/ }).click();
      await expect(dialog).toContainText("النوع: مصروفات");

      // Validation first: no request without a name.
      await dialog.getByRole("button", { name: "حفظ" }).click();
      expect(sent).toHaveLength(0);
      await dialog.getByLabel("اسم الحساب").fill("حساب اختبار");
      await dialog.getByLabel("خزنة / بنك").check();

      await dialog.getByRole("button", { name: "حفظ" }).click();
      await expect(
        dialog.getByText(
          "لا يمكن إضافة حساب تحت هذا الحساب: عليه قيود، أو حساب نظام، أو خزنة فرع، أو عهدة عربية، أو انتهت الأكواد المتاحة تحته",
        ),
      ).toBeVisible();
      expect(sent[0].body).toEqual({ name: "حساب اختبار", parentId: "acc-52", isCash: true });

      // The parent was deleted meanwhile: the text under the field, the choice cleared, the modal stays open.
      await dialog.getByRole("button", { name: "حفظ" }).click();
      await expect(dialog.getByText("الحساب الرئيسي غير موجود أو محذوف")).toBeVisible();
      await expect(parent).toHaveValue("");
      await expect(dialog).toBeVisible();
      expect(sent).toHaveLength(2);
    });

    test("edit sends ONLY the changed fields; isCash refused (BAD_REQUEST isCash) → the text under the box", async ({
      page,
      request,
    }) => {
      const leaf = await editableLeaf(request);
      const sent = await mockWrite(page, "PATCH", (n) =>
        n === 1
          ? { status: 200, headers: HEADERS, json: { message: "ok", data: { ...leaf, name: `${leaf.name} 2` } } }
          : fail(400, "BAD_REQUEST", "isCash"),
      );
      await page.goto("/accounts");
      await accountRow(page, leaf.code).getByRole("button", { name: `تعديل ${leaf.name}` }).click();
      const dialog = page.getByRole("dialog", { name: `تعديل الحساب ${leaf.code}` });
      await expect(dialog.getByLabel("كود الحساب")).toHaveValue(leaf.code);
      // Nothing changed → حفظ disabled.
      await expect(dialog.getByRole("button", { name: "حفظ" })).toBeDisabled();

      await dialog.getByLabel("اسم الحساب").fill(`${leaf.name} 2`);
      await dialog.getByRole("button", { name: "حفظ" }).click();
      await expect(page.getByRole("alert").filter({ hasText: `تم تعديل الحساب ${leaf.code}` })).toBeVisible();
      expect(sent[0].url).toBe(`${API_URL}/accounts/${leaf.id}`);
      expect(sent[0].body).toEqual({ name: `${leaf.name} 2` });

      // Only isCash changed → only isCash sent; the server refuses it.
      await accountRow(page, leaf.code).getByRole("button", { name: `تعديل ${leaf.name}` }).click();
      await dialog.getByLabel("خزنة / بنك").setChecked(!leaf.isCash);
      await dialog.getByRole("button", { name: "حفظ" }).click();
      await expect(
        dialog.getByText("لا يمكن تعديل «خزنة / بنك» على هذا الحساب (حساب نظام أو رئيسي أو خزنة فرع أو عهدة عربية)"),
      ).toBeVisible();
      expect(sent[1].body).toEqual({ isCash: !leaf.isCash });

      // A system account: its isCash box is disabled with the reason.
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "تجاهل التغييرات" }).getByRole("button", { name: "تجاهل التغييرات" }).click();
      await accountRow(page, "1101").getByRole("button", { name: "تعديل الخزنة الرئيسية" }).click();
      const systemDialog = page.getByRole("dialog", { name: "تعديل الحساب 1101" });
      await expect(systemDialog.getByLabel("خزنة / بنك")).toBeDisabled();
      await expect(systemDialog).toContainText("لا يمكن تغييره: حساب نظام");
    });

    test("delete: the confirm; DELETE 400 BAD_REQUEST id → the Arabic reason; a mocked success → the message", async ({
      page,
      request,
    }) => {
      const leaf = await editableLeaf(request);
      const sent = await mockWrite(page, "DELETE", (n) =>
        n === 1 ? fail(400, "BAD_REQUEST", "id") : { status: 200, headers: HEADERS, json: { message: "ok", data: null } },
      );
      await page.goto("/accounts");
      const removeButton = accountRow(page, leaf.code).getByRole("button", { name: `حذف ${leaf.name}` });
      await removeButton.click();
      const confirm = page.getByRole("dialog", { name: "حذف الحساب" });
      await expect(confirm).toContainText(`هل أنت متأكد من حذف الحساب ${leaf.code} — ${leaf.name}؟ لن يُعاد استخدام كوده.`);
      await confirm.getByRole("button", { name: "حذف الحساب" }).click();
      await expect(
        page.getByRole("alert").filter({
          hasText: "لا يمكن حذف هذا الحساب: حساب نظام، أو تحته حسابات فرعية، أو عليه قيود، أو مستخدم كخزنة فرع، أو عهدة عربية",
        }),
      ).toBeVisible();
      await expect(accountRow(page, leaf.code)).toHaveCount(1);

      await removeButton.click();
      await confirm.getByRole("button", { name: "حذف الحساب" }).click();
      await expect(page.getByRole("alert").filter({ hasText: `تم حذف الحساب ${leaf.code} — ${leaf.name}` })).toBeVisible();
      expect(sent.map((item) => item.url)).toEqual([`${API_URL}/accounts/${leaf.id}`, `${API_URL}/accounts/${leaf.id}`]);
    });
  });
});
