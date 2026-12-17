// Week 5 permissions on the frontend: the Sidebar + the page guard (routes/pagePermissions.js), GET /auth/me on load,
// 401 → login with "انتهت الجلسة", the Header's role name and "تغيير كلمة المرور". No backend: fake sessions
// (setFakeSession mocks GET /auth/me) and EVERY other API call mocked (mockOtherApi: 404 unless a test says otherwise).
import {
  test,
  expect,
  setFakeSession,
  getStoredToken,
  FAKE_USER,
  API_URL,
  WEEK4_PAGES,
  WEEK5_PAGES,
  WEEK6_PAGES,
  WEEK10_PAGES,
  WEEK11_PAGES,
} from "./helpers";
import { HELP_LINK_LABEL, NAV_LINKS, openAllSidebarGroups } from "./session-helpers";
import { CORS, SALES_USER, VIEWER_USER, mockOtherApi, mockStatus } from "./permission-fixtures";

const NO_PERMISSION = "ليس لديك صلاحية لعرض هذه الصفحة";
const SESSION_EXPIRED = "انتهت الجلسة، من فضلك سجّل الدخول مرة أخرى";

// The بياع's links with every group open (openAllSidebarGroups), in the Sidebar's order (+ the bottom link).
const SALES_LINKS = [
  "الرئيسية",
  "فواتير البيع",
  "عروض أسعار البيع",
  "أوامر الصيانة",
  "العملاء",
  "أرصدة المخزون",
  "كارت الصنف",
  "الأصناف",
  "حركات المخزون",
  "العربيات",
  HELP_LINK_LABEL,
];

// Every Sidebar link (the system administrator sees them all).
const ALL_LINKS = NAV_LINKS.map((link) => link.label);

const UNAUTHORIZED = { statusCode: 401, message: "Unauthorized", error: "Unauthorized", code: "UNAUTHORIZED", field: null };

// Records every API request except GET /auth/me.
function recordApiRequests(page) {
  const requests = [];
  page.on("request", (req) => {
    const url = new URL(req.url());
    // The layout's own calls on every full load: GET /auth/me (the session) and GET /settings (the Sidebar's brand,
    // Week 9). Anything else would come from the refused page.
    const layoutCall = req.method() === "GET" && ["/auth/me", "/settings"].includes(url.pathname);
    if (url.origin === API_URL && !layoutCall) requests.push(`${req.method()} ${url.pathname}`);
  });
  return requests;
}

async function expectRefused(page, path) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: NO_PERMISSION }), path).toBeVisible();
}

test("بياع: the Sidebar shows only the role's pages; other pages are refused without any API call", async ({ page }) => {
  // ~24 full page loads (each one runs GET /auth/me first): ~30 s alone, more with 4 workers.
  test.setTimeout(90_000);
  await mockOtherApi(page);
  await openAllSidebarGroups(page);
  await setFakeSession(page, SALES_USER);
  const apiRequests = recordApiRequests(page);

  await page.goto("/");
  const nav = page.getByRole("navigation");
  await expect(nav.getByRole("link")).toHaveText(SALES_LINKS);
  // The home page is the Dashboard (dashboard.view, Week 6): its own calls (GET /branch, /dashboard) don't count.
  await expect(page.getByRole("region", { name: "مبيعات النهارده", exact: true })).toBeVisible();
  apiRequests.length = 0;
  // Groups left without links are hidden (no titles either); the others keep their title.
  for (const title of ["البيانات الأساسية", "المشتريات", "الإدارة"]) {
    await expect(nav.getByText(title, { exact: true })).toHaveCount(0);
  }
  await expect(nav.getByText("الحسابات", { exact: true })).toHaveCount(0);
  await expect(nav.getByText("المخزون", { exact: true })).toBeVisible();
  await expect(nav.getByText("المبيعات", { exact: true })).toBeVisible();
  await expect(page.getByRole("banner")).toContainText("e2e-sales");
  await expect(page.getByRole("banner")).toContainText("بياع");

  for (const path of [
    "/branches",
    "/purchase-invoices",
    "/sales-returns",
    "/users",
    ...WEEK4_PAGES.map((item) => item.path),
    ...WEEK5_PAGES.map((item) => item.path),
    // Week 6: every report + backups are refused to بياع (dashboard.view only); /help is open to everyone.
    ...WEEK6_PAGES.filter((item) => item.path !== "/help").map((item) => item.path),
    // Week 7: بياع has vehicles.view only (no vehicle expenses).
    "/vehicle-expenses",
    "/vehicle-expenses/new",
    "/customers/x1/statement",
    // Week 10: no purchase-costs.view for بياع (the list, the form and «تقرير مصاريف الشراء»).
    ...WEEK10_PAGES.map((item) => item.path),
    // Week 11: no HR key for بياع (attendance, bonuses / penalties, advances, the payroll).
    ...WEEK11_PAGES.map((item) => item.path),
    "/payrolls/x1",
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

test("عرض فقط: a sales invoice's form pages are refused; the Sidebar has the role's pages", async ({ page }) => {
  await mockOtherApi(page);
  await openAllSidebarGroups(page);
  await setFakeSession(page, VIEWER_USER);
  const apiRequests = recordApiRequests(page);
  // "/" is the Dashboard for عرض فقط (dashboard.view): its lazy chunk asks GET /dashboard + /branch at a random moment.
  // Wait for both answers (React asks everything at mount, StrictMode twice included), then start counting: the
  // refused pages below must not call the API.
  const dashboardAnswers = Promise.all(
    ["/dashboard", "/branch"].map((path) => page.waitForResponse((res) => new URL(res.url()).pathname === path)),
  );

  await page.goto("/");
  await dashboardAnswers;
  expect(apiRequests).toEqual(expect.arrayContaining(["GET /dashboard", "GET /branch"]));
  apiRequests.length = 0;
  await expect(page.getByRole("navigation").getByRole("link")).toHaveText([
    "الرئيسية",
    "فواتير البيع",
    "أوامر الصيانة",
    "فواتير الشراء",
    "تحويل النقدية",
    "العملاء",
    "الموردين",
    "أرصدة المخزون",
    "كارت الصنف",
    "الأصناف",
    "أذون الهالك",
    "حركات المخزون",
    "العربيات",
    HELP_LINK_LABEL,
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
  await openAllSidebarGroups(page);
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
  await openAllSidebarGroups(page);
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
  await openAllSidebarGroups(page);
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

    // Start on a page WITHOUT any API call (/help): "/" is the Dashboard, whose own GET /branch would answer 401 at a
    // random moment. The 401 must come from the page opened by the click (الفروع: GET /branch).
    await openAllSidebarGroups(page);
    await page.goto("/help");
    await expect(page.getByRole("heading", { level: 1, name: "دليل الاستخدام" })).toBeVisible();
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
