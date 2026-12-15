// Roles page (الأدوار والصلاحيات).
//
// "with backend" tests use the real local API (Docker) and are skipped when it is down. Every role a test creates has
// the test's random tag in its name (a deleted role keeps its name for ever: a fixed name would fail the next run);
// afterEach deletes them. The default roles are never changed.
// "mocked API" tests fake /roles and /permissions (a role with users, a 409 on the name, a role deleted meanwhile).
import {
  test,
  expect,
  setSession,
  setFakeSession,
  isApiUp,
  apiLogin,
  createByApi,
  deleteByTag,
  randomTag,
  expectStackedCell,
  API_URL,
  API_DOWN_MESSAGE,
} from "./helpers";
import { CORS } from "./permission-fixtures";
import { formatCount } from "../src/utils/format.js";
import { openAllSidebarGroups } from "./session-helpers";

function rowWith(page, text) {
  return page.getByRole("row").filter({ hasText: text });
}

// Every key of GET /permissions, in display order.
function allKeys(groups) {
  return groups.flatMap((group) => group.items.map((item) => item.key));
}

// `keys` in display order (what the page sends).
function inOrder(groups, keys) {
  return allKeys(groups).filter((key) => keys.includes(key));
}

test.describe("with backend", () => {
  let token;
  let tag;
  let groups; // GET /permissions

  const headers = () => ({ Authorization: `Bearer ${token}` });

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    const session = await apiLogin(request);
    token = session.access_token;
    groups = (await (await request.get(`${API_URL}/permissions`, { headers: headers() })).json()).data;
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!token || !tag) return;
    await deleteByTag(request, token, "/roles", tag);
    tag = undefined;
  });

  test('create: "تحديد الكل" of 2 groups + one item → the body is exactly { name, description, permissions }', async ({
    page,
  }) => {
    const name = `دور اختبار ${tag}`;
    const [firstGroup, secondGroup, thirdGroup] = [groups[0], groups[1], groups[2]];
    const oneItem = firstGroup.items[0];
    const expected = inOrder(groups, [
      oneItem.key,
      ...secondGroup.items.map((item) => item.key),
      ...thirdGroup.items.map((item) => item.key),
    ]);

    await openAllSidebarGroups(page);
    await page.goto("/");
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link")).toContainText(["المستخدمين", "الأدوار والصلاحيات"]);
    await nav.getByRole("link", { name: "الأدوار والصلاحيات" }).click();
    await expect(page).toHaveURL(/\/roles$/);
    await expect(page.getByRole("heading", { name: "الأدوار والصلاحيات" })).toBeVisible();

    await page.getByRole("button", { name: "إضافة دور" }).click();
    const dialog = page.getByRole("dialog", { name: "إضافة دور" });
    await expect(dialog.getByLabel("اسم الدور")).toBeFocused();
    // No permission yet: the amber hint + "0 من <N>" (N = the count of GET /permissions: 96 since Week 10).
    const zeroHint = dialog.getByText("الدور ده من غير أي صلاحية: المستخدم هيشوف الرئيسية بس");
    await expect(zeroHint).toBeVisible();
    await expect(dialog.getByText(`الصلاحيات المختارة: 0 من ${allKeys(groups).length}`)).toBeVisible();

    await dialog.getByLabel("اسم الدور").fill(`  ${name}  `);
    await dialog.getByLabel("الوصف").fill("دور للاختبار الآلي");

    // One item of the first group → its "تحديد الكل" is indeterminate, "1 / M".
    await dialog.getByRole("checkbox", { name: oneItem.label, exact: true }).check();
    const firstAll = dialog.getByRole("checkbox", { name: `تحديد الكل: ${firstGroup.group}` });
    await expect(firstAll).not.toBeChecked();
    await expect(firstAll).toHaveJSProperty("indeterminate", true);
    await expect(dialog.getByText(`1 / ${firstGroup.items.length}`)).toBeVisible();
    await expect(zeroHint).toBeHidden();

    // Two whole groups.
    for (const group of [secondGroup, thirdGroup]) {
      const all = dialog.getByRole("checkbox", { name: `تحديد الكل: ${group.group}` });
      await all.check();
      await expect(all).toHaveJSProperty("indeterminate", false);
      for (const item of group.items) {
        await expect(dialog.getByRole("checkbox", { name: item.label, exact: true })).toBeChecked();
      }
    }
    await expect(dialog.getByText(`الصلاحيات المختارة: ${expected.length} من ${allKeys(groups).length}`)).toBeVisible();

    const requestPromise = page.waitForRequest((req) => req.method() === "POST" && req.url() === `${API_URL}/roles`);
    await dialog.getByRole("button", { name: "حفظ" }).click();
    expect((await requestPromise).postDataJSON()).toEqual({
      name,
      description: "دور للاختبار الآلي",
      permissions: expected,
    });

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("alert").filter({ hasText: "تم حفظ الدور" })).toBeVisible();
    const cells = rowWith(page, name).getByRole("cell");
    await expectStackedCell(cells.nth(0), name, "دور للاختبار الآلي");
    await expect(cells.nth(1)).toHaveText(formatCount(expected.length, "صلاحية", "صلاحيات"));
    await expect(cells.nth(2)).toHaveText("0");
  });

  test("edit: opens with GET /roles/:id, the permissions are REPLACED and an emptied description is null", async ({
    page,
    request,
  }) => {
    const [firstGroup, secondGroup] = [groups[0], groups[1]];
    const role = await createByApi(request, token, "/roles", {
      name: `دور تعديل ${tag}`,
      description: "وصف قديم",
      permissions: firstGroup.items.map((item) => item.key),
    });
    await page.goto("/roles");

    const roleLoaded = page.waitForResponse((res) => res.url() === `${API_URL}/roles/${role.id}`);
    await page.getByRole("button", { name: `تعديل ${role.name}` }).click();
    await roleLoaded;
    const dialog = page.getByRole("dialog", { name: "تعديل الدور" });
    await expect(dialog.getByLabel("اسم الدور")).toHaveValue(role.name);
    await expect(dialog.getByText("المستخدمين على الدور: لا يوجد")).toBeVisible();
    await expect(dialog.getByRole("checkbox", { name: `تحديد الكل: ${firstGroup.group}` })).toBeChecked();

    // Untouched: Escape closes directly; then the real change.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: `تعديل ${role.name}` }).click();
    await dialog.getByRole("checkbox", { name: `تحديد الكل: ${firstGroup.group}` }).uncheck();
    await dialog.getByRole("checkbox", { name: secondGroup.items[0].label, exact: true }).check();
    await dialog.getByLabel("الوصف").fill("");

    const requestPromise = page.waitForRequest((req) => req.method() === "PATCH");
    await dialog.getByRole("button", { name: "حفظ" }).click();
    const patch = await requestPromise;
    expect(patch.url()).toBe(`${API_URL}/roles/${role.id}`);
    expect(patch.postDataJSON()).toEqual({
      name: role.name,
      description: null,
      permissions: [secondGroup.items[0].key],
    });
    await expect(dialog).toBeHidden();
    await expect(rowWith(page, role.name).getByRole("cell").nth(1)).toHaveText("1 صلاحية");

    const saved = (await (await request.get(`${API_URL}/roles/${role.id}`, { headers: headers() })).json()).data;
    expect(saved).toMatchObject({ description: null, permissions: [secondGroup.items[0].key] });
  });

  test('delete: "حذف الدور" asks first, then the role leaves the list (404 by id)', async ({ page, request }) => {
    const role = await createByApi(request, token, "/roles", { name: `دور حذف ${tag}`, permissions: [] });
    await page.goto("/roles");

    await page.getByRole("button", { name: `حذف ${role.name}` }).click();
    const dialog = page.getByRole("dialog", { name: "حذف الدور" });
    await expect(dialog).toContainText(`هل تريد حذف الدور «${role.name}»؟`);
    await dialog.getByRole("button", { name: "إلغاء" }).click();
    await expect(rowWith(page, role.name)).toHaveCount(1);

    await page.getByRole("button", { name: `حذف ${role.name}` }).click();
    await dialog.getByRole("button", { name: "حذف الدور" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "تم حذف الدور" })).toBeVisible();
    await expect(rowWith(page, role.name)).toHaveCount(0);
    expect((await request.get(`${API_URL}/roles/${role.id}`, { headers: headers() })).status()).toBe(404);
  });

  test('the system administrator\'s role: "كل الصلاحيات", edit / delete disabled with the reason', async ({ page }) => {
    await page.goto("/roles");
    const row = rowWith(page, "مدير النظام").first();
    await expect(row.getByRole("cell").nth(1)).toHaveText("كل الصلاحيات");
    for (const action of ["تعديل", "حذف"]) {
      const button = row.getByRole("button", { name: `${action} مدير النظام` });
      await expect(button).toBeDisabled();
      await expect(button).toHaveAttribute("title", "دور مدير النظام لا يمكن تعديله أو حذفه");
    }
  });
});

test.describe("mocked API", () => {
  const GROUPS = [
    { group: "المخزن", items: [{ key: "stock.view", label: "عرض أرصدة المخزن وكارت الصنف" }] },
    { group: "الإدارة", items: [{ key: "users.manage", label: "إدارة المستخدمين" }] },
  ];
  const BUSY_ROLE = {
    id: "r-busy",
    name: "بياع مشغول",
    description: null,
    isSuperAdmin: false,
    permissions: ["stock.view"],
    usersCount: 3,
  };

  // /roles (list, one, writes) + /permissions. `onRole(route)` answers everything under /roles/… and POST /roles.
  async function mockRoles(page, onRole) {
    await page.route(
      (url) => url.origin === API_URL && url.pathname === "/permissions",
      (route) => route.fulfill({ json: { message: "ok", data: GROUPS }, headers: CORS }),
    );
    await page.route(
      (url) => url.origin === API_URL && url.pathname.startsWith("/roles"),
      (route) => {
        const req = route.request();
        if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
        if (req.method() === "GET" && new URL(req.url()).pathname === "/roles") {
          return route.fulfill({ json: { message: "ok", data: [BUSY_ROLE] }, headers: CORS });
        }
        return onRole(route);
      },
    );
  }

  function error(route, statusCode, code, field) {
    return route.fulfill({
      status: statusCode,
      headers: CORS,
      json: { statusCode, message: "x", error: "x", code, field },
    });
  }

  test("a role with users: delete disabled with the number of users, edit still works", async ({ page }) => {
    await setFakeSession(page);
    await mockRoles(page, (route) => error(route, 500, "INTERNAL_ERROR", null));
    await page.goto("/roles");

    const remove = page.getByRole("button", { name: `حذف ${BUSY_ROLE.name}` });
    await expect(remove).toBeDisabled();
    await expect(remove).toHaveAttribute("title", "الدور ده عليه 3 مستخدمين: انقلهم لدور تاني الأول");
    await expect(page.getByRole("button", { name: `تعديل ${BUSY_ROLE.name}` })).toBeEnabled();
    await expect(rowWith(page, BUSY_ROLE.name).getByRole("cell").nth(2)).toHaveText("3");
  });

  test.describe("server errors", () => {
    test.use({ allowedConsoleErrors: [/status of (404|409)/] });

    test('409 BELONGS_TO_DELETED name → "اسم الدور مستخدم قبل كده" under the name', async ({ page }) => {
      await setFakeSession(page);
      await mockRoles(page, (route) => error(route, 409, "BELONGS_TO_DELETED", "name"));
      await page.goto("/roles");

      await page.getByRole("button", { name: "إضافة دور" }).click();
      const dialog = page.getByRole("dialog", { name: "إضافة دور" });
      await dialog.getByLabel("اسم الدور").fill("اسم قديم");
      await dialog.getByRole("button", { name: "حفظ" }).click();
      await expect(dialog.getByText("اسم الدور مستخدم قبل كده")).toBeVisible();
      await expect(dialog.getByLabel("اسم الدور")).toHaveClass(/border-red-600/);
      await expect(dialog.getByRole("alert")).toHaveCount(1); // only the zero-permissions hint
    });

    test("edit of a role deleted meanwhile (404): the form closes with the message", async ({ page }) => {
      await setFakeSession(page);
      await mockRoles(page, (route) => error(route, 404, "NOT_FOUND", null));
      await page.goto("/roles");

      await page.getByRole("button", { name: `تعديل ${BUSY_ROLE.name}` }).click();
      await expect(page.getByRole("alert").filter({ hasText: "الدور غير موجود أو محذوف" })).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });
  });
});
