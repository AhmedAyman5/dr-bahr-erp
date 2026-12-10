// مصروفات العربيات (Week 7, prompt 71): the form's field matrix + its body (mocked), and the money (real API).
// Docs: ../backend/doc/week7/vehicle-expenses.txt + week7flow.txt (W7-5 … W7-9, §6.2).
//
// "with backend" tests use the real local API (Docker; skipped when it is down) and ONE permanent test vehicle
// (getE2eVehicle: never deleted, its odometer far above the tests' readings so posting never changes it). Every
// expense is dated 2001 (TEST_DOC_DATE: VX-2001-…) with "e2e-<tag>" in its notes; what a test posts it cancels (the
// reversal makes the net 0 on 1101, 5202 / 5203 and the permanent supplier). afterEach: POSTED → cancelled, DRAFT →
// deleted (found with ?search=<tag>). The leftover check allows a NEW expense only POSTED / CANCELLED with "e2e-".
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  createByApi,
  getE2eSupplier,
  getE2eVehicle,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";
import { BRANCH } from "./fake-records";
import { CORS, mockGet, openMocked } from "./permission-fixtures";
import { todayDay } from "../src/utils/dates.js";

test.use({ timezoneId: "Africa/Cairo" });

const MAIN_CASH = { id: "acc-1101", code: "1101", name: "الخزنة الرئيسية", parentId: "acc-11", isCash: true };
const CUSTODY = { id: "acc-v1", code: "110601", name: "عهدة عربية ن ص ر 1234", parentId: "acc-1106", isCash: true };
const WORKSHOP = { id: "s1", code: "SUP-1", name: "ورشة الأمانة", balance: "0" };
const DRIVER = { id: "e1", code: "EMP-1", fullName: "سعيد محمود", branchId: "b1" };
const VEHICLE = {
  id: "v1",
  code: "VEH-1",
  plateNumber: "ن ص ر 1234",
  name: "ربع نقل",
  branchId: "b1",
  driverId: "e1",
  status: "ACTIVE",
  currentOdometer: 50000,
  custodyAccountId: "acc-v1",
  warehouseId: "w9",
  branch: BRANCH,
  driver: DRIVER,
};

function savedExpense(body) {
  return {
    id: "x1",
    code: "VX-2026-000001",
    status: "DRAFT",
    branchId: "b1",
    liters: null,
    odometer: null,
    nextServiceKm: null,
    nextServiceDate: null,
    cashAccountId: null,
    supplierId: null,
    reference: null,
    notes: null,
    journalEntry: null,
    ...body,
    expenseDate: `${body.expenseDate}T00:00:00.000Z`,
    vehicle: VEHICLE,
    driver: DRIVER,
    branch: BRANCH,
    cashAccount: body.cashAccountId ? CUSTODY : null,
    supplier: body.supplierId ? WORKSHOP : null,
    createdByUser: { id: "u1", username: "admin" },
  };
}

// The new expense form with its lists mocked; POST /vehicle-expenses answers the body back (kept in `bodies`).
async function openNewForm(page) {
  const bodies = [];
  await openMocked(page, "/vehicle-expenses/new?vehicle=v1", async () => {
    await mockGet(page, "/vehicles", [VEHICLE]);
    await mockGet(page, "/accounts/cash", [MAIN_CASH, CUSTODY]);
    await mockGet(page, "/supplier", [WORKSHOP]);
    await mockGet(page, "/employees/branch/b1", [DRIVER]);
  });
  await page.route(
    (url) => url.pathname === "/vehicle-expenses",
    (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      const body = route.request().postDataJSON();
      bodies.push(body);
      return route.fulfill({ status: 201, headers: CORS, json: { message: "ok", data: savedExpense(body) } });
    },
  );
  await mockGet(page, "/vehicle-expenses/x1", savedExpense({ vehicleId: "v1", expenseDate: todayDay(), type: "FUEL", amount: "650" }));
  await expect(page.getByRole("heading", { level: 1, name: "مصروف عربية جديد" })).toBeVisible();
  return bodies;
}

test("the type decides the fields; «مدفوع» from the van's custody sends cashAccountId only (+ its driver)", async ({ page }) => {
  const bodies = await openNewForm(page);
  // ?vehicle= chose the van → its driver.
  await expect(page.getByLabel("السواق")).toHaveValue("e1");
  await expect(page.getByText("العداد الحالي للعربية: 50,000 كم")).toHaveCount(0); // no type yet: no odometer field

  const type = page.getByLabel("نوع المصروف");
  await type.selectOption("TOLLS");
  await expect(page.getByLabel("اللترات")).toHaveCount(0);
  await expect(page.getByLabel("قراية العداد (كم)")).toBeVisible();
  await expect(page.getByLabel("الصيانة الجاية عند (كم)")).toHaveCount(0);

  await type.selectOption("MAINTENANCE");
  await expect(page.getByLabel("اللترات")).toHaveCount(0);
  await expect(page.getByLabel("الصيانة الجاية عند (كم)")).toBeVisible();
  await expect(page.getByLabel("الصيانة الجاية بتاريخ")).toBeVisible();

  await type.selectOption("FUEL");
  await expect(page.getByLabel("الصيانة الجاية عند (كم)")).toHaveCount(0);
  await expect(page.getByText("العداد الحالي للعربية: 50,000 كم")).toBeVisible();

  // FUEL needs اللترات + قراية العداد: nothing is sent without them.
  await page.getByLabel("المبلغ").fill("650");
  await page.getByRole("combobox", { name: /^اتدفع من/ }).selectOption(CUSTODY.id);
  await expect(page.getByText("هيتخصم من عهدة العربية: السواق دفع من الفلوس اللي معاه")).toBeVisible();
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText("راجع الحقول المحددة باللون الأحمر")).toBeVisible();
  expect(bodies).toEqual([]);

  await page.getByLabel("اللترات").fill("50");
  await page.getByLabel("قراية العداد (كم)").fill("50000");
  // «آجل على مورد» and back: only the chosen one is sent.
  await page.getByRole("radio", { name: /آجل على مورد/ }).check();
  await expect(page.getByRole("combobox", { name: /^اتدفع من/ })).toHaveCount(0);
  await page.getByRole("radio", { name: /مدفوع/ }).check();
  await page.getByRole("button", { name: "حفظ" }).click();

  await expect(page).toHaveURL(/\/vehicle-expenses\/x1$/);
  expect(bodies).toEqual([
    {
      vehicleId: "v1",
      expenseDate: todayDay(),
      type: "FUEL",
      amount: 650,
      liters: 50,
      odometer: 50000,
      cashAccountId: CUSTODY.id,
      driverId: "e1",
    },
  ]);
});

test("«آجل على مورد»: MAINTENANCE sends supplierId only, with the next service", async ({ page }) => {
  const bodies = await openNewForm(page);
  await page.getByLabel("نوع المصروف").selectOption("MAINTENANCE");
  await page.getByLabel("المبلغ").fill("450");
  await page.getByLabel("قراية العداد (كم)").fill("50000");
  await page.getByLabel("الصيانة الجاية عند (كم)").fill("50500");
  await page.getByRole("radio", { name: /آجل على مورد/ }).check();
  const supplier = page.getByRole("combobox", { name: /آجل على مورد \(الورشة\)/ });
  await supplier.fill("الأمانة");
  await page.getByRole("listbox").getByRole("option", { name: /ورشة الأمانة/ }).click();
  await page.getByLabel("ملاحظات").fill("تغيير زيت وفلتر");
  await page.getByRole("button", { name: "حفظ" }).click();

  await expect(page).toHaveURL(/\/vehicle-expenses\/x1$/);
  expect(bodies).toEqual([
    {
      vehicleId: "v1",
      expenseDate: todayDay(),
      type: "MAINTENANCE",
      amount: 450,
      odometer: 50000,
      nextServiceKm: 50500,
      supplierId: WORKSHOP.id,
      driverId: "e1",
      notes: "تغيير زيت وفلتر",
    },
  ]);
});

test.describe("with backend", () => {
  let token;
  let tag;
  let request;
  let vehicle;

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-${tag}`;

  async function apiGet(path) {
    const response = await request.get(`${API_URL}${path}`, { headers: headers() });
    return (await response.json()).data;
  }

  // The lines of an expense's entry: the account (its code for the fixed 1101 / 2101, its NAME for the fleet expense
  // accounts: the server finds them by systemKey and their codes depend on the chart, e.g. 5204 when an account was
  // added under 52 before Week 7), debit / credit as numbers.
  async function entryLines(expenseId) {
    const expense = await apiGet(`/vehicle-expenses/${expenseId}`);
    expect(expense.journalEntry, "a posted expense has its entry").toBeTruthy();
    const entry = await apiGet(`/journal-entries/${expense.journalEntry.id}`);
    return entry.lines.map((line) => ({
      account: ["1101", "2101"].includes(line.account.code) ? line.account.code : line.account.name,
      debit: Number(line.debit),
      credit: Number(line.credit),
      supplierId: line.supplierId ?? null,
    }));
  }

  test.beforeEach(async ({ page, request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    request = apiRequest;
    tag = randomTag();
    const session = await apiLogin(apiRequest);
    token = session.access_token;
    vehicle = await getE2eVehicle(apiRequest, token);
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    if (!token || !tag) return;
    const { items } = await apiGet(`/vehicle-expenses?search=${encodeURIComponent(tagText())}&pageSize=100`);
    for (const expense of items ?? []) {
      if (expense.status === "POSTED") await request.post(`${API_URL}/vehicle-expenses/${expense.id}/cancel`, { headers: headers() });
      if (expense.status === "DRAFT") await request.delete(`${API_URL}/vehicle-expenses/${expense.id}`, { headers: headers() });
    }
    tag = undefined;
  });

  test("FUEL paid from الخزنة الرئيسية: DRAFT → ترحيل (5202 Dr / 1101 Cr) → إلغاء المصروف", async ({ page }) => {
    await page.goto(`/vehicle-expenses/new?vehicle=${vehicle.id}`);
    await expect(page.getByRole("heading", { level: 1, name: "مصروف عربية جديد" })).toBeVisible();
    await page.getByLabel("التاريخ").fill(typedDate(TEST_DOC_DATE));
    await page.getByLabel("نوع المصروف").selectOption("FUEL");
    await page.getByLabel("المبلغ").fill("12.50");
    await page.getByLabel("اللترات").fill("1");
    await page.getByLabel("قراية العداد (كم)").fill("1"); // far below the permanent vehicle's: it never changes
    await page.getByRole("combobox", { name: /^اتدفع من/ }).selectOption("acc-1101");
    await page.getByLabel("ملاحظات").fill(tagText());
    await page.getByRole("button", { name: "حفظ" }).click();

    await expect(page.getByText(/تم حفظ المصروف VX-2001-\d+ كمسودة/)).toBeVisible();
    const expenseId = page.url().split("/").at(-1);
    await page.getByRole("button", { name: "ترحيل" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "ترحيل المصروف" }).click();
    await expect(page.getByText(/تم ترحيل المصروف VX-2001-/)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 }).getByText("مُرحّل")).toBeVisible();

    expect(await entryLines(expenseId)).toEqual(
      expect.arrayContaining([
        { account: "وقود العربيات", debit: 12.5, credit: 0, supplierId: null },
        { account: "1101", debit: 0, credit: 12.5, supplierId: null },
      ]),
    );
    expect((await apiGet(`/vehicles/${vehicle.id}`)).currentOdometer, "a lower reading never changes the vehicle").toBe(
      vehicle.currentOdometer,
    );

    await page.getByRole("button", { name: "إلغاء المصروف" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "إلغاء المصروف" }).click();
    await expect(page.getByText(/تم إلغاء المصروف VX-2001-\d+ وعكس قيده/)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 }).getByText("ملغي")).toBeVisible();
    await expect(page.getByRole("link", { name: "عرض القيود" })).toBeVisible();
  });

  test("MAINTENANCE on credit to the permanent supplier: ترحيل raises his balance by the amount, إلغاء brings it back", async ({
    page,
  }) => {
    const supplier = await getE2eSupplier(request, token);
    const expense = await createByApi(request, token, "/vehicle-expenses", {
      vehicleId: vehicle.id,
      expenseDate: TEST_DOC_DATE,
      type: "MAINTENANCE",
      amount: 7.25,
      odometer: 1,
      nextServiceKm: 2,
      supplierId: supplier.id,
      notes: tagText(),
    });

    await page.goto(`/vehicle-expenses/${expense.id}`);
    await expect(page.getByText("آجل على مورد:")).toBeVisible();
    await page.getByRole("button", { name: "ترحيل" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(`آجل على «${supplier.name}» ورصيده بيزيد بنفس المبلغ`);
    await dialog.getByRole("button", { name: "ترحيل المصروف" }).click();
    await expect(page.getByText(/تم ترحيل المصروف VX-2001-/)).toBeVisible();

    expect(await entryLines(expense.id)).toEqual(
      expect.arrayContaining([
        { account: "صيانة العربيات", debit: 7.25, credit: 0, supplierId: null },
        { account: "2101", debit: 0, credit: 7.25, supplierId: supplier.id },
      ]),
    );
    // The supplier's statement on that day: the expense's line is a دائن of the amount (his balance goes up).
    const statement = await apiGet(`/supplier/${supplier.id}/statement?dateFrom=${TEST_DOC_DATE}&dateTo=${TEST_DOC_DATE}`);
    const line = statement.lines.find((item) => item.sourceType === "VX" && item.sourceId === expense.id);
    expect(line, "the expense is on the supplier's statement").toBeTruthy();
    expect([Number(line.debit), Number(line.credit)]).toEqual([0, 7.25]);

    await page.getByRole("button", { name: "إلغاء المصروف" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "إلغاء المصروف" }).click();
    await expect(page.getByText(/تم إلغاء المصروف VX-2001-\d+ وعكس قيده/)).toBeVisible();
    const after = await apiGet(`/supplier/${supplier.id}/statement?dateFrom=${TEST_DOC_DATE}&dateTo=${TEST_DOC_DATE}`);
    const reversal = after.lines.filter((item) => item.sourceType === "VX" && item.sourceId === expense.id);
    expect(reversal.map((item) => [Number(item.debit), Number(item.credit)])).toEqual(
      expect.arrayContaining([
        [0, 7.25],
        [7.25, 0],
      ]),
    );
  });
});
