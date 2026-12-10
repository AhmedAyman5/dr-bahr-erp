// العربيات (Week 7, prompt 71): the list, the vehicle form, a vehicle's page (documents, delete refused). ALWAYS
// mocked: every POST /vehicles takes a custody account code under 1106 that is never given again (99 at most), so a
// real test would use them up. The GETs are mocked too (fake records), no backend needed.
import { test, expect, allowConsoleErrorOnce } from "./helpers";
import { BRANCH, WAREHOUSE } from "./fake-records";
import { CORS, SALES_USER, mockGet, openMocked } from "./permission-fixtures";
import { addDaysToDay, todayDay } from "../src/utils/dates.js";

const EMPTY_PAGE = { items: [], meta: { page: 1, pageSize: 10, total: 0, totalPages: 0 } };
const DRIVER = { id: "e1", code: "EMP-1", fullName: "سعيد محمود", branchId: "b1" };

function day(offset) {
  return `${addDaysToDay(todayDay(), offset)}T00:00:00.000Z`;
}

// A vehicle as GET /vehicles/:id answers it (vehicles.txt: the object + documents, stock, custodyBalance, users).
function vehicleDetails(changes = {}) {
  return {
    id: "v1",
    code: "VEH-1",
    plateNumber: "ن ص ر 1234",
    name: "ربع نقل",
    brand: "Hyundai",
    model: null,
    year: 2022,
    capacityKg: "1500",
    branchId: "b1",
    driverId: "e1",
    status: "ACTIVE",
    currentOdometer: 50000,
    purchaseDate: null,
    purchasePrice: null,
    warehouseId: "w9",
    custodyAccountId: "acc-v1",
    notes: null,
    createdDate: "2026-12-09T20:27:44.257Z",
    modifiedDate: "2026-12-09T20:27:44.257Z",
    createdByUser: { id: "u1", username: "admin" },
    modifiedByUser: null,
    branch: BRANCH,
    driver: { ...DRIVER, drivingLicenseNumber: "DL-778899", drivingLicenseExpiry: "2026-12-31T00:00:00.000Z" },
    warehouse: { id: "w9", name: "عربية ن ص ر 1234", branchId: "b1" },
    custodyAccount: { id: "acc-v1", code: "110601", name: "عهدة عربية ن ص ر 1234" },
    documents: [],
    stock: [],
    custodyBalance: "500.00",
    ...changes,
  };
}

function document(id, type, number, expiryOffset) {
  return { id, vehicleId: "v1", type, number, issueDate: null, expiryDate: day(expiryOffset), notes: null };
}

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

async function mockDetails(page, vehicle) {
  await mockGet(page, "/vehicles/v1", vehicle);
  await mockGet(page, "/branch", [BRANCH]);
  await mockGet(page, "/inventory", [WAREHOUSE]);
  await mockGet(page, "/vehicle-expenses", EMPTY_PAGE);
  await mockGet(page, "/vehicle-days", EMPTY_PAGE);
  await mockGet(page, "/employees/branch/b1", [DRIVER]);
}

test("عربية جديدة: the body has the form's fields only (no warehouseId / custodyAccountId / code), then the vehicle's page", async ({
  page,
}) => {
  await openMocked(page, "/vehicles", async () => {
    await mockGet(page, "/vehicles", []);
    await mockGet(page, "/branch", [BRANCH]);
    await mockGet(page, "/employees/branch/b1", [DRIVER]);
    await mockDetails(page, vehicleDetails());
  });
  await expect(page.getByText("لا توجد عربيات بعد")).toBeVisible();
  const posted = await mockWrite(page, "POST", "/vehicles", 201, vehicleDetails());

  await page.getByRole("main").getByRole("button", { name: "عربية جديدة" }).first().click();
  const dialog = page.getByRole("dialog", { name: "عربية جديدة" });
  await expect(dialog.getByText("البرنامج بيعمل للعربية مخزن وحساب عهدة لوحدهم أول ما تحفظ.")).toBeVisible();
  // The only branch is chosen by itself → its employees are the drivers.
  await expect(dialog.getByLabel("الفرع")).toHaveValue("b1");
  await dialog.getByLabel("رقم اللوحة").fill("ن ص ر 1234");
  await dialog.getByLabel("الاسم / النوع").fill("ربع نقل");
  await dialog.getByLabel("السواق").selectOption("e1");
  await dialog.getByLabel("العداد الحالي (كم)").fill("50000");
  await dialog.getByLabel("سنة الصنع").fill("2022");
  await dialog.getByRole("button", { name: "حفظ" }).click();

  await expect(page).toHaveURL(/\/vehicles\/v1$/);
  expect(posted).toEqual([
    { plateNumber: "ن ص ر 1234", name: "ربع نقل", branchId: "b1", driverId: "e1", status: "ACTIVE", currentOdometer: 50000, year: 2022 },
  ]);
  await expect(page.getByText("تمت إضافة العربية ن ص ر 1234")).toBeVisible();
});

test("تعديل: PATCH sends only the changed fields; a branch change clears the driver", async ({ page }) => {
  const otherBranch = { id: "b2", code: "branch-2", name: "فرع المعادي" };
  await openMocked(page, "/vehicles/v1", async () => {
    await mockDetails(page, vehicleDetails());
    await mockGet(page, "/branch", [BRANCH, otherBranch]);
    await mockGet(page, "/employees/branch/b2", []);
  });
  allowConsoleErrorOnce(page, /status of 400/);
  const patched = await mockWrite(page, "PATCH", "/vehicles/v1", 400, {
    statusCode: 400,
    message: "The vehicle's custody balance is 50.00: settle it before changing the branch",
    error: "Bad Request",
    code: "BAD_REQUEST",
    field: "branchId",
  });

  await page.getByRole("button", { name: "تعديل" }).click();
  const dialog = page.getByRole("dialog", { name: "تعديل العربية ن ص ر 1234" });
  await expect(dialog.getByLabel("السواق")).toHaveValue("e1");
  await dialog.getByLabel("الفرع").selectOption("b2");
  await expect(dialog.getByLabel("السواق")).toHaveValue("");
  await dialog.getByRole("button", { name: "حفظ" }).click();

  // driverId: null goes WITH the new branch (vehicles.txt 4); the server's refusal by its message → Arabic.
  expect(patched).toEqual([{ branchId: "b2", driverId: null }]);
  await expect(dialog.getByText("رصيد عهدة العربية مش صفر: سوّيه الأول قبل تغيير الفرع")).toBeVisible();
});

test("المستندات: ended = red «خلص», within 30 days = amber «باقي N أيام», later = plain", async ({ page }) => {
  const documents = [
    document("d1", "INSPECTION", "FX-1", -3),
    document("d2", "INSURANCE", "INS-9031", 10),
    document("d3", "VEHICLE_LICENSE", "RT-55120", 200),
  ];
  await openMocked(page, "/vehicles/v1", () => mockDetails(page, vehicleDetails({ documents })));
  const card = page.getByRole("main").locator("section", { hasText: "إضافة مستند" });
  const rows = card.locator("tbody tr");
  await expect(rows).toHaveCount(3);

  await expect(rows.nth(0).getByText("خلص", { exact: true })).toHaveClass(/text-red-700/);
  await expect(rows.nth(1).getByText("باقي 10 أيام")).toHaveClass(/text-amber-700/);
  await expect(rows.nth(2).getByText(/^باقي|^خلص$/)).toHaveCount(0);

  // «تجديد» = PATCH /vehicle-documents/:id with the new expiryDate only.
  const renewed = await mockWrite(page, "PATCH", "/vehicle-documents/d2", 200, document("d2", "INSURANCE", "INS-9031", 375));
  await rows.nth(1).getByRole("button", { name: "تجديد" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("تاريخ الانتهاء الجديد").fill("20/12/2027");
  await dialog.getByRole("button", { name: "تجديد" }).click();
  await expect(dialog).toHaveCount(0);
  expect(renewed).toEqual([{ expiryDate: "2027-12-20" }]);
});

test("حذف: a vehicle with activity is refused → «خلّيها متوقفة» = PATCH status INACTIVE", async ({ page }) => {
  await openMocked(page, "/vehicles/v1", () => mockDetails(page, vehicleDetails()));
  allowConsoleErrorOnce(page, /status of 400/);
  await mockWrite(page, "DELETE", "/vehicles/v1", 400, {
    statusCode: 400,
    message: "The vehicle has activity: set its status to INACTIVE instead",
    error: "Bad Request",
    code: "BAD_REQUEST",
    field: "id",
  });
  const stopped = await mockWrite(page, "PATCH", "/vehicles/v1", 200, vehicleDetails({ status: "INACTIVE" }));

  await page.getByRole("main").getByRole("button", { name: "حذف", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "حذف العربية" }).click();
  await expect(page.getByText("العربية عليها حركة: خلّي حالتها «متوقفة» بدل المسح")).toBeVisible();
  await expect(page).toHaveURL(/\/vehicles\/v1$/);

  await page.getByRole("button", { name: "خلّيها متوقفة" }).click();
  expect(stopped).toEqual([{ status: "INACTIVE" }]);
  await expect(page.getByText("العربية ن ص ر 1234 بقت «متوقفة»")).toBeVisible();
});

test("بياع (vehicles.view only): the list and a vehicle read only, no expenses", async ({ page }) => {
  await openMocked(
    page,
    "/vehicles",
    async () => {
      await mockGet(page, "/vehicles", [vehicleDetails()]);
      await mockGet(page, "/branch", [BRANCH]);
      await mockDetails(page, vehicleDetails({ documents: [document("d2", "INSURANCE", "INS-9031", 10)] }));
    },
    SALES_USER,
  );
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "ن ص ر 1234", exact: true })).toBeVisible();
  await expect(main.getByRole("button", { name: "عربية جديدة" })).toHaveCount(0);
  // Scoped (no branches.all): no الفرع filter.
  await expect(main.getByLabel("الفرع")).toHaveCount(0);

  await main.getByRole("link", { name: "ن ص ر 1234", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /العربية ن ص ر 1234/ })).toBeVisible();
  await expect(main.getByText("INS-9031")).toBeVisible();
  for (const name of ["تعديل", "حذف", "إضافة مستند", "تجديد"]) {
    await expect(main.getByRole("button", { name, exact: true }), name).toHaveCount(0);
  }
  await expect(main.getByText("مصروفاتها")).toHaveCount(0);
  await expect(page.getByRole("navigation").getByRole("link", { name: "مصروفات العربيات" })).toHaveCount(0);
});
