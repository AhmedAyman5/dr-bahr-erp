// The session on the REAL API (week5flow W5-0, W5-21, W5-22; audit.txt LOGIN_FAILED). Each test makes its own tagged
// user by API (role-accountant: no branch needed) and deletes it at the end:
//   - a user deleted by the admin while logged in: the next request answers 401 → /login + "انتهت الجلسة";
//   - "تغيير كلمة المرور" from the Header: after logout the old password fails, the new one works;
//   - a failed login (wrong password) leaves a LOGIN_FAILED line the admin finds on the audit page.
import { test, expect, setSession, isApiUp, apiLogin, randomTag, API_URL, API_DOWN_MESSAGE } from "./helpers";
import {
  SESSION_EXPIRED,
  WRONG_LOGIN,
  createUserByApi,
  deleteUserByApi,
  loginThroughPage,
  submitLogin,
  openAllSidebarGroups,
} from "./session-helpers";

const PASSWORD = "Session@123";
const NEW_PASSWORD = "Session@456";

test.describe("with backend: session, password, failed login", () => {
  // The browser logs every 401 (a deleted user's request, a wrong password) as a console error.
  test.use({ allowedConsoleErrors: [/status of 401/] });

  let admin;
  let createdUser;

  test.beforeEach(async ({ request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    admin = await apiLogin(request);
    createdUser = null;
  });

  test.afterEach(async ({ request }) => {
    if (createdUser) await deleteUserByApi(request, admin.access_token, createdUser.id);
  });

  async function createUser(request, name) {
    const username = `e2e.${name}.${randomTag()}`;
    createdUser = await createUserByApi(request, admin.access_token, { username, password: PASSWORD, roleId: "role-accountant" });
    return username;
  }

  test("W5-22: the admin deletes a logged-in user → his next request goes to /login with «انتهت الجلسة»", async ({
    page,
    request,
  }) => {
    const username = await createUser(request, "gone");
    await openAllSidebarGroups(page);
    await loginThroughPage(page, username, PASSWORD);

    await deleteUserByApi(request, admin.access_token, createdUser.id);

    // A Sidebar link: the page's GET /customer answers 401 (the server reads the user on every request).
    await page.getByRole("navigation").getByRole("link", { name: "العملاء", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("alert")).toHaveText(SESSION_EXPIRED);
    expect(await page.evaluate(() => localStorage.getItem("drbahr_token"))).toBeNull();
  });

  test("W5-21: change the password from the Header; after logout the old one fails, the new one works", async ({
    page,
    request,
  }) => {
    const username = await createUser(request, "pass");
    await loginThroughPage(page, username, PASSWORD);

    const sent = page.waitForResponse((res) => res.url() === `${API_URL}/auth/password` && res.request().method() === "PATCH");
    await page.getByRole("banner").getByRole("button", { name: "تغيير كلمة المرور" }).click();
    const dialog = page.getByRole("dialog", { name: "تغيير كلمة المرور" });
    await dialog.getByLabel("كلمة المرور الحالية").fill(PASSWORD);
    await dialog.getByLabel(/^كلمة المرور الجديدة/).fill(NEW_PASSWORD);
    await dialog.getByLabel("تأكيد كلمة المرور الجديدة").fill(NEW_PASSWORD);
    await dialog.getByRole("button", { name: "حفظ" }).click();
    expect((await sent).status()).toBe(200);
    await expect(dialog.getByRole("alert")).toHaveText("تم تغيير كلمة المرور");
    await dialog.getByRole("button", { name: "إغلاق", exact: true }).last().click();
    await expect(dialog).toBeHidden();
    // Still logged in (the token stays valid).
    await expect(page.getByRole("banner")).toContainText(username);

    await page.getByRole("banner").getByRole("button", { name: "تسجيل الخروج" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "تسجيل الخروج" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await submitLogin(page, username, PASSWORD);
    await expect(page.getByText(WRONG_LOGIN)).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);

    await loginThroughPage(page, username, NEW_PASSWORD);
  });

  test("a wrong password writes a LOGIN_FAILED line: the admin finds it with العملية + الكود on the audit page", async ({
    page,
    request,
  }) => {
    const username = await createUser(request, "fail");
    await submitLogin(page, username, "Wrong@999");
    await expect(page.getByText(WRONG_LOGIN)).toBeVisible();

    await setSession(page, admin.access_token, admin.user);
    await page.goto("/audit-logs");
    await expect(page.getByRole("heading", { level: 1, name: "سجل العمليات" })).toBeVisible();
    await page.getByLabel("العملية", { exact: true }).selectOption({ label: "محاولة دخول فاشلة" });
    const filtered = page.waitForResponse((res) => {
      const url = new URL(res.url());
      return (
        url.pathname === "/audit-logs" &&
        url.searchParams.get("action") === "LOGIN_FAILED" &&
        url.searchParams.get("entityCode") === username
      );
    });
    await page.getByLabel("الكود", { exact: true }).fill(username);
    const answer = (await (await filtered).json()).data;
    expect(answer.meta.total).toBe(1);

    const rows = page.locator("main table tbody tr");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("محاولة دخول فاشلة");
    await expect(rows.first()).toContainText(`بواسطة ${username}`);
    await expect(rows.first()).toContainText("مستخدم");
  });
});
