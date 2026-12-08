// The 5 default roles on the REAL API (week5flow W5-2 … W5-5, 00-overview.txt "The default roles"): for each role a
// tagged user is created by API (a branch-scoped role gets the OLDEST branch), logs in through the LOGIN PAGE, and:
//   - the Header shows the role's name (GET /roles/:id);
//   - the Sidebar links are EXACTLY the pages canOpenPage (src/routes/pagePermissions.js) allows for the role's
//     permissions from GET /roles/:id (computed, not a hand-written list), in the Sidebar's order;
//   - one refused URL shows "ليس لديك صلاحية لعرض هذه الصفحة".
// The user is deleted at the end (its username keeps the run tag: a deleted username is never free again).
import { test, expect, isApiUp, apiLogin, getOldestRecord, randomTag, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { canOpenPage } from "../src/routes/pagePermissions.js";
import {
  NAV_LINKS,
  NO_PAGE_PERMISSION,
  createUserByApi,
  deleteUserByApi,
  loginThroughPage,
  openAllSidebarGroups,
} from "./session-helpers";

const PASSWORD = "Roles@123";

// The 5 default roles (the system administrator is the admin user itself); `short` goes into the username.
// Whether a role needs a branch is read from its permissions (no branches.all = branch-scoped).
const DEFAULT_ROLES = [
  { id: "role-sales", short: "sales" },
  { id: "role-storekeeper", short: "store" },
  { id: "role-viewer", short: "viewer" },
  { id: "role-accountant", short: "acct" },
  { id: "role-admin", short: "admin" },
];

test.describe("with backend: each default role logs in and sees exactly its pages", () => {
  let token;
  let createdUser;

  test.beforeEach(async ({ request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    token = (await apiLogin(request)).access_token;
    createdUser = null;
  });

  test.afterEach(async ({ request }) => {
    if (createdUser) await deleteUserByApi(request, token, createdUser.id);
  });

  for (const { id: roleId, short } of DEFAULT_ROLES) {
    test(`${roleId}: role name in the Header, the Sidebar = canOpenPage, a refused URL`, async ({ page, request }) => {
      const roleResponse = await request.get(`${API_URL}/roles/${roleId}`, { headers: { Authorization: `Bearer ${token}` } });
      expect(roleResponse.ok(), `GET /roles/${roleId}`).toBeTruthy();
      const role = (await roleResponse.json()).data;
      // The session user as the app reads it (permissions from the role; not the system administrator).
      const sessionUser = { role: { id: role.id, name: role.name, isSuperAdmin: false }, permissions: role.permissions };
      const scoped = !role.permissions.includes("branches.all");

      const branch = scoped ? await getOldestRecord(request, token, "/branch") : null;
      if (scoped) expect(branch, "a branch-scoped role needs a branch: no branch on this DB").toBeTruthy();
      const username = `e2e.${short}.${randomTag()}`;
      createdUser = await createUserByApi(request, token, {
        username,
        password: PASSWORD,
        roleId,
        ...(scoped ? { branchId: branch.id } : {}),
      });

      await openAllSidebarGroups(page);
      await loginThroughPage(page, username, PASSWORD);
      await expect(page.getByRole("banner")).toContainText(role.name);

      const allowed = NAV_LINKS.filter((link) => canOpenPage(sessionUser, link.path));
      const refused = NAV_LINKS.filter((link) => !canOpenPage(sessionUser, link.path));
      expect(refused.length, "every default role is refused at least one page").toBeGreaterThan(0);
      const nav = page.getByRole("navigation");
      await expect(nav.getByRole("link")).toHaveText(allowed.map((link) => link.label));

      // A refused page by its URL: the no-permission page, the Sidebar unchanged.
      await page.goto(refused[0].path);
      await expect(page.getByRole("heading", { name: NO_PAGE_PERMISSION }), refused[0].path).toBeVisible();
      await expect(nav.getByRole("link")).toHaveText(allowed.map((link) => link.label));

      // An allowed page (not home) opens without the no-permission text.
      const firstPage = allowed.find((link) => link.path !== "/");
      await nav.getByRole("link", { name: firstPage.label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${firstPage.path}$`));
      await expect(page.getByRole("heading", { level: 1, name: firstPage.label })).toBeVisible();
      await expect(page.getByText(NO_PAGE_PERMISSION)).toHaveCount(0);
    });
  }
});
