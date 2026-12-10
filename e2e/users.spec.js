// Users page (المستخدمين).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down.
// Every test uses its own random tag in every username / email / employee / branch name it creates.
// afterEach deletes the tagged users FIRST, then employees, then branches (also when the test failed).
// Soft delete keeps usernames, emails and national IDs reserved, so they are random every run.
// The admin account is NEVER changed: its edit form is only opened and cancelled.
//
// The "mocked API" tests (no backend): users-mocked.spec.js.
// Week 5: a user has roleId + role { id, name, isSuperAdmin } (GET /roles fills the الدور Select). The default role ids
// are fixed (role-sales بياع, role-accountant محاسب, ...). بياع / عرض فقط have no "branches.all": they need a branch.
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  createByApi,
  deleteByTag,
  randomTag,
  expectStackedCell,
  API_URL,
  API_DOWN_MESSAGE,
} from "./helpers";
import { openAllSidebarGroups } from "./session-helpers";

// The table row that contains this text.
function rowWith(page, text) {
  return page.getByRole("row").filter({ hasText: text });
}

// A form control by its "name" attribute (password labels change between add and edit).
function field(dialog, name) {
  return dialog.locator(`[name="${name}"]`);
}

// Random 14-digit national ID (first digit 2 or 3, like real Egyptian IDs).
function randomNationalId() {
  let digits = String(2 + Math.floor(Math.random() * 2));
  while (digits.length < 14) digits += Math.floor(Math.random() * 10);
  return digits;
}

// Collects every non-GET request sent to /users... (to check that nothing was sent).
function trackUserWrites(page) {
  const sent = [];
  page.on("request", (req) => {
    if (req.url().startsWith(`${API_URL}/users`) && req.method() !== "GET") {
      sent.push(`${req.method()} ${req.url()}`);
    }
  });
  return sent;
}

// POST /auth/login through the API (not the browser) → the HTTP status.
async function loginStatus(request, username, password) {
  const response = await request.post(`${API_URL}/auth/login`, { data: { username, password } });
  return response.status();
}

test.describe("with backend", () => {
  let token;
  let admin; // the logged-in admin user { id, username, role: { ... } } — never changed
  let tag; // unique per test, part of every username / email / name this test creates
  let branch; // a test branch created before every test

  const headers = () => ({ Authorization: `Bearer ${token}` });

  function createBranch(request, name) {
    return createByApi(request, token, "/branch", { name, address: "عنوان فرع اختبار" });
  }

  function createEmployee(request, branchId, fullName) {
    return createByApi(request, token, `/employees/branch/${branchId}`, {
      fullName,
      nationalId: randomNationalId(),
    });
  }

  // body: { username, password, roleId, ... } — the username must contain the tag.
  function createUser(request, body) {
    return createByApi(request, token, "/users", body);
  }

  async function getUserById(request, id) {
    const response = await request.get(`${API_URL}/users/${id}`, { headers: headers() });
    return response;
  }

  // Cleanup: users whose username contains the tag. The admin is skipped explicitly.
  async function deleteUsersByTag(request) {
    const response = await request.get(`${API_URL}/users`, { headers: headers() });
    const users = (await response.json()).data || [];
    for (const user of users) {
      if (user.id === admin.id || user.username === "admin" || !user.username.includes(tag)) continue;
      await request.delete(`${API_URL}/users/${user.id}`, { headers: headers() });
    }
  }

  async function deleteEmployeesByTag(request) {
    const response = await request.get(`${API_URL}/employees`, { headers: headers() });
    const employees = (await response.json()).data || [];
    for (const employee of employees.filter((e) => e.fullName.includes(tag))) {
      await request.delete(`${API_URL}/employees/${employee.id}`, { headers: headers() });
    }
  }

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);

    tag = randomTag();
    const session = await apiLogin(request);
    token = session.access_token;
    admin = session.user;
    branch = await createBranch(request, `فرع مستخدمين ${tag}`);
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    // Users first, then employees, then branches.
    await deleteUsersByTag(request);
    await deleteEmployeesByTag(request);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  test('opens from the Sidebar link (first of "الإدارة") with no console errors', async ({ page }) => {
    await openAllSidebarGroups(page);
    await page.goto("/");
    const nav = page.getByRole("navigation");
    await expect(nav.getByText("الإدارة", { exact: true })).toBeVisible();
    await expect(nav.getByRole("link")).toContainText(["الموظفين", "المستخدمين"]);
    await nav.getByRole("link", { name: "المستخدمين" }).click();

    await expect(page).toHaveURL(/\/users$/);
    await expect(page.getByRole("heading", { name: "المستخدمين" })).toBeVisible();
    await expect(page.getByText("حسابات الدخول على البرنامج وأدوارها")).toBeVisible();
    await expect(page.getByText("جارٍ تحميل المستخدمين...")).toBeHidden();
    await expect(rowWith(page, admin.username).first()).toBeVisible();
  });

  test("self-protection: the admin row shows (أنت), cannot be deleted, and its role is read-only", async ({
    page,
  }) => {
    const sent = trackUserWrites(page);
    await page.goto("/users");

    const adminRow = page.getByRole("row").filter({ has: page.getByText("(أنت)") });
    await expect(adminRow).toHaveCount(1);
    // Cells: username (+ its email under it), role, employee, branch, last login.
    await expectStackedCell(adminRow.getByRole("cell").nth(0), `${admin.username}(أنت)`);
    await expect(adminRow.getByRole("cell").nth(1)).toHaveText("مدير النظام");

    const deleteButton = adminRow.getByRole("button", { name: `حذف ${admin.username}` });
    await expect(deleteButton).toBeDisabled();
    await expect(deleteButton).toHaveAttribute("title", "لا يمكنك حذف المستخدم الخاص بك");

    // Edit form: role read-only with the note. Open + cancel only — the admin is never saved.
    await adminRow.getByRole("button", { name: `تعديل ${admin.username}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل المستخدم" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("الدور")).toBeDisabled();
    await expect(dialog.getByLabel("الدور")).toHaveValue("role-superadmin");
    await expect(dialog.getByText("لا يمكنك تغيير الدور الخاص بك")).toBeVisible();
    await dialog.getByRole("button", { name: "إلغاء" }).click();
    await expect(dialog).toBeHidden();
    expect(sent).toEqual([]);
  });

  test("add: only the documented fields are sent, the row shows, and the new user can log in", async ({
    page,
    request,
  }) => {
    const username = `e2e.${tag}.add`;
    const email = `${tag}.add@example.com`;
    const password = "secret123";
    await page.goto("/users");

    await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة مستخدم" });
    await expect(dialog).toBeVisible();
    await expect(field(dialog, "username")).toBeFocused();
    await expect(field(dialog, "username")).toHaveAttribute("dir", "ltr");
    await expect(field(dialog, "email")).toHaveAttribute("dir", "ltr");
    // The browser must not fill in the admin's saved password.
    await expect(field(dialog, "password")).toHaveAttribute("autocomplete", "new-password");
    await expect(dialog.getByText("اتركها فارغة للإبقاء على كلمة المرور الحالية")).toHaveCount(0);

    await dialog.getByLabel("اسم المستخدم").fill(`  ${username}  `);
    await field(dialog, "password").fill(password);
    await field(dialog, "confirmPassword").fill(password);
    await dialog.getByLabel("الدور").selectOption({ label: "بياع" });
    await dialog.getByLabel("البريد الإلكتروني").fill(email);
    await dialog.getByLabel("الفرع").selectOption({ label: branch.name });

    // Show / hide the password.
    const passwordInput = field(dialog, "password");
    await expect(passwordInput).toHaveAttribute("type", "password");
    await dialog.getByRole("button", { name: "إظهار كلمة المرور", exact: true }).click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    const hide = dialog.getByRole("button", { name: "إخفاء كلمة المرور", exact: true });
    await expect(hide).toHaveAttribute("title", "إخفاء");
    await hide.click();
    await expect(passwordInput).toHaveAttribute("type", "password");
    await expect(field(dialog, "confirmPassword")).toHaveAttribute("type", "password");

    const requestPromise = page.waitForRequest((req) => req.method() === "POST" && req.url() === `${API_URL}/users`);
    // Enter in a field submits the form.
    await dialog.getByLabel("البريد الإلكتروني").press("Enter");
    // Trimmed username; no confirm-password field; no employeeId key (empty).
    expect((await requestPromise).postDataJSON()).toEqual({
      username,
      password,
      roleId: "role-sales",
      email,
      branchId: branch.id,
    });

    await expect(dialog).toBeHidden();
    const success = page.getByRole("alert").filter({ hasText: "تمت إضافة المستخدم بنجاح" });
    await expect(success).toBeVisible();

    const cells = rowWith(page, username).getByRole("cell");
    // The email is stacked under the username; both stay LTR.
    await expectStackedCell(cells.nth(0), username, email);
    await expect(cells.nth(0).locator("[dir=ltr]")).toHaveText([username, email]);
    await expect(cells.nth(1)).toHaveText("بياع");
    await expect(cells.nth(2)).toHaveText("-");
    await expect(cells.nth(3)).toHaveText(branch.name);
    await expect(cells.nth(4)).toHaveText("لم يسجل الدخول بعد");
    // Another user's delete button is enabled.
    await expect(page.getByRole("button", { name: `حذف ${username}` })).toBeEnabled();

    // The new account works, and its last login shows after a reload.
    expect(await loginStatus(request, username, password)).toBe(201);
    await page.reload();
    await expect(rowWith(page, username).getByRole("cell").nth(4)).not.toHaveText("لم يسجل الدخول بعد");
    await expect(rowWith(page, username).getByRole("cell").nth(4)).toHaveText(/\d{4}/);
  });

  // محاسب has "branches.all": no branch needed.
  test("add with only the required fields: no empty email / employeeId / branchId keys", async ({ page }) => {
    const username = `e2e.${tag}.min`;
    await page.goto("/users");
    await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة مستخدم" });
    await dialog.getByLabel("اسم المستخدم").fill(username);
    await field(dialog, "password").fill("abc123");
    await field(dialog, "confirmPassword").fill("abc123");
    await dialog.getByLabel("الدور").selectOption("role-accountant");
    await dialog.getByLabel("البريد الإلكتروني").fill("   ");

    const requestPromise = page.waitForRequest((req) => req.method() === "POST");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    expect((await requestPromise).postDataJSON()).toEqual({ username, password: "abc123", roleId: "role-accountant" });

    await expect(dialog).toBeHidden();
    const cells = rowWith(page, username).getByRole("cell");
    await expectStackedCell(cells.nth(0), username, null); // no email
    await expect(cells.nth(1)).toHaveText("محاسب");
    await expect(cells.nth(2)).toHaveText("-");
    await expect(cells.nth(3)).toHaveText("-");
  });

  test("validation: Arabic errors for every rule and no request is sent", async ({ page }) => {
    const sent = trackUserWrites(page);
    await page.goto("/users");
    await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة مستخدم" });
    const save = dialog.getByRole("button", { name: "حفظ" });

    // Everything empty.
    await save.click();
    await expect(dialog.getByText("اسم المستخدم مطلوب")).toBeVisible();
    await expect(dialog.getByText("كلمة المرور مطلوبة")).toBeVisible();
    // (The Select's empty option has the same text: the error is the paragraph under it.)
    await expect(dialog.locator("p", { hasText: "اختر الدور" })).toBeVisible();

    // Username: only spaces = empty.
    await dialog.getByLabel("اسم المستخدم").fill("   ");
    await save.click();
    await expect(dialog.getByText("اسم المستخدم مطلوب")).toBeVisible();

    // Same rule as the backend (after trim): 3–30 characters of A-Z a-z 0-9 . _ -
    const usernameError = dialog.getByText("اسم المستخدم من 3 إلى 30 حرفًا: حروف إنجليزية وأرقام و . _ - فقط بدون مسافات");
    for (const bad of ["ab", "a".repeat(31), `e2e ${tag}`, "أحمد", "ahmed@shop"]) {
      await dialog.getByLabel("اسم المستخدم").fill(bad);
      await save.click();
      await expect(usernameError, `"${bad}" must be rejected`).toBeVisible();
    }
    for (const good of ["a.b_c-1", "  abc  ", "a".repeat(30)]) {
      await dialog.getByLabel("اسم المستخدم").fill(good);
      await save.click();
      await expect(usernameError, `"${good}" must be accepted`).toBeHidden();
    }
    await dialog.getByLabel("اسم المستخدم").fill(`e2e.${tag}.val`);

    await dialog.getByLabel("الدور").selectOption("role-admin");

    // Password shorter than 6.
    await field(dialog, "password").fill("12345");
    await field(dialog, "confirmPassword").fill("12345");
    await save.click();
    await expect(dialog.getByText("كلمة المرور يجب ألا تقل عن 6 أحرف")).toBeVisible();

    // Mismatch (also when the confirmation is empty).
    await field(dialog, "password").fill("123456");
    await field(dialog, "confirmPassword").fill("1234567");
    await save.click();
    await expect(dialog.getByText("كلمتا المرور غير متطابقتين")).toBeVisible();
    await field(dialog, "confirmPassword").fill("");
    await save.click();
    await expect(dialog.getByText("كلمتا المرور غير متطابقتين")).toBeVisible();
    await field(dialog, "confirmPassword").fill("123456");

    // Invalid emails.
    for (const email of ["not-an-email", "a@b", "a b@example.com"]) {
      await dialog.getByLabel("البريد الإلكتروني").fill(email);
      await save.click();
      await expect(dialog.getByText("البريد الإلكتروني غير صحيح")).toBeVisible();
    }

    await expect(dialog).toBeVisible();
    expect(sent).toEqual([]);
  });

  test.describe("employee deleted while the form is open", () => {
    // The browser logs the 400 answer itself; that is expected here.
    test.use({ allowedConsoleErrors: [/status of 400/] });

    test("save → 400 DOES_NOT_EXIST: Arabic error, form stays open, the employee leaves the list", async ({
      page,
      request,
    }) => {
      const sent = trackUserWrites(page);
      const employee = await createEmployee(request, branch.id, `موظف سيحذف ${tag}`);
      const username = `e2e.${tag}.gone`;
      await page.goto("/users");

      await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
      const dialog = page.getByRole("dialog", { name: "إضافة مستخدم" });
      await dialog.getByLabel("اسم المستخدم").fill(username);
      await dialog.getByLabel("الدور").selectOption("role-viewer");
      await field(dialog, "password").fill("abc123");
      await field(dialog, "confirmPassword").fill("abc123");
      const employeeSelect = dialog.getByLabel("الموظف");
      await employeeSelect.selectOption({ label: `${employee.fullName} (${employee.code})` });
      await expect(dialog.getByLabel("الفرع")).toHaveValue(branch.id);

      // Someone deletes the employee in the meantime.
      const deleted = await request.delete(`${API_URL}/employees/${employee.id}`, { headers: headers() });
      expect(deleted.ok()).toBeTruthy();

      const listsRefresh = page.waitForRequest((req) => req.url() === `${API_URL}/employees` && req.method() === "GET");
      await dialog.getByRole("button", { name: "حفظ" }).click();

      // Real backend answer (../backend/doc/week1/users.txt): 400 DOES_NOT_EXIST, field employeeId.
      await expect(dialog.getByRole("alert").filter({ hasText: "الموظف غير موجود أو محذوف" })).toBeVisible();
      await expect(dialog).toBeVisible();
      expect(sent).toEqual([`POST ${API_URL}/users`]);

      // The lists were reloaded silently: the deleted employee is gone, the choice is "بدون موظف".
      await listsRefresh;
      await expect(employeeSelect.locator("option", { hasText: employee.fullName })).toHaveCount(0);
      await expect(employeeSelect).toHaveValue("");
      await expect(dialog.getByLabel("اسم المستخدم")).toHaveValue(username);
      await expect(page.getByText("جارٍ تحميل المستخدمين...")).toHaveCount(0);
    });
  });

  test("a user whose linked employee was deleted can still be edited: employeeId is not sent", async ({
    page,
    request,
  }) => {
    const employee = await createEmployee(request, branch.id, `موظف يحذف لاحقا ${tag}`);
    const user = await createUser(request, {
      username: `e2e.${tag}.orphan`,
      password: "secret123",
      roleId: "role-viewer",
      employeeId: employee.id,
    });
    // The employee is deleted after the user was linked to it.
    const deleted = await request.delete(`${API_URL}/employees/${employee.id}`, { headers: headers() });
    expect(deleted.ok()).toBeTruthy();
    const newEmail = `${tag}.orphan@example.com`;
    await page.goto("/users");

    await page.getByRole("button", { name: `تعديل ${user.username}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل المستخدم" });
    const employeeSelect = dialog.getByLabel("الموظف");
    // Shown as "موظف محذوف" in gray, not as an empty choice.
    await expect(employeeSelect).toHaveValue(employee.id);
    await expect(employeeSelect.locator("option:checked")).toHaveText("موظف محذوف");
    await expect(employeeSelect).toHaveClass(/text-slate-400/);

    await dialog.getByLabel("البريد الإلكتروني").fill(newEmail);
    const requestPromise = page.waitForRequest((req) => req.method() === "PATCH");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    const body = (await requestPromise).postDataJSON();
    expect(body).toEqual({ username: user.username, roleId: "role-viewer", email: newEmail });
    expect(body).not.toHaveProperty("employeeId");
    expect(body).not.toHaveProperty("branchId");

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "تم تعديل المستخدم بنجاح" })).toBeVisible();
    await expectStackedCell(rowWith(page, user.username).getByRole("cell").nth(0), user.username, newEmail);
    // The API agrees: email changed, the old link is kept.
    const saved = (await (await getUserById(request, user.id)).json()).data;
    expect(saved).toMatchObject({ email: newEmail, employeeId: employee.id });
  });

  test.describe("server conflicts", () => {
    // The browser logs the failed request itself; that is expected here.
    test.use({ allowedConsoleErrors: [/status of 409/] });

    test('duplicate username → Arabic "already used" error, typed data is kept', async ({ page, request }) => {
      const username = `e2e.${tag}.dup`;
      await createUser(request, { username, password: "secret123", roleId: "role-accountant" });
      await page.goto("/users");

      await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
      const dialog = page.getByRole("dialog", { name: "إضافة مستخدم" });
      await dialog.getByLabel("اسم المستخدم").fill(username);
      await field(dialog, "password").fill("other123");
      await field(dialog, "confirmPassword").fill("other123");
      await dialog.getByLabel("الدور").selectOption("role-accountant");
      await dialog.getByRole("button", { name: "حفظ" }).click();

      await expect(dialog.getByRole("alert")).toHaveText("اسم المستخدم مستخدم بالفعل، اختر قيمة أخرى");
      await expect(dialog.getByLabel("اسم المستخدم")).toHaveValue(username);
      await expect(dialog.getByLabel("الدور")).toHaveValue("role-accountant");
      await expect(dialog.getByRole("button", { name: "حفظ" })).toBeEnabled();
    });
  });

  test("employee link: choosing an employee sets + locks the branch; employees with a user are hidden", async ({
    page,
    request,
  }) => {
    const otherBranch = await createBranch(request, `فرع آخر ${tag}`);
    const freeEmployee = await createEmployee(request, branch.id, `موظف متاح ${tag}`);
    const takenEmployee = await createEmployee(request, otherBranch.id, `موظف له حساب ${tag}`);
    await createUser(request, {
      username: `e2e.${tag}.taken`,
      password: "secret123",
      roleId: "role-viewer",
      employeeId: takenEmployee.id,
      branchId: otherBranch.id,
    });
    const username = `e2e.${tag}.emp`;
    await page.goto("/users");

    await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
    const dialog = page.getByRole("dialog", { name: "إضافة مستخدم" });
    const employeeSelect = dialog.getByLabel("الموظف");
    const branchSelect = dialog.getByLabel("الفرع");
    const note = dialog.getByText("الفرع يتحدد من فرع الموظف");

    // Only the free employee, shown as "<name> (<code>)".
    const freeLabel = `${freeEmployee.fullName} (${freeEmployee.code})`;
    await expect(employeeSelect.locator("option", { hasText: freeLabel })).toHaveCount(1);
    await expect(employeeSelect.locator("option", { hasText: takenEmployee.fullName })).toHaveCount(0);
    await expect(employeeSelect).toHaveValue(""); // "بدون موظف"
    await expect(branchSelect).toBeEnabled();

    // A branch chosen first is replaced by the employee's branch, which is then locked.
    await branchSelect.selectOption({ label: otherBranch.name });
    await employeeSelect.selectOption({ label: freeLabel });
    await expect(branchSelect).toHaveValue(branch.id);
    await expect(branchSelect).toBeDisabled();
    await expect(note).toBeVisible();

    // "بدون موظف" → the branch is editable again and keeps its value.
    await employeeSelect.selectOption({ label: "بدون موظف" });
    await expect(branchSelect).toBeEnabled();
    await expect(branchSelect).toHaveValue(branch.id);
    await expect(note).toBeHidden();

    await employeeSelect.selectOption({ label: freeLabel });
    await dialog.getByLabel("اسم المستخدم").fill(username);
    await field(dialog, "password").fill("secret123");
    await field(dialog, "confirmPassword").fill("secret123");
    await dialog.getByLabel("الدور").selectOption("role-accountant");

    const requestPromise = page.waitForRequest((req) => req.method() === "POST");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    expect((await requestPromise).postDataJSON()).toEqual({
      username,
      password: "secret123",
      roleId: "role-accountant",
      employeeId: freeEmployee.id,
      branchId: branch.id,
    });

    await expect(dialog).toBeHidden();
    const cells = rowWith(page, username).getByRole("cell");
    await expect(cells.nth(1)).toHaveText("محاسب");
    await expect(cells.nth(2)).toHaveText(freeEmployee.fullName);
    await expect(cells.nth(3)).toHaveText(branch.name);

    // Now the free employee has a user too: a new add form lists neither of them.
    await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
    await expect(employeeSelect.locator("option", { hasText: tag })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("edit without a password: no password key; with a new password: the user logs in with it", async ({
    page,
    request,
  }) => {
    const user = await createUser(request, {
      username: `e2e.${tag}.old`,
      password: "oldpass1",
      roleId: "role-viewer",
      email: `${tag}.old@example.com`,
      branchId: branch.id,
    });
    const newUsername = `e2e.${tag}.new`;
    await page.goto("/users");

    // 1) Change username + role, no password.
    await page.getByRole("button", { name: `تعديل ${user.username}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل المستخدم" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("اسم المستخدم")).toHaveValue(user.username);
    await expect(dialog.getByLabel("الدور")).toHaveValue("role-viewer");
    await expect(dialog.getByLabel("الدور")).toBeEnabled();
    await expect(dialog.getByLabel("البريد الإلكتروني")).toHaveValue(user.email);
    await expect(dialog.getByLabel("الفرع")).toHaveValue(branch.id);
    await expect(field(dialog, "password")).toHaveValue("");
    await expect(dialog.getByText("كلمة مرور جديدة")).toBeVisible();
    await expect(dialog.getByText("تأكيد كلمة المرور الجديدة")).toBeVisible();
    await expect(dialog.getByText("اتركها فارغة للإبقاء على كلمة المرور الحالية")).toBeVisible();

    await dialog.getByLabel("اسم المستخدم").fill(newUsername);
    await dialog.getByLabel("الدور").selectOption("role-admin");
    let requestPromise = page.waitForRequest((req) => req.method() === "PATCH");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    let patch = await requestPromise;
    expect(patch.url()).toBe(`${API_URL}/users/${user.id}`);
    // employee / branch were not changed → not sent.
    expect(patch.postDataJSON()).toEqual({
      username: newUsername,
      roleId: "role-admin",
      email: user.email,
    });

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "تم تعديل المستخدم بنجاح" })).toBeVisible();
    await expect(rowWith(page, newUsername).getByRole("cell").nth(1)).toHaveText("مدير");
    await expect(rowWith(page, user.username)).toHaveCount(0);
    // The old password still works.
    expect(await loginStatus(request, newUsername, "oldpass1")).toBe(201);

    // 2) A new password: short / mismatch are blocked, then it is saved.
    await page.getByRole("button", { name: `تعديل ${newUsername}` }).click();
    await field(dialog, "password").fill("new12");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog.getByText("كلمة المرور يجب ألا تقل عن 6 أحرف")).toBeVisible();
    await field(dialog, "password").fill("newpass9");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    await expect(dialog.getByText("كلمتا المرور غير متطابقتين")).toBeVisible();
    await field(dialog, "confirmPassword").fill("newpass9");

    requestPromise = page.waitForRequest((req) => req.method() === "PATCH");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    patch = await requestPromise;
    expect(patch.postDataJSON().password).toBe("newpass9");
    expect(patch.postDataJSON()).not.toHaveProperty("confirmPassword");
    await expect(dialog).toBeHidden();

    expect(await loginStatus(request, newUsername, "newpass9")).toBe(201);
    expect(await loginStatus(request, newUsername, "oldpass1")).toBe(401);
  });

  // محاسب sees every branch, so the branch may be cleared.
  test("edit: clearing email, employee and branch sends null", async ({ page, request }) => {
    const employee = await createEmployee(request, branch.id, `موظف مرتبط ${tag}`);
    const user = await createUser(request, {
      username: `e2e.${tag}.clr`,
      password: "secret123",
      roleId: "role-accountant",
      email: `${tag}.clr@example.com`,
      employeeId: employee.id,
      branchId: branch.id,
    });
    await page.goto("/users");
    const cells = rowWith(page, user.username).getByRole("cell");
    await expect(cells.nth(2)).toHaveText(employee.fullName);

    await page.getByRole("button", { name: `تعديل ${user.username}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل المستخدم" });
    // The user's own employee is listed and selected; the branch is locked.
    await expect(dialog.getByLabel("الموظف")).toHaveValue(employee.id);
    await expect(dialog.getByLabel("الفرع")).toBeDisabled();
    await expect(dialog.getByText("الفرع يتحدد من فرع الموظف")).toBeVisible();

    await dialog.getByLabel("البريد الإلكتروني").fill("");
    await dialog.getByLabel("الموظف").selectOption({ label: "بدون موظف" });
    await dialog.getByLabel("الفرع").selectOption({ label: "بدون فرع" });

    const requestPromise = page.waitForRequest((req) => req.method() === "PATCH");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    expect((await requestPromise).postDataJSON()).toEqual({
      username: user.username,
      roleId: "role-accountant",
      email: null,
      employeeId: null,
      branchId: null,
    });

    await expect(dialog).toBeHidden();
    await expect(cells.nth(2)).toHaveText("-");
    await expect(cells.nth(3)).toHaveText("-");
    await expectStackedCell(cells.nth(0), user.username, null); // the email was cleared

    // The API agrees.
    const saved = (await (await getUserById(request, user.id)).json()).data;
    expect(saved).toMatchObject({ email: null, employeeId: null, branchId: null });
  });

  test("role filter (الدور), branch filter and search work together", async ({ page, request }) => {
    const otherBranch = await createBranch(request, `فرع بعيد ${tag}`);
    const employee = await createEmployee(request, branch.id, `موظف بحث ${tag}`);
    const sales = await createUser(request, {
      username: `e2e.${tag}.sales`,
      password: "secret123",
      roleId: "role-sales",
      email: `${tag}.sales@example.com`,
      employeeId: employee.id,
      branchId: branch.id,
    });
    const accountant = await createUser(request, {
      username: `e2e.${tag}.acc`,
      password: "secret123",
      roleId: "role-accountant",
      branchId: branch.id,
    });
    const farSales = await createUser(request, {
      username: `e2e.${tag}.far`,
      password: "secret123",
      roleId: "role-sales",
      branchId: otherBranch.id,
    });
    await page.goto("/users");

    const roleFilter = page.getByLabel("تصفية حسب الدور");
    const branchFilter = page.getByLabel("تصفية حسب الفرع");
    const search = page.getByPlaceholder("ابحث باسم المستخدم أو البريد أو اسم الموظف");

    await search.fill(tag);
    await expect(rowWith(page, tag)).toHaveCount(3);
    await expect(page.getByText("عدد المستخدمين: 3")).toBeVisible();

    // Role only.
    await roleFilter.selectOption({ label: "بياع" });
    await expect(rowWith(page, sales.username)).toHaveCount(1);
    await expect(rowWith(page, farSales.username)).toHaveCount(1);
    await expect(rowWith(page, accountant.username)).toHaveCount(0);
    await expect(page.getByText("عدد المستخدمين: 2")).toBeVisible();

    // Role + branch.
    await branchFilter.selectOption({ label: branch.name });
    await expect(rowWith(page, sales.username)).toHaveCount(1);
    await expect(page.getByText("عدد المستخدمين: 1")).toBeVisible();

    // All roles + branch.
    await roleFilter.selectOption({ label: "كل الأدوار" });
    await expect(page.getByText("عدد المستخدمين: 2")).toBeVisible();

    // Search by employee name, by email and by username (case-insensitive), all filters off.
    await branchFilter.selectOption({ label: "كل الفروع" });
    await search.fill(`  ${employee.fullName}  `);
    await expect(rowWith(page, sales.username)).toHaveCount(1);
    await expect(page.getByText("عدد المستخدمين: 1")).toBeVisible();
    await search.fill(sales.email.toUpperCase());
    await expect(rowWith(page, sales.username)).toHaveCount(1);
    await expect(page.getByText("عدد المستخدمين: 1")).toBeVisible();
    await search.fill(farSales.username.toUpperCase());
    await expect(rowWith(page, farSales.username)).toHaveCount(1);
    await expect(page.getByText("عدد المستخدمين: 1")).toBeVisible();

    // Nothing matches.
    await roleFilter.selectOption({ label: "محاسب" });
    await expect(page.getByText("لا توجد نتائج مطابقة")).toBeVisible();
    await expect(page.getByText("عدد المستخدمين: 0")).toBeVisible();
  });

  test('delete: "إلغاء" keeps the user, "حذف المستخدم" removes it and it can no longer log in', async ({
    page,
    request,
  }) => {
    const user = await createUser(request, { username: `e2e.${tag}.del`, password: "secret123", roleId: "role-accountant" });
    await page.goto("/users");
    await expect(rowWith(page, user.username)).toHaveCount(1);

    // Cancel
    await page.getByRole("button", { name: `حذف ${user.username}` }).click();
    const dialog = page.getByRole("dialog", { name: "حذف المستخدم" });
    await expect(dialog).toContainText(
      `هل أنت متأكد من حذف المستخدم "${user.username}"؟ لن يتمكن من الدخول على البرنامج بعد الحذف.`,
    );
    await dialog.getByRole("button", { name: "إلغاء" }).click();
    await expect(dialog).toBeHidden();
    await expect(rowWith(page, user.username)).toHaveCount(1);

    // Confirm
    await page.getByRole("button", { name: `حذف ${user.username}` }).click();
    await dialog.getByRole("button", { name: "حذف المستخدم" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "تم حذف المستخدم بنجاح" })).toBeVisible();
    await expect(rowWith(page, user.username)).toHaveCount(0);

    // The API agrees: gone, and the login is refused.
    expect((await getUserById(request, user.id)).status()).toBe(404);
    expect(await loginStatus(request, user.username, "secret123")).toBe(401);
  });

  test("unsaved changes: a changed form asks first, an untouched one closes directly", async ({
    page,
    request,
  }) => {
    const user = await createUser(request, { username: `e2e.${tag}.keep`, password: "secret123", roleId: "role-accountant" });
    await page.goto("/users");
    const discard = page.getByRole("dialog", { name: "تجاهل التغييرات" });

    // Untouched edit form: Escape closes directly.
    await page.getByRole("button", { name: `تعديل ${user.username}` }).click();
    const editForm = page.getByRole("dialog", { name: "تعديل المستخدم" });
    await expect(editForm).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editForm).toBeHidden();
    await expect(discard).toHaveCount(0);

    // Add form: only a typed password counts as a change.
    await page.getByRole("button", { name: "إضافة مستخدم" }).first().click();
    const addForm = page.getByRole("dialog", { name: "إضافة مستخدم" });
    await field(addForm, "password").fill("abc123");
    await addForm.getByRole("button", { name: "إلغاء" }).click();
    await expect(discard).toBeVisible();
    await discard.getByRole("button", { name: "إلغاء" }).click();
    await expect(field(addForm, "password")).toHaveValue("abc123");

    await page.keyboard.press("Escape");
    await discard.getByRole("button", { name: "تجاهل التغييرات" }).click();
    await expect(discard).toBeHidden();
    await expect(addForm).toBeHidden();
  });
});
