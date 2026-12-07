// Week 5 permissions on the frontend: the Sidebar + the page guard (routes/pagePermissions.js), GET /auth/me on load,
// 401 → login with "انتهت الجلسة", the Header's role name and "تغيير كلمة المرور". No backend: fake sessions
// (setFakeSession mocks GET /auth/me) and EVERY other API call mocked (mockOtherApi: 404 unless a test says otherwise).
import {
  test,
  expect,
  setFakeSession,
  getStoredToken,
  FAKE_USER,
  SALES_PERMISSIONS,
  VIEWER_PERMISSIONS,
  API_URL,
  WEEK4_PAGES,
} from "./helpers";

const NO_PERMISSION = "ليس لديك صلاحية لعرض هذه الصفحة";
const SESSION_EXPIRED = "انتهت الجلسة، من فضلك سجّل الدخول مرة أخرى";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };

const SALES_USER = {
  id: "e2e-sales",
  username: "e2e-sales",
  branchId: "b1",
  role: { id: "role-sales", name: "بياع", isSuperAdmin: false },
  permissions: SALES_PERMISSIONS,
};
const VIEWER_USER = {
  id: "e2e-viewer",
  username: "e2e-viewer",
  branchId: "b1",
  role: { id: "role-viewer", name: "عرض فقط", isSuperAdmin: false },
  permissions: VIEWER_PERMISSIONS,
};

const SALES_LINKS = [
  "الرئيسية",
  "الأصناف",
  "أرصدة المخزون",
  "حركات المخزون",
  "كارت الصنف",
  "عروض أسعار البيع",
  "فواتير البيع",
  "العملاء",
];

const ALL_LINKS = [
  "الرئيسية",
  "الفروع",
  "المخازن",
  "التصنيفات",
  "الوحدات",
  "العملات",
  "الأصناف",
  "أرصدة المخزون",
  "حركات المخزون",
  "كارت الصنف",
  "التحويلات المخزنية",
  "الجرد",
  "عروض أسعار الشراء",
  "فواتير الشراء",
  "مرتجعات الشراء",
  "عروض أسعار البيع",
  "فواتير البيع",
  "مرتجعات البيع",
  "دليل الحسابات",
  "القيود اليومية",
  "سندات القبض",
  "سندات الصرف",
  "ميزان المراجعة",
  "فحص السلامة",
  "العملاء",
  "الموردين",
  "الموظفين",
  "المستخدمين",
  "الأدوار والصلاحيات",
  "سجل العمليات",
];

// Every API call not mocked by the test answers 404 (registered FIRST: the routes added later win).
async function mockOtherApi(page) {
  await page.route(
    (url) => url.origin === API_URL,
    (route) =>
      route.fulfill({
        status: 404,
        headers: CORS,
        json: { statusCode: 404, message: "Not Found", error: "Not Found", code: "NOT_FOUND", field: null },
      }),
  );
}

async function mockStatus(page, pathname, status, body) {
  await page.route(
    (url) => url.origin === API_URL && url.pathname === pathname,
    (route) => route.fulfill({ status, headers: CORS, json: body }),
  );
}

const UNAUTHORIZED = { statusCode: 401, message: "Unauthorized", error: "Unauthorized", code: "UNAUTHORIZED", field: null };

// Records every API request except GET /auth/me.
function recordApiRequests(page) {
  const requests = [];
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.origin === API_URL && url.pathname !== "/auth/me") requests.push(`${req.method()} ${url.pathname}`);
  });
  return requests;
}

async function expectRefused(page, path) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: NO_PERMISSION }), path).toBeVisible();
}

test("بياع: the Sidebar shows only the role's pages; other pages are refused without any API call", async ({ page }) => {
  await mockOtherApi(page);
  await setFakeSession(page, SALES_USER);
  const apiRequests = recordApiRequests(page);

  await page.goto("/");
  const nav = page.getByRole("navigation");
  await expect(nav.getByRole("link")).toHaveText(SALES_LINKS);
  // Groups left without links are hidden (no titles either); the others keep their title.
  for (const title of ["البيانات الأساسية", "المشتريات", "الموظفين والمستخدمين"]) {
    await expect(nav.getByText(title, { exact: true })).toHaveCount(0);
  }
  await expect(nav.getByText("الحسابات", { exact: true })).toHaveCount(0);
  await expect(nav.getByText("الأصناف والمخزون", { exact: true })).toBeVisible();
  await expect(nav.getByText("المبيعات", { exact: true })).toBeVisible();
  await expect(page.getByRole("banner")).toContainText("e2e-sales");
  await expect(page.getByRole("banner")).toContainText("بياع");

  for (const path of [
    "/branches",
    "/purchase-invoices",
    "/sales-returns",
    "/users",
    "/roles",
    "/audit-logs",
    ...WEEK4_PAGES.map((item) => item.path),
    "/customers/x1/statement",
  ]) {
    await expectRefused(page, path);
    await expect(nav.getByRole("link")).toHaveText(SALES_LINKS);
  }
  // A refused page never loads: no API call (only GET /auth/me on each full load).
  expect(apiRequests).toEqual([]);

  await page.getByRole("link", { name: "العودة إلى الرئيسية" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "الرئيسية" })).toBeVisible();
});

test("عرض فقط: a sales invoice's form pages are refused; the Sidebar has the 6 keys' pages", async ({ page }) => {
  await mockOtherApi(page);
  await setFakeSession(page, VIEWER_USER);
  const apiRequests = recordApiRequests(page);

  await page.goto("/");
  await expect(page.getByRole("navigation").getByRole("link")).toHaveText([
    "الرئيسية",
    "الأصناف",
    "أرصدة المخزون",
    "حركات المخزون",
    "كارت الصنف",
    "فواتير الشراء",
    "فواتير البيع",
    "العملاء",
    "الموردين",
  ]);
  await expect(page.getByRole("banner")).toContainText("عرض فقط");

  await expectRefused(page, "/sales-invoices/new");
  await expectRefused(page, "/sales-invoices/x1/edit");
  expect(apiRequests).toEqual([]);
});

test.describe("allowed pages open (their API answers 404 here)", () => {
  test.use({ allowedConsoleErrors: [/status of 404/] });

  // Opens `path` and checks the page itself loaded: it called `apiPath` and shows no "no permission".
  async function expectOpens(page, path, apiPath) {
    const request = page.waitForRequest((req) => {
      const url = new URL(req.url());
      return url.origin === API_URL && url.pathname === apiPath;
    });
    await page.goto(path);
    await request;
    await expect(page.getByRole("heading", { name: NO_PERMISSION }), path).toHaveCount(0);
  }

  test("بياع opens a new sales invoice and edits a sales quotation", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page, SALES_USER);
    await expectOpens(page, "/sales-invoices/new", "/customer");
    await expectOpens(page, "/sales-quotations/x1/edit", "/sales-quotations/x1");
  });

  test("عرض فقط opens a sales invoice's details", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page, VIEWER_USER);
    await expectOpens(page, "/sales-invoices/x1", "/sales-invoices/x1");
  });
});

test("the system administrator (empty permissions list) sees every link and opens /users", async ({ page }) => {
  await mockOtherApi(page);
  await setFakeSession(page, FAKE_USER); // permissions: [] → passes by role.isSuperAdmin
  for (const pathname of ["/users", "/roles", "/employees", "/branch"]) {
    await mockStatus(page, pathname, 200, { message: "ok", data: [] });
  }

  await page.goto("/users");
  await expect(page.getByRole("heading", { name: "المستخدمين", level: 1 })).toBeVisible();
  await expect(page.getByText(NO_PERMISSION)).toHaveCount(0);
  await expect(page.getByRole("navigation").getByRole("link")).toHaveText(ALL_LINKS);
  await expect(page.getByRole("banner")).toContainText("مدير النظام");
});

test("GET /auth/me wins over the stored user, before the Sidebar is drawn (no flash of the old menu)", async ({ page }) => {
  await mockOtherApi(page);
  await setFakeSession(page, FAKE_USER); // stored: the system administrator
  // The server says the user is a بياع now. The answer waits until the test lets it go.
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/auth/me",
    async (route) => {
      await released;
      await route.fulfill({ headers: CORS, json: { message: "ok", data: SALES_USER } });
    },
  );
  // Remembers whether a link of the OLD menu ("الفروع") was ever put on the page.
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('a[href="/branches"]')) window.sawOldMenu = true;
    }).observe(document, { childList: true, subtree: true });
  });

  await page.goto("/");
  await expect(page.getByText("جارٍ التحميل...")).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  release();

  await expect(page.getByRole("navigation").getByRole("link")).toHaveText(SALES_LINKS);
  await expect(page.getByRole("banner")).toContainText("بياع");
  expect(await page.evaluate(() => window.sawOldMenu ?? false)).toBe(false);
  // The stored user is replaced by the server's.
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("drbahr_user")));
  expect(stored).toEqual(SALES_USER);
});

test("a stored user in the OLD format (role: \"SUPERADMIN\") is replaced by /auth/me: full menu, no crash", async ({ page }) => {
  await mockOtherApi(page);
  await setFakeSession(page, { id: "e2e-user", username: "e2e-admin", role: "SUPERADMIN" });
  await page.route(
    (url) => url.origin === API_URL && url.pathname === "/auth/me",
    (route) => route.fulfill({ headers: CORS, json: { message: "ok", data: FAKE_USER } }),
  );

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "الرئيسية" })).toBeVisible();
  await expect(page.getByRole("navigation").getByRole("link")).toHaveText(ALL_LINKS);
  await expect(page.getByRole("banner")).toContainText("مدير النظام");
});

test.describe("401 → the login page with «انتهت الجلسة»", () => {
  test.use({ allowedConsoleErrors: [/status of 401/] });

  test("GET /auth/me answers 401 on load; a reload of /login no longer shows the message", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page);
    await mockStatus(page, "/auth/me", 401, UNAUTHORIZED);

    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("alert")).toHaveText(SESSION_EXPIRED);
    expect(await getStoredToken(page)).toBeNull();

    await page.reload();
    await expect(page.getByRole("heading", { name: "تسجيل الدخول" })).toBeVisible();
    await expect(page.getByText(SESSION_EXPIRED)).toHaveCount(0);
  });

  test("a page's API call answers 401 later: the same message", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page);
    await mockStatus(page, "/branch", 401, UNAUTHORIZED);
    await mockStatus(page, "/accounts/cash", 401, UNAUTHORIZED);

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "الرئيسية" })).toBeVisible();
    await page.getByRole("navigation").getByRole("link", { name: "الفروع" }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("alert")).toHaveText(SESSION_EXPIRED);
    expect(await getStoredToken(page)).toBeNull();
  });
});

test.describe("change password (Header)", () => {
  test.use({ allowedConsoleErrors: [/status of 400/] });

  test("sends only { currentPassword, newPassword }; a mismatch blocks; the server's error under its field; success", async ({
    page,
  }) => {
    await mockOtherApi(page);
    await setFakeSession(page);
    const bodies = [];
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/auth/password",
      (route) => {
        if (route.request().method() !== "PATCH") return route.fulfill({ status: 204, headers: CORS });
        const body = route.request().postDataJSON();
        bodies.push(body);
        if (body.currentPassword === "wrong123") {
          return route.fulfill({
            status: 400,
            headers: CORS,
            json: {
              statusCode: 400,
              message: "Current password is incorrect",
              error: "Bad Request",
              code: "BAD_REQUEST",
              field: "currentPassword",
            },
          });
        }
        return route.fulfill({ headers: CORS, json: { message: "Password changed successfully", data: null } });
      },
    );

    await page.goto("/");
    await page.getByRole("banner").getByRole("button", { name: "تغيير كلمة المرور" }).click();
    const dialog = page.getByRole("dialog", { name: "تغيير كلمة المرور" });
    await expect(dialog).toBeVisible();

    // Client checks: required, then the confirmation must match.
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog.getByText("كلمة المرور الحالية مطلوبة")).toBeVisible();
    await dialog.getByLabel("كلمة المرور الحالية").fill("wrong123");
    await dialog.getByLabel(/^كلمة المرور الجديدة/).fill("new456");
    await dialog.getByLabel("تأكيد كلمة المرور الجديدة").fill("new789");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog.getByText("تأكيد كلمة المرور غير مطابق")).toBeVisible();
    expect(bodies).toEqual([]);

    // The server refuses the current password: the message under that field; the body has exactly 2 keys.
    await dialog.getByLabel("تأكيد كلمة المرور الجديدة").fill("new456");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog.getByText("كلمة المرور الحالية غير صحيحة")).toBeVisible();
    expect(bodies).toEqual([{ currentPassword: "wrong123", newPassword: "new456" }]);

    // Success: the form is replaced by the message + one "إغلاق"; the user stays logged in.
    await dialog.getByLabel("كلمة المرور الحالية").fill("right123");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("تم تغيير كلمة المرور");
    await expect(dialog.getByLabel("كلمة المرور الحالية")).toHaveCount(0);
    expect(bodies[1]).toEqual({ currentPassword: "right123", newPassword: "new456" });
    await dialog.getByRole("button", { name: "إغلاق", exact: true }).last().click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
    expect(await getStoredToken(page)).not.toBeNull();
  });
});
