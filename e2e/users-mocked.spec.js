// Users page (المستخدمين), mocked API: /users, /roles, /employees and /branch are faked with page.route (no backend
// needed). The tests on the real API: users.spec.js.
// Week 5: a user has roleId + role { id, name, isSuperAdmin } (GET /roles fills the الدور Select). The default role ids
// are fixed (role-sales بياع, role-accountant محاسب, ...). بياع / عرض فقط have no "branches.all": they need a branch.
import {
  test,
  expect,
  setFakeSession,
  expectStackedCell,
  FAKE_USER,
  SALES_PERMISSIONS,
  VIEWER_PERMISSIONS,
  API_URL,
} from "./helpers";
import { CORS } from "./permission-fixtures";

// The table row that contains this text.
function rowWith(page, text) {
  return page.getByRole("row").filter({ hasText: text });
}

// A form control by its "name" attribute (password labels change between add and edit).
function field(dialog, name) {
  return dialog.locator(`[name="${name}"]`);
}

test.describe("mocked API", () => {
  const BRANCH = { id: "b1", name: "فرع وهمي", code: "branch-000001", address: null };
  const EMPLOYEE = { id: "e1", code: "EMP-000001", fullName: "موظف وهمي", branchId: "b1", nationalId: null };

  // GET /roles (the shape of roles.txt). محاسب has "branches.all"; بياع / عرض فقط need a branch.
  function role(id, name, permissions, extra = {}) {
    return { id, name, description: null, isSuperAdmin: false, permissions, usersCount: 0, ...extra };
  }
  const ROLES = [
    role("role-superadmin", "مدير النظام", [], { isSuperAdmin: true, usersCount: 1 }),
    role("role-admin", "مدير", ["branches.all", "users.manage"]),
    role("role-accountant", "محاسب", ["branches.all", "customers.view"]),
    role("role-sales", "بياع", SALES_PERMISSIONS),
    role("role-viewer", "عرض فقط", VIEWER_PERMISSIONS),
  ];
  // The small role object of a user: { id, name, isSuperAdmin }.
  function roleOf(id) {
    const { name, isSuperAdmin } = ROLES.find((item) => item.id === id);
    return { id, name, isSuperAdmin };
  }

  function user(id, username, extra = {}) {
    const roleId = extra.roleId ?? "role-viewer";
    return {
      id,
      username,
      email: null,
      roleId,
      role: roleOf(roleId),
      employeeId: null,
      branchId: null,
      lastLoginDate: null,
      createdAt: "2026-11-21T10:00:00.000Z",
      updatedAt: "2026-11-21T10:00:00.000Z",
      ...extra,
    };
  }

  // Only API calls: the page itself is also at "/users" (on the dev server).
  const isUsersApi = (url) => url.origin === API_URL && url.pathname.startsWith("/users");

  function mockUsers(page, status, body) {
    return page.route(isUsersApi, (route) => route.fulfill({ status, json: body, headers: CORS }));
  }
  function mockLists(page, { branches = [BRANCH], employees = [EMPLOYEE], roles = ROLES } = {}) {
    return Promise.all([
      page.route(
        (url) => url.origin === API_URL && url.pathname === "/roles",
        (route) => route.fulfill({ status: 200, json: { message: "ok", data: roles }, headers: CORS }),
      ),
      page.route(
        (url) => url.origin === API_URL && url.pathname === "/branch",
        (route) => route.fulfill({ status: 200, json: { message: "ok", data: branches }, headers: CORS }),
      ),
      page.route(
        (url) => url.origin === API_URL && url.pathname === "/employees",
        (route) => route.fulfill({ status: 200, json: { message: "ok", data: employees }, headers: CORS }),
      ),
    ]);
  }

  test.describe("API error", () => {
    // The browser logs the failed request itself; that is expected here.
    test.use({ allowedConsoleErrors: [/status of 500/] });

    test("shows ErrorState and the retry button loads the list", async ({ page }) => {
      await setFakeSession(page);
      await mockLists(page);
      await mockUsers(page, 500, {
        statusCode: 500,
        message: "Internal server error",
        error: "Internal Server Error",
        code: "INTERNAL_ERROR",
        field: null,
      });
      await page.goto("/users");

      await expect(page.getByText("حدث خطأ غير متوقع، حاول مرة أخرى لاحقاً")).toBeVisible();

      await page.unroute(isUsersApi);
      await mockUsers(page, 200, {
        message: "Users retrieved successfully",
        data: [user("u1", "mock.user", { roleId: "role-sales", employeeId: "e1", branchId: "b1" })],
      });
      await page.getByRole("button", { name: "إعادة المحاولة" }).click();

      const cells = rowWith(page, "mock.user").getByRole("cell");
      await expect(cells.nth(1)).toHaveText("بياع");
      await expect(cells.nth(2)).toHaveText("موظف وهمي");
      await expect(cells.nth(3)).toHaveText("فرع وهمي");
    });
  });

  // /users: GET → `users`; POST / PATCH → the error body (status from it). Returns the list of sent writes.
  async function mockUsersWithError(page, errorBody, users = []) {
    const sent = [];
    await page.route(isUsersApi, (route) => {
      const req = route.request();
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      if (req.method() === "GET") {
        return route.fulfill({ status: 200, json: { message: "ok", data: users }, headers: CORS });
      }
      sent.push({ method: req.method(), body: req.postDataJSON() });
      return route.fulfill({ status: errorBody.statusCode, json: errorBody, headers: CORS });
    });
    return sent;
  }

  // Fills a valid add form (username + password) and picks the role.
  async function fillAddForm(page, roleId) {
    await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة مستخدم" });
    await dialog.getByLabel("اسم المستخدم").fill("mock.user");
    await field(dialog, "password").fill("abc123");
    await field(dialog, "confirmPassword").fill("abc123");
    await dialog.getByLabel("الدور").selectOption(roleId);
    return dialog;
  }

  test("a role without branches.all (بياع) needs a branch or an employee: client error, nothing sent", async ({
    page,
  }) => {
    await setFakeSession(page);
    await mockLists(page);
    const sent = await mockUsersWithError(page, { statusCode: 500, code: "INTERNAL_ERROR", field: null });
    await page.goto("/users");

    const dialog = await fillAddForm(page, "role-sales");
    const branchSelect = dialog.getByLabel("الفرع");
    const branchLabel = dialog.locator("label", { hasText: "الفرع" });
    const branchError = dialog.getByText("اختر فرع المستخدم (الدور ده مش بيشوف كل الفروع)");
    // The asterisk follows the chosen role.
    await expect(branchLabel.locator(".text-red-600")).toHaveText("*");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(branchError).toBeVisible();
    await expect(branchSelect).toHaveClass(/border-red-600/);

    // محاسب sees every branch: no asterisk, the error goes.
    await dialog.getByLabel("الدور").selectOption("role-accountant");
    await expect(branchLabel.locator(".text-red-600")).toHaveCount(0);
    await expect(branchError).toBeHidden();

    // بياع again + an employee: the branch follows the employee, no error.
    await dialog.getByLabel("الدور").selectOption("role-viewer");
    await dialog.getByLabel("الموظف").selectOption({ label: "موظف وهمي (EMP-000001)" });
    await expect(branchSelect).toHaveValue("b1");
    await dialog.getByLabel("الموظف").selectOption({ label: "بدون موظف" });
    await branchSelect.selectOption({ label: "بدون فرع" });
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(branchError).toBeVisible();
    expect(sent).toEqual([]);
  });

  test("a non system administrator: no مدير النظام in the Select, a system administrator's row is locked", async ({
    page,
  }) => {
    // مدير with users.manage (role-admin is not the system administrator).
    await setFakeSession(page, {
      id: "me",
      username: "manager",
      branchId: null,
      role: { id: "role-admin", name: "مدير", isSuperAdmin: false },
      permissions: ["branches.all", "users.manage"],
    });
    await mockLists(page);
    await mockUsers(page, 200, {
      message: "ok",
      data: [
        user("me", "manager", { roleId: "role-admin" }),
        user("u-admin", "big.boss", { roleId: "role-superadmin" }),
        user("u-sales", "seller", { roleId: "role-sales", branchId: "b1" }),
      ],
    });
    await page.goto("/users");

    const lockedText = "مدير النظام بس اللي يقدر يعدّل أو يحذف مستخدم مدير نظام";
    const bossRow = rowWith(page, "big.boss");
    await expect(bossRow.getByRole("cell").nth(1)).toHaveText("مدير النظام");
    for (const name of ["تعديل big.boss", "حذف big.boss"]) {
      const button = page.getByRole("button", { name });
      await expect(button).toBeDisabled();
      await expect(button).toHaveAttribute("title", lockedText);
    }
    await expect(page.getByRole("button", { name: "تعديل seller" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "حذف seller" })).toBeEnabled();
    // Own row: delete disabled with its own reason.
    await expect(page.getByRole("button", { name: "حذف manager" })).toHaveAttribute(
      "title",
      "لا يمكنك حذف المستخدم الخاص بك",
    );

    await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
    const roleSelect = page.getByRole("dialog", { name: "إضافة مستخدم" }).getByLabel("الدور");
    await expect(roleSelect.locator("option")).toHaveText(["اختر الدور", "مدير", "محاسب", "بياع", "عرض فقط"]);
  });

  test.describe("server rules (403)", () => {
    // The browser logs the 403 answer itself; that is expected here.
    test.use({ allowedConsoleErrors: [/status of 403/] });

    test('FORBIDDEN roleId → "دور مدير النظام يديه مدير النظام بس" under الدور', async ({ page }) => {
      await setFakeSession(page);
      await mockLists(page);
      await mockUsersWithError(page, {
        statusCode: 403,
        message: "Only a super admin can give the super admin role",
        error: "Forbidden",
        code: "FORBIDDEN",
        field: "roleId",
      });
      await page.goto("/users");

      const dialog = await fillAddForm(page, "role-superadmin");
      await dialog.getByRole("button", { name: "حفظ" }).click();

      const roleSelect = dialog.getByLabel("الدور");
      await expect(roleSelect.locator("xpath=..").getByText("دور مدير النظام يديه مدير النظام بس")).toBeVisible();
      await expect(roleSelect).toHaveClass(/border-red-600/);
      await expect(dialog.getByRole("alert")).toHaveCount(0);
      await expect(dialog).toBeVisible();
      await expect(roleSelect).toHaveValue("role-superadmin");
    });
  });

  test.describe("server rules", () => {
    // The browser logs the 400 answer itself; that is expected here.
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test('400 BAD_REQUEST branchId → the users page text under الفرع', async ({
      page,
    }) => {
      await setFakeSession(page);
      await mockLists(page);
      await page.route(isUsersApi, (route) => {
        const req = route.request();
        if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
        if (req.method() === "POST") {
          return route.fulfill({
            status: 400,
            headers: CORS,
            json: {
              statusCode: 400,
              message: "branchId must match the employee's branch",
              error: "Bad Request",
              code: "BAD_REQUEST",
              field: "branchId",
            },
          });
        }
        return route.fulfill({ status: 200, json: { message: "ok", data: [] }, headers: CORS });
      });
      await page.goto("/users");

      await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
      const dialog = page.getByRole("dialog", { name: "إضافة مستخدم" });
      await dialog.getByLabel("اسم المستخدم").fill("mock.user");
      await dialog.getByLabel("الدور").selectOption("role-viewer");
      await field(dialog, "password").fill("abc123");
      await field(dialog, "confirmPassword").fill("abc123");
      await dialog.getByLabel("الموظف").selectOption({ label: "موظف وهمي (EMP-000001)" });
      await dialog.getByRole("button", { name: "حفظ" }).click();

      // True for both cases of the pair: the employee's branch differs, or the role needs one.
      await expect(
        dialog.getByText("تحقق من الفرع: لازم يطابق فرع الموظف، وإجباري للدور ده لو مفيش موظف"),
      ).toBeVisible();
      await expect(dialog.getByRole("alert")).toHaveCount(0);
      await expect(dialog).toBeVisible();
      await expect(dialog.getByLabel("الموظف")).toHaveValue("e1");
    });
  });

  test("empty list shows EmptyState with the add button", async ({ page }) => {
    await setFakeSession(page);
    await mockLists(page);
    await mockUsers(page, 200, { message: "Users retrieved successfully", data: [] });
    await page.goto("/users");

    const empty = page.getByText("لا يوجد مستخدمين بعد").locator("..");
    await expect(empty).toBeVisible();
    await empty.getByRole("button", { name: "إضافة مستخدم" }).click();
    await expect(page.getByRole("dialog", { name: "إضافة مستخدم" })).toBeVisible();
  });

  test.describe("Cairo time zone", () => {
    test.use({ timezoneId: "Africa/Cairo" });

    test('last login: date + time, or "لم يسجل الدخول بعد"; deleted employee / branch are named', async ({
      page,
    }) => {
      await setFakeSession(page);
      await mockLists(page);
      await mockUsers(page, 200, {
        message: "Users retrieved successfully",
        data: [
          user("u1", "never.logged"),
          user("u2", "logged.in", { lastLoginDate: "2026-11-21T13:05:00.000Z", email: "a@example.com" }),
          user("u3", "orphan.user", { employeeId: "deleted-employee", branchId: "deleted-branch" }),
        ],
      });
      await page.goto("/users");

      await expect(rowWith(page, "never.logged").getByRole("cell").nth(4)).toHaveText("لم يسجل الدخول بعد");
      await expect(rowWith(page, "logged.in").getByRole("cell").nth(4)).toHaveText("21 نوفمبر 2026 في 3:05 م");
      await expectStackedCell(rowWith(page, "logged.in").getByRole("cell").nth(0), "logged.in", "a@example.com");

      const orphan = rowWith(page, "orphan.user").getByRole("cell");
      await expect(orphan.nth(2)).toHaveText("موظف محذوف");
      await expect(orphan.nth(2).getByText("موظف محذوف")).toHaveClass(/text-slate-400/);
      await expect(orphan.nth(3)).toHaveText("فرع محذوف");

      // The edit form shows them too (instead of an empty Select), and the branch is not locked.
      await page.getByRole("button", { name: "تعديل orphan.user" }).click();
      const dialog = page.getByRole("dialog", { name: "تعديل المستخدم" });
      await expect(dialog.getByLabel("الموظف").locator("option:checked")).toHaveText("موظف محذوف");
      await expect(dialog.getByLabel("الموظف")).toHaveClass(/text-slate-400/);
      await expect(dialog.getByLabel("الفرع").locator("option:checked")).toHaveText("فرع محذوف");
      await expect(dialog.getByLabel("الفرع")).toHaveClass(/text-slate-400/);
      await expect(dialog.getByLabel("الفرع")).toBeEnabled();
    });
  });

  test("editing your own username updates the Header right away (no real admin change)", async ({ page }) => {
    await setFakeSession(page); // FAKE_USER = { id: "e2e-user", username: "e2e-admin", role: { مدير النظام } }
    await mockLists(page);
    let me = user(FAKE_USER.id, FAKE_USER.username, { roleId: "role-superadmin" });
    let patchBody;
    await page.route(isUsersApi, async (route) => {
      const req = route.request();
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      if (req.method() === "PATCH") {
        patchBody = req.postDataJSON();
        me = { ...me, username: patchBody.username };
        return route.fulfill({ status: 200, json: { message: "User updated successfully", data: me }, headers: CORS });
      }
      return route.fulfill({ status: 200, json: { message: "ok", data: [me] }, headers: CORS });
    });
    await page.goto("/users");

    const banner = page.getByRole("banner");
    await expect(banner).toContainText(FAKE_USER.username);
    await expect(rowWith(page, "(أنت)")).toHaveCount(1);

    await page.getByRole("button", { name: `تعديل ${FAKE_USER.username}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل المستخدم" });
    await expect(dialog.getByLabel("الدور")).toBeDisabled();
    await dialog.getByLabel("اسم المستخدم").fill("e2e-renamed");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog).toBeHidden();

    // Role unchanged, no password key, employee / branch unchanged → not sent.
    expect(patchBody).toEqual({
      username: "e2e-renamed",
      roleId: "role-superadmin",
      email: null,
    });
    await expect(banner).toContainText("e2e-renamed");
    await expect(banner).not.toContainText(FAKE_USER.username);
    await expect(rowWith(page, "e2e-renamed").getByText("(أنت)")).toBeVisible();

    // Stored too, with the role OBJECT kept (a full reload rebuilds the session from GET /auth/me anyway).
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("drbahr_user")));
    expect(stored).toMatchObject({ username: "e2e-renamed", role: FAKE_USER.role });
  });
});
