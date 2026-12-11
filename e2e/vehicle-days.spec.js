// يوميات العربيات (Week 7, prompt 72): the close dialog, the deliveries and a read-only user (mocked), then the money
// of one real day (real API). Docs: ../backend/doc/week7/vehicle-days.txt + week7flow.txt (W7-10 … W7-21, §11.4).
//
// "with backend" uses the real local API (Docker; skipped when it is down) and the ONE permanent test vehicle
// (getE2eVehicle). Its day is dated 2001 (TEST_DOC_DATE: VD-2001-…, the server accepts any date that is not before the
// vehicle's last CLOSED day; the test days are always cancelled, so 2001 stays free) with "e2e-<tag>" in its notes.
// The custody gets money with a POSTED payment voucher of the same date (1101 → the custody, party «حساب آخر»), so
// the day expects something; the day is closed with handed = expected (no shortage) into الخزنة الرئيسية, then
// cancelled, then the voucher is cancelled: net 0 everywhere. Never an end odometer (the vehicle row never changes).
// Before each test: every e2e day of the vehicle left by a crashed run is cancelled (POSTED, newest first) or deleted
// (DRAFT), and its vouchers ("e2e-vd-" in the notes) too. The leftover check allows a NEW day only POSTED / CANCELLED.
import {
  test,
  expect,
  allowConsoleErrorOnce,
  setSession,
  isApiUp,
  apiLogin,
  createByApi,
  getE2eVehicle,
  lockPermanentVan,
  unlockPermanentVan,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
  typedDate,
} from "./helpers";
import { BRANCH } from "./fake-records";
import { CORS, STOREKEEPER_USER, mockGet, openMocked } from "./permission-fixtures";

test.use({ timezoneId: "Africa/Cairo" });

const MAIN_CASH = { id: "acc-1101", code: "1101", name: "الخزنة الرئيسية", parentId: "acc-11", isCash: true };
const BANK = { id: "acc-b1", code: "110201", name: "بنك مصر", parentId: "acc-1102", isCash: true };
const CUSTODY = { id: "acc-v1", code: "110601", name: "عهدة عربية ن ص ر 1234", parentId: "acc-1106", isCash: true };
const OTHER_CUSTODY = { id: "acc-v2", code: "110602", name: "عهدة عربية ق ل م 55", parentId: "acc-1106", isCash: true };
const DRIVER = { id: "e1", code: "EMP-1", fullName: "سعيد محمود", branchId: "b1" };
const SHIFA = { id: "c2", code: "CUS-2", name: "صيدلية الشفاء" };
const NOUR = { id: "c1", code: "CUS-1", name: "سوبر ماركت النور" };

function invoice(id, code, customer, netTotal) {
  return { id, code, invoiceDate: "2026-11-30T00:00:00.000Z", status: "POSTED", netTotal, customer };
}

// A day as GET /vehicle-days/:id answers it (vehicle-days.txt 3), the story's W7-19 numbers by default.
function fakeDay(changes = {}, summaryChanges = {}) {
  return {
    id: "d1",
    code: "VD-2026-000001",
    dayDate: "2026-12-07T00:00:00.000Z",
    status: "DRAFT",
    vehicleId: "v1",
    branchId: "b1",
    driverId: "e1",
    odometerStart: 50000,
    odometerEnd: null,
    handedAmount: null,
    cashAccountId: null,
    goodsShortageAmount: "0",
    expectedAmount: null,
    cashShortage: null,
    notes: null,
    journalEntryId: null,
    vehicle: { id: "v1", code: "VEH-1", plateNumber: "ن ص ر 1234", name: "ربع نقل" },
    driver: DRIVER,
    branch: BRANCH,
    cashAccount: null,
    journalEntry: null,
    deliveries: [],
    createdDate: "2026-12-07T06:00:00.000Z",
    modifiedDate: "2026-12-07T06:00:00.000Z",
    createdByUser: { id: "u1", username: "admin" },
    modifiedByUser: null,
    postedByUser: null,
    cancelledByUser: null,
    summary: {
      loads: [],
      unloads: [],
      sales: { count: 0, netTotal: "0.00", paid: "0.00", remaining: "0.00", invoices: [] },
      returns: { count: 0, netTotal: "0.00", refund: "0.00", returns: [] },
      counts: [],
      deliveries: [],
      custody: {
        opening: "0.00",
        lines: [
          { sourceType: "PV", sourceCode: "PV-2026-000003", description: "سند صرف - عهدة سعيد", in: "500.00", out: "0.00" },
          { sourceType: "SI", sourceCode: "SI-2026-000005", description: "مقبوض مع الفاتورة", in: "500.00", out: "0.00" },
          { sourceType: "RV", sourceCode: "RV-2026-000002", description: "سند قبض - صيدلية الشفاء", in: "300.00", out: "0.00" },
          { sourceType: "VX", sourceCode: "VX-2026-000003", description: "مصروف عربية - بنزين", in: "0.00", out: "390.00" },
        ],
        in: "1300.00",
        out: "390.00",
        expected: "910.00",
      },
      vanStock: [],
      km: null,
      driverCharge: "0.00",
      ...summaryChanges,
    },
    ...changes,
  };
}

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
};

// Answers one method of <pathname> and keeps every body sent (the other methods go on to the earlier mocks).
async function mockWrite(page, method, pathname, status, data) {
  const bodies = [];
  await page.route(
    (url) => url.pathname === pathname,
    (route) => {
      if (route.request().method() !== method) return route.fallback();
      bodies.push(route.request().postDataJSON() ?? null);
      const json = status < 300 ? { message: "ok", data: typeof data === "function" ? data(bodies.at(-1)) : data } : data;
      return route.fulfill({ status, headers: CORS, json });
    },
  );
  return bodies;
}

async function openDay(page, day, user) {
  await openMocked(
    page,
    "/vehicle-days/d1",
    async () => {
      await mockGet(page, "/vehicle-days/d1", day);
      await mockGet(page, "/vehicles/v1", VEHICLE);
      await mockGet(page, "/accounts/cash", [MAIN_CASH, BANK, CUSTODY, OTHER_CUSTODY]);
    },
    user,
  );
  await expect(page.getByRole("heading", { level: 1, name: /يومية عربية VD-2026-000001/ })).toBeVisible();
}

test("قفل اليومية: expected read only, live العجز / زيادة, no custody box offered, PATCH then post", async ({ page }) => {
  await openDay(page, fakeDay());
  const main = page.getByRole("main");
  await expect(main.getByText("المفروض معاه").first()).toBeVisible();
  await expect(main.getByText("910.00").first()).toBeVisible();

  const patches = await mockWrite(page, "PATCH", "/vehicle-days/d1", 200, (body) => fakeDay({ ...body, handedAmount: "900" }));
  const posts = await mockWrite(
    page,
    "POST",
    "/vehicle-days/d1/post",
    201,
    fakeDay(
      {
        status: "POSTED",
        handedAmount: "900",
        expectedAmount: "910",
        cashShortage: "10",
        journalEntryId: "je1",
        journalEntry: { id: "je1", code: "JE-2026-000028" },
      },
      { driverCharge: "10.00" },
    ),
  );

  await page.getByRole("button", { name: "قفل اليومية" }).click();
  const dialog = page.getByRole("dialog");
  // The receiving box: الخزنة + البنك only, never a vehicle custody (this van's or another's).
  const box = dialog.getByLabel("الخزنة اللي استلمت");
  await expect(box.locator("option")).toHaveText(["خزنة الفرع (تلقائي)", "1101 — الخزنة الرئيسية", "110201 — بنك مصر"]);
  // No count difference → no «عجز بضاعة على السواق».
  await expect(dialog.getByLabel("عجز بضاعة على السواق")).toHaveCount(0);

  const handed = dialog.getByLabel("سلّم كام؟");
  await handed.fill("900");
  await expect(dialog.getByRole("status")).toContainText("عجز على السواق");
  await expect(dialog.getByRole("status")).toContainText("10.00");
  await expect(dialog.getByRole("status")).toHaveClass(/text-red-700/);
  await handed.fill("950");
  await expect(dialog.getByRole("status")).toContainText("زيادة عهدة");
  await expect(dialog.getByRole("status")).toContainText("40.00");
  await handed.fill("910");
  await expect(dialog.getByRole("status")).toContainText("مفيش عجز");
  await handed.fill("900");
  await box.selectOption("acc-1101");

  // The end odometer can't go below the start.
  await dialog.getByLabel("عداد آخر اليوم (كم)").fill("49000");
  await dialog.getByRole("button", { name: "قفل اليومية" }).click();
  await expect(dialog.getByText(/أكبر من أو يساوي|أقل من عداد أول اليوم/)).toBeVisible();
  await dialog.getByLabel("عداد آخر اليوم (كم)").fill("50240");

  await dialog.getByRole("button", { name: "قفل اليومية" }).click();
  await expect(dialog.getByText("قفل اليومية هيعمل قيد التسوية. متأكد؟")).toBeVisible();
  await dialog.getByRole("button", { name: "قفل اليومية" }).click();

  await expect(page.getByText("تم قفل اليومية VD-2026-000001 وعمل قيد التسوية")).toBeVisible();
  expect(patches).toEqual([{ handedAmount: 900, cashAccountId: "acc-1101", goodsShortageAmount: 0, odometerEnd: 50240 }]);
  expect(posts).toHaveLength(1);
  await expect(page.getByRole("heading", { level: 1 }).getByText("مقفولة")).toBeVisible();
  await expect(main.getByText("المطلوب من السواق")).toBeVisible();
  await expect(page.getByRole("link", { name: "عرض القيد" })).toBeVisible();
  await expect(page.getByRole("button", { name: "إلغاء اليومية" })).toBeVisible();
});

test("قفل اليومية: a negative custody locks «سلّم كام؟» on 0 («هيترد للسواق»); a count difference shows the goods field", async ({
  page,
}) => {
  const custody = {
    opening: "0.00",
    lines: [{ sourceType: "VX", sourceCode: "VX-2026-000009", description: "بنزين", in: "0.00", out: "50.00" }],
    in: "0.00",
    out: "50.00",
    expected: "-50.00",
  };
  const counts = [{ id: "sc1", code: "SC-2026-000002", lines: [{ product: { id: "p1", code: "PRD-1", name: "فرشة" }, difference: "-1" }] }];
  await openDay(page, fakeDay({}, { custody, counts }));
  await page.getByRole("button", { name: "قفل اليومية" }).click();
  const dialog = page.getByRole("dialog");
  const handed = dialog.getByLabel("سلّم كام؟");
  await expect(handed).toHaveValue("0");
  await expect(handed).toHaveAttribute("readonly", "");
  await expect(dialog.getByText(/هيترد\s+للسواق/)).toBeVisible();
  await expect(dialog.getByRole("status")).toContainText("زيادة عهدة");
  await expect(dialog.getByLabel("عجز بضاعة على السواق")).toHaveValue("0");
});

test("قفل اليومية: the PATCH saved but the post refused → the error, the day stays open", async ({ page }) => {
  allowConsoleErrorOnce(page, /status of 400/);
  await openDay(page, fakeDay());
  await mockWrite(page, "PATCH", "/vehicle-days/d1", 200, fakeDay({ handedAmount: "910" }));
  await mockWrite(page, "POST", "/vehicle-days/d1/post", 400, {
    statusCode: 400,
    message: "The vehicle has a later closed day (VD-2026-000002, 2026-12-08)",
    error: "Bad Request",
    code: "BAD_REQUEST",
    field: "dayDate",
  });
  await page.getByRole("button", { name: "قفل اليومية" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("سلّم كام؟").fill("910");
  await dialog.getByRole("button", { name: "قفل اليومية" }).click();
  await dialog.getByRole("button", { name: "قفل اليومية" }).click();
  await expect(dialog.getByText(/الأرقام اتحفظت، بس اليومية لسه مفتوحة/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 }).getByText("مفتوحة")).toBeVisible();
});

test("التوصيلات: every change PUTs the WHOLE list (tick, add, remove)", async ({ page }) => {
  const delivered = {
    id: "dl1",
    salesInvoiceId: "si3",
    delivered: false,
    notes: null,
    salesInvoice: { ...invoice("si3", "SI-2026-000003", SHIFA, "779.76") },
  };
  await openDay(page, fakeDay({ deliveries: [delivered] }));
  await mockGet(page, "/sales-invoices", {
    items: [invoice("si3", "SI-2026-000003", SHIFA, "779.76"), invoice("si5", "SI-2026-000005", NOUR, "809.40")],
    meta: { page: 1, pageSize: 100, total: 2, totalPages: 1 },
  });
  // The server answers the day with the list it got (its invoices looked up by id).
  const invoices = { si3: invoice("si3", "SI-2026-000003", SHIFA, "779.76"), si5: invoice("si5", "SI-2026-000005", NOUR, "809.40") };
  const puts = await mockWrite(page, "PUT", "/vehicle-days/d1/deliveries", 200, (body) =>
    fakeDay({
      deliveries: body.deliveries.map((item, index) => ({
        id: `dl${index}`,
        ...item,
        salesInvoice: invoices[item.salesInvoiceId],
      })),
    }),
  );
  const main = page.getByRole("main");

  // The tick follows the SERVER's answer (the PUT), not the click: click, then wait for it (check() expects the box to
  // flip at once and fails when the mocked answer is slow, e.g. with 2 workers).
  const tick = main.getByRole("checkbox", { name: "اتسلّمت SI-2026-000003" });
  await tick.click();
  await expect.poll(() => puts.length).toBe(1);
  await expect(tick).toBeChecked();
  expect(puts[0]).toEqual({ deliveries: [{ salesInvoiceId: "si3", delivered: true, notes: null }] });

  await main.getByRole("button", { name: "إضافة فاتورة" }).click();
  const picker = main.getByRole("combobox", { name: /فاتورة بيع مُرحّلة من فرع اليومية/ });
  await picker.click();
  // The invoice already in the list is not offered again.
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(1);
  await page.getByRole("listbox").getByRole("option", { name: /SI-2026-000005/ }).click();
  await main.getByRole("button", { name: "إضافة", exact: true }).click();
  await expect.poll(() => puts.length).toBe(2);
  expect(puts[1]).toEqual({
    deliveries: [
      { salesInvoiceId: "si3", delivered: true, notes: null },
      // A new invoice starts ticked (week7flow W7-15): untick it when it comes back.
      { salesInvoiceId: "si5", delivered: true, notes: null },
    ],
  });

  await main.getByRole("button", { name: "شيل SI-2026-000003 من التوصيلات" }).click();
  await expect.poll(() => puts.length).toBe(3);
  expect(puts[2]).toEqual({ deliveries: [{ salesInvoiceId: "si5", delivered: true, notes: null }] });
  await expect(main.getByRole("checkbox", { name: "اتسلّمت SI-2026-000003" })).toHaveCount(0);
});

test("أمين مخزن (vehicle-days.view only): the list and a day read only", async ({ page }) => {
  const delivered = {
    id: "dl1",
    salesInvoiceId: "si3",
    delivered: true,
    notes: null,
    salesInvoice: invoice("si3", "SI-2026-000003", SHIFA, "779.76"),
  };
  await openMocked(
    page,
    "/vehicle-days",
    async () => {
      await mockGet(page, "/vehicle-days", { items: [fakeDay()], meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 } });
      await mockGet(page, "/vehicles", [VEHICLE]);
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/vehicle-days/d1", fakeDay({ deliveries: [delivered] }));
      await mockGet(page, "/vehicles/v1", VEHICLE);
    },
    STOREKEEPER_USER,
  );
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "VD-2026-000001" })).toBeVisible();
  await expect(main.getByRole("button", { name: "فتح يومية" })).toHaveCount(0);
  // Scoped (no branches.all): no الفرع filter.
  await expect(main.getByLabel("الفرع")).toHaveCount(0);

  await main.getByRole("link", { name: "VD-2026-000001" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /يومية عربية VD-2026-000001/ })).toBeVisible();
  for (const name of ["تعديل", "حذف", "قفل اليومية", "إضافة فاتورة"]) {
    await expect(main.getByRole("button", { name, exact: true }), name).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "تحديث" })).toBeVisible();
  await expect(main.getByRole("checkbox")).toHaveCount(0);
  await expect(main.getByText("✓ اتسلّمت")).toBeVisible();
  // The shortcuts follow his keys: transfers + counts yes, vouchers / invoices / expenses no.
  await expect(main.getByRole("link", { name: "تحميل" })).toBeVisible();
  for (const name of ["عهدة الصبح", "بيع", "تحصيل", "بنزين"]) {
    await expect(main.getByRole("link", { name, exact: true }), name).toHaveCount(0);
  }
});

test.describe("with backend", () => {
  let token;
  let tag;
  let request;
  let vehicle;

  const headers = () => ({ Authorization: `Bearer ${token}` });
  const tagText = () => `e2e-vd-${tag}`;

  async function apiGet(path) {
    const response = await request.get(`${API_URL}${path}`, { headers: headers() });
    return (await response.json()).data;
  }

  async function apiPost(path) {
    return request.post(`${API_URL}${path}`, { headers: headers() });
  }

  // Every e2e day of the permanent vehicle (any run): POSTED cancelled newest first (only the last closed day can be
  // cancelled), DRAFT deleted; then the e2e-vd vouchers: POSTED cancelled, DRAFT deleted.
  async function cleanUp() {
    const { items: days } = await apiGet(`/vehicle-days?vehicleId=${vehicle.id}&pageSize=100`);
    const testDays = (days ?? []).filter((day) => String(day.notes ?? "").includes("e2e-"));
    for (const day of testDays.filter((item) => item.status === "POSTED")) await apiPost(`/vehicle-days/${day.id}/cancel`);
    for (const day of testDays.filter((item) => item.status === "DRAFT")) {
      await request.delete(`${API_URL}/vehicle-days/${day.id}`, { headers: headers() });
    }
    const { items: vouchers } = await apiGet(`/payment-vouchers?search=${encodeURIComponent("e2e-vd-")}&pageSize=100`);
    for (const voucher of vouchers ?? []) {
      if (!String(voucher.notes ?? "").includes("e2e-vd-")) continue;
      if (voucher.status === "POSTED") await apiPost(`/payment-vouchers/${voucher.id}/cancel`);
      if (voucher.status === "DRAFT") await request.delete(`${API_URL}/payment-vouchers/${voucher.id}`, { headers: headers() });
    }
  }

  test.beforeEach(async ({ page, request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    // One test at a time on the permanent vehicle's days (oracle-fleet.spec.js too): released in afterEach. The wait
    // counts in the test's time: 4 minutes for the lock + the test's own 90 s.
    test.setTimeout(330_000);
    await lockPermanentVan();
    request = apiRequest;
    tag = randomTag();
    const session = await apiLogin(apiRequest);
    token = session.access_token;
    vehicle = await getE2eVehicle(apiRequest, token);
    await cleanUp();
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    try {
      if (token && vehicle) await cleanUp();
    } finally {
      tag = undefined;
      unlockPermanentVan();
    }
  });

  test("a real day: open → the custody voucher in the summary → close with handed = expected → the entry → cancel", async ({
    page,
  }) => {
    test.setTimeout(330_000); // = beforeEach's (the lock wait is part of it)
    const drivers = await apiGet(`/employees/branch/${vehicle.branchId}`);
    test.skip(!drivers?.length, "the permanent vehicle's branch has no employee to drive it");
    const driver = drivers[0];
    const custodyBefore = Number((await apiGet(`/vehicles/${vehicle.id}`)).custodyBalance);

    // Money into the custody on the day's date: a POSTED payment voucher 1101 → the custody (party «حساب آخر»).
    const voucher = await createByApi(request, token, "/payment-vouchers", {
      voucherDate: TEST_DOC_DATE,
      branchId: vehicle.branchId,
      cashAccountId: "acc-1101",
      partyType: "ACCOUNT",
      accountId: vehicle.custodyAccountId,
      amount: 37.25,
      notes: `${tagText()} عهدة الصبح`,
    });
    const posted = await apiPost(`/payment-vouchers/${voucher.id}/post`);
    expect(posted.ok(), "the custody voucher posts").toBeTruthy();

    // Open the day from the list (the modal).
    await page.goto("/vehicle-days");
    // The header's button (an empty list shows a second one in its empty state).
    await page.getByRole("button", { name: "فتح يومية" }).first().click();
    const dialog = page.getByRole("dialog");
    const vehicleSelect = dialog.getByRole("combobox", { name: /^العربية/ });
    await vehicleSelect.fill(vehicle.plateNumber);
    await page.getByRole("listbox").getByRole("option", { name: new RegExp(vehicle.plateNumber) }).first().click();
    await dialog.getByLabel("تاريخ اليومية").fill(typedDate(TEST_DOC_DATE));
    await dialog.getByLabel("السواق").selectOption(driver.id);
    await expect(dialog.getByLabel("عداد أول اليوم (كم)")).toHaveValue(String(vehicle.currentOdometer));
    await dialog.getByLabel("ملاحظات").fill(tagText());
    await dialog.getByRole("button", { name: "فتح اليومية" }).click();

    await expect(page.getByText(/تم فتح اليومية VD-2001-\d+/)).toBeVisible();
    const dayId = page.url().split("/").at(-1);
    const day = await apiGet(`/vehicle-days/${dayId}`);
    expect(day.status).toBe("DRAFT");
    const expected = Number(day.summary.custody.expected);
    // The voucher is a custody line of the day (+ whatever the custody had before: the opening).
    const line = day.summary.custody.lines.find((item) => item.sourceCode === voucher.code);
    expect(line, "the custody voucher is in the summary").toBeTruthy();
    expect(Number(line.in)).toBe(37.25);
    // SMALL_EDITS_AFTER_WEEK7 edit 1: a document cancelled on the same day (earlier runs) is hidden with its
    // reversal → the lines / in / out are the LIVE documents only (this voucher), and opening + in − out = expected.
    expect(day.summary.custody.lines, "only the live voucher is listed").toHaveLength(1);
    expect(Number(day.summary.custody.in)).toBe(37.25);
    expect(Number(day.summary.custody.out)).toBe(0);
    expect(expected).toBeCloseTo(Number(day.summary.custody.opening) + 37.25, 2);
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: voucher.code })).toBeVisible();

    // Close: handed = expected → no shortage, into الخزنة الرئيسية.
    await page.getByRole("button", { name: "قفل اليومية" }).click();
    const close = page.getByRole("dialog");
    await close.getByLabel("سلّم كام؟").fill(expected.toFixed(2));
    await expect(close.getByRole("status")).toContainText("مفيش عجز");
    await close.getByLabel("الخزنة اللي استلمت").selectOption("acc-1101");
    await close.getByRole("button", { name: "قفل اليومية" }).click();
    await close.getByRole("button", { name: "قفل اليومية" }).click();
    await expect(page.getByText(/تم قفل اليومية VD-2001-\d+ وعمل قيد التسوية/)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 }).getByText("مقفولة")).toBeVisible();

    // The settlement entry: 1101 debit = expected, the custody credit = expected, nothing on 1107 (no shortage).
    const closed = await apiGet(`/vehicle-days/${dayId}`);
    expect(Number(closed.expectedAmount)).toBeCloseTo(expected, 2);
    expect(Number(closed.cashShortage)).toBe(0);
    expect(closed.journalEntry, "a closed day with money has its entry").toBeTruthy();
    const entry = await apiGet(`/journal-entries/${closed.journalEntry.id}`);
    const lines = entry.lines.map((item) => ({ account: item.account.id, debit: Number(item.debit), credit: Number(item.credit) }));
    expect(lines).toEqual(
      expect.arrayContaining([
        { account: "acc-1101", debit: expected, credit: 0 },
        { account: vehicle.custodyAccountId, debit: 0, credit: expected },
      ]),
    );
    expect(lines.some((item) => item.account === "acc-1107"), "no shortage = nothing on the driver").toBe(false);
    // The custody is back where it was before the voucher.
    expect(Number((await apiGet(`/vehicles/${vehicle.id}`)).custodyBalance)).toBeCloseTo(custodyBefore, 2);

    // Cancel the day → CANCELLED, the entry reversed (the voucher's 37.25 is in the custody again).
    await page.getByRole("button", { name: "إلغاء اليومية" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "إلغاء اليومية" }).click();
    await expect(page.getByText(/تم إلغاء اليومية VD-2001-\d+ وعكس قيد التسوية/)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 }).getByText("ملغية")).toBeVisible();
    await expect(page.getByRole("link", { name: "عرض القيود" })).toBeVisible();
    expect((await apiGet(`/vehicle-days/${dayId}`)).status).toBe("CANCELLED");
    expect(Number((await apiGet(`/vehicles/${vehicle.id}`)).custodyBalance)).toBeCloseTo(custodyBefore + 37.25, 2);
    expect((await apiGet(`/vehicles/${vehicle.id}`)).currentOdometer, "the vehicle row never changes").toBe(
      vehicle.currentOdometer,
    );
  });
});
