// Week 7 PART 0 (FRONTEND_WEEK7_READ_FIRST 0.8 + 0.9), mocked API (no backend needed):
// - a payment voucher with the party «موظف»: the body sends ONLY employeeId as the party id;
// - an old DRAFT voucher on 1107 «سلف وعهد الموظفين» with the party «حساب آخر»: the post refusal (400 BAD_REQUEST
//   accountId) → "استخدم نوع الطرف «موظف» …";
// - a manual journal entry line on 1107: «الموظف» is required (client), and the server's lines.0.employeeId refusal
//   is shown in Arabic; an EXPENSE line offers «العربية» (optional).
import { test, expect, allowConsoleErrorOnce, API_URL } from "./helpers";
import { mockGet, openMocked } from "./permission-fixtures";
import { AUDIT_FIELDS, BRANCH } from "./fake-records";

const CORS = { "Access-Control-Allow-Origin": "*" };

const MAIN_CASH = { id: "acc-1101", code: "1101", name: "الخزنة الرئيسية", type: "ASSET", parentId: "acc-11", isCash: true };
const EMPLOYEES_ACCOUNT = { id: "acc-1107", code: "1107", name: "سلف وعهد الموظفين", type: "ASSET", parentId: "acc-11", isCash: false };
const CAPITAL = { id: "acc-3101", code: "3101", name: "رأس المال", type: "EQUITY", parentId: "acc-31", isCash: false };
const ELECTRICITY = { id: "acc-5201", code: "5201", name: "كهرباء", type: "EXPENSE", parentId: "acc-52", isCash: false };
const LEAF_ACCOUNTS = [MAIN_CASH, EMPLOYEES_ACCOUNT, CAPITAL, ELECTRICITY];
const EMPLOYEE = { id: "e1", code: "EMP-000001", fullName: "حسن السواق", branchId: "b1", jobTitle: "سواق" };
const VEHICLE = { id: "v1", plateNumber: "ن ق ل 123", warehouseId: "w9", cashAccountId: "acc-110601" };

// What every voucher / entry form loads.
async function mockFormLists(page) {
  await mockGet(page, "/branch", [{ ...BRANCH, cashAccountId: null }]);
  await mockGet(page, "/accounts/cash", [MAIN_CASH]);
  await mockGet(page, "/accounts", LEAF_ACCOUNTS);
  await mockGet(page, "/customer", []);
  await mockGet(page, "/supplier", []);
  await mockGet(page, "/employees", [EMPLOYEE]);
  await mockGet(page, "/vehicles", [VEHICLE]);
}

// A payment voucher as the server answers it.
function paymentVoucher(changes) {
  return {
    id: "pv9",
    code: "PV-2026-000009",
    voucherType: "PAYMENT",
    voucherDate: "2026-12-10T00:00:00.000Z",
    status: "DRAFT",
    branchId: "b1",
    branch: BRANCH,
    cashAccountId: "acc-1101",
    cashAccount: MAIN_CASH,
    partyType: "EMPLOYEE",
    customerId: null,
    customer: null,
    supplierId: null,
    supplier: null,
    employeeId: "e1",
    employee: { id: "e1", code: EMPLOYEE.code, fullName: EMPLOYEE.fullName },
    accountId: null,
    account: null,
    amount: "500",
    reference: null,
    notes: null,
    journalEntry: null,
    ...AUDIT_FIELDS,
    ...changes,
  };
}

async function chooseOption(page, combobox, text) {
  await combobox.fill(text);
  await page.getByRole("listbox").getByRole("option", { name: new RegExp(text) }).first().click();
}

test("payment voucher, party «موظف»: the body sends only employeeId as the party", async ({ page }) => {
  const bodies = [];
  await openMocked(page, "/payment-vouchers/new", async () => {
    await mockFormLists(page);
    await mockGet(page, "/currency", []);
    await mockGet(page, "/payment-vouchers/pv9", paymentVoucher());
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/payment-vouchers",
      (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        bodies.push(route.request().postDataJSON());
        return route.fulfill({ status: 201, headers: CORS, json: { message: "ok", data: paymentVoucher() } });
      },
    );
  });

  await expect(page.getByRole("radio", { name: /^موظف/ })).toBeVisible();
  await page.getByLabel("الفرع").selectOption("b1");
  await page.getByRole("radio", { name: /^موظف/ }).check();
  await chooseOption(page, page.getByRole("combobox", { name: "الموظف" }), EMPLOYEE.fullName);
  await page.getByLabel("المبلغ").fill("500");
  await page.getByRole("button", { name: "حفظ" }).click();

  await expect(page).toHaveURL(/\/payment-vouchers\/pv9$/);
  expect(bodies).toHaveLength(1);
  const body = bodies[0];
  expect(body).toMatchObject({
    branchId: "b1",
    cashAccountId: "acc-1101",
    partyType: "EMPLOYEE",
    employeeId: "e1",
    amount: 500,
  });
  // The ONE party id: never customerId / supplierId / accountId (a second one → 400), never voucherType.
  for (const key of ["customerId", "supplierId", "accountId", "voucherType"]) expect(body).not.toHaveProperty(key);
  // The details show the employee as the party (plain text: the employee statement comes later).
  await expect(page.locator("main").getByText(EMPLOYEE.fullName).first()).toBeVisible();
});

test("an old DRAFT voucher on 1107 with «حساب آخر»: the post refusal says to use «موظف»", async ({ page }) => {
  const draft = paymentVoucher({
    partyType: "ACCOUNT",
    employeeId: null,
    employee: null,
    accountId: EMPLOYEES_ACCOUNT.id,
    account: EMPLOYEES_ACCOUNT,
  });
  await openMocked(page, "/payment-vouchers/pv9", async () => {
    await mockGet(page, "/currency", []);
    await mockGet(page, "/payment-vouchers/pv9", draft);
    await page.route(`${API_URL}/payment-vouchers/pv9/post`, (route) =>
      route.fulfill({
        status: 400,
        headers: CORS,
        json: {
          statusCode: 400,
          message: "Use partyType EMPLOYEE for account 1107",
          error: "Bad Request",
          code: "BAD_REQUEST",
          field: "accountId",
        },
      }),
    );
  });
  allowConsoleErrorOnce(page, /status of 400/);

  await page.getByRole("button", { name: "ترحيل" }).click();
  await page.getByRole("dialog", { name: "ترحيل سند صرف" }).getByRole("button", { name: "ترحيل سند صرف" }).click();
  await expect(page.getByText("استخدم نوع الطرف «موظف» لحساب سلف وعهد الموظفين")).toBeVisible();
});

test("manual entry: a line on 1107 needs «الموظف»; the server's line refusal is in Arabic", async ({ page }) => {
  const bodies = [];
  await openMocked(page, "/journal-entries/new", async () => {
    await mockFormLists(page);
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/journal-entries",
      (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        bodies.push(route.request().postDataJSON());
        return route.fulfill({
          status: 400,
          headers: CORS,
          json: {
            statusCode: 400,
            message: "employeeId is only allowed on account 1107",
            error: "Bad Request",
            code: "BAD_REQUEST",
            field: "lines.0.employeeId",
          },
        });
      },
    );
  });

  await page.getByPlaceholder("مثال: رأس المال").fill("سلفة لحسن");
  const accountBox = (row) => page.getByRole("combobox", { name: `الحساب — السطر ${row}` });
  await accountBox(1).fill("1107");
  await page.getByRole("listbox").getByRole("option", { name: /^1107 — / }).click();
  await page.getByLabel("مدين — السطر 1").fill("300");
  await accountBox(2).fill("1101");
  await page.getByRole("listbox").getByRole("option", { name: /^1101 — / }).click();
  await page.getByLabel("دائن — السطر 2").fill("300");

  // «الموظف» shows under the 1107 line only; «العربية» never (no EXPENSE line yet).
  const employeeBox = page.getByRole("combobox", { name: "الموظف" });
  await expect(employeeBox).toHaveCount(1);
  await expect(page.getByRole("combobox", { name: "العربية" })).toHaveCount(0);

  // Without the employee: the client stops it, nothing sent.
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText("اختر الموظف", { exact: true })).toBeVisible();
  expect(bodies).toHaveLength(0);

  await chooseOption(page, employeeBox, EMPLOYEE.fullName);
  allowConsoleErrorOnce(page, /status of 400/);
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText("لسطر حساب سلف وعهد الموظفين (1107)").first()).toBeVisible();
  expect(bodies).toHaveLength(1);
  expect(bodies[0].lines[0]).toMatchObject({ accountId: "acc-1107", employeeId: "e1", debit: 300 });
  expect(bodies[0].lines[1]).not.toHaveProperty("employeeId");
  expect(bodies[0].lines[1]).not.toHaveProperty("vehicleId");

  // An EXPENSE line offers «العربية» (optional).
  await accountBox(2).fill("5201");
  await page.getByRole("listbox").getByRole("option", { name: /^5201 — / }).click();
  await expect(page.getByRole("combobox", { name: "العربية" })).toBeVisible();
});
