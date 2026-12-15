// PERMISSIONS × PAGES on the REAL API (prompt 73 part C): the Week 7 default roles (بياع · أمين مخزن · عرض فقط ·
// محاسب · مدير), each a tagged user created by API (a branch-scoped role gets the permanent van's branch, so it has
// a vehicle, days and documents of its own), logged in through the LOGIN PAGE. Then EVERY page of
// src/routes/pagePermissions.js (+ the details pages "/<module>/:id", with real ids of that branch) is opened:
//   - allowed (canOpenPage) → the page settles with no console error, no ErrorState, no inline 403, no not-found;
//   - refused → "ليس لديك صلاحية لعرض هذه الصفحة" and no API call but the session check;
//   - the Sidebar = exactly the allowed links (NAV_LINKS ∩ canOpenPage, in order);
//   - hidden cost (no cost.view): NO API answer holds a cost key (the 10 of week6flow), no cost column / field;
//   - branch scope (no branches.all): every list answer of a branch document / vehicle / day / count / transfer is
//     of his branch, the الفرع filters are hidden or disabled; a أمين مخزن of ANOTHER branch sees no van, the van's
//     page and its day = the not-found state.
// READ ONLY: GET pages only (no button is clicked); the users are deleted at the end.
import { test, expect, isApiUp, apiLogin, randomTag, getE2eVehicle, allowConsoleErrorOnce, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { canOpenPage, PAGE_PATTERNS } from "../src/routes/pagePermissions.js";
import { NAV_LINKS, NO_PAGE_PERMISSION, createUserByApi, deleteUserByApi, loginThroughPage, openAllSidebarGroups } from "./session-helpers";

const PASSWORD = "Matrix@123";
const COST_KEYS = new Set([
  "costPrice",
  "unitCost",
  "totalCost",
  "avgCostAfter",
  "avgCost",
  "stockUnitCost",
  "lineCost",
  "grossProfit",
  "stockValue",
  "grossMargin",
  // Week 10 (FRONTEND_WEEK10_READ_FIRST 0.3).
  "landedCost",
  "landedUnitCost",
  "stockCost",
  "cogsCost",
]);
// A column header / field label that shows a cost (th + dt of the page).
// The not-found state of a details page ("… غير موجود أو محذوف" / "العربية غير موجودة أو محذوفة").
const NOT_FOUND = /غير موجودة? أو محذوفة?/;
const COST_LABEL = /تكلفة|التكلفة|مجمل الربح|نسبة الربح|قيمة المخزون|قيمة التحويل/;
// The details pages (not in PAGE_RULES: a rule covers its sub-pages).
const DETAIL_PATTERNS = [
  "/purchase-quotations/:id",
  "/purchase-invoices/:id",
  "/purchase-returns/:id",
  "/sales-quotations/:id",
  "/sales-invoices/:id",
  "/sales-returns/:id",
  "/stock-transfers/:id",
  "/stock-counts/:id",
  "/journal-entries/:id",
  "/receipt-vouchers/:id",
  "/payment-vouchers/:id",
  "/vehicles/:id",
  "/vehicle-expenses/:id",
  "/vehicle-days/:id",
  "/purchase-costs/:id",
];
// The list answers that must hold ONLY the scoped user's branch: path → the branch test of one item.
const SCOPED_LISTS = {
  "/vehicles": (item, scope) => item.branchId === scope.branchId,
  "/vehicle-days": (item, scope) => item.branchId === scope.branchId,
  "/vehicle-expenses": (item, scope) => item.branchId === scope.branchId,
  "/sales-quotations": (item, scope) => item.branchId === scope.branchId,
  "/sales-invoices": (item, scope) => item.branchId === scope.branchId,
  "/sales-returns": (item, scope) => item.branchId === scope.branchId,
  "/purchase-quotations": (item, scope) => item.branchId === scope.branchId,
  "/purchase-invoices": (item, scope) => item.branchId === scope.branchId,
  "/purchase-returns": (item, scope) => item.branchId === scope.branchId,
  "/receipt-vouchers": (item, scope) => item.branchId === scope.branchId,
  "/payment-vouchers": (item, scope) => item.branchId === scope.branchId,
  "/purchase-costs": (item, scope) => item.branchId === scope.branchId,
  "/stock-counts": (item, scope) => scope.warehouseIds.has(item.warehouseId),
  "/stock-transfers": (item, scope) => scope.warehouseIds.has(item.fromWarehouseId) || scope.warehouseIds.has(item.toWarehouseId),
};

const ROLES = [
  { id: "role-sales", short: "sales" },
  { id: "role-storekeeper", short: "store" },
  { id: "role-viewer", short: "viewer" },
  { id: "role-accountant", short: "acct" },
  { id: "role-admin", short: "admin" },
];

let admin;
let createdUser;

async function adminGet(request, path, params = {}) {
  const response = await request.get(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${admin.access_token}` }, params });
  expect(response.ok(), `GET ${path} answered ${response.status()}`).toBeTruthy();
  return (await response.json()).data;
}

// The first item of a paginated list that belongs to the branch → { id, inBranch }; none → the first item, inBranch
// false (a scoped user must then get the not-found state: another branch's record = 404).
async function idInBranch(request, path, inBranch) {
  let first;
  for (let page = 1; page <= 5; page += 1) {
    const data = await adminGet(request, path, { page, pageSize: 100 });
    first ??= data.items[0];
    const found = data.items.find(inBranch);
    if (found) return { id: found.id, inBranch: true };
    if (page >= data.meta.totalPages) break;
  }
  return { id: first?.id, inBranch: false };
}

// Modules whose list may be empty on a fresh database (no demo record): their ":id" pages are skipped then.
const OPTIONAL_MODULES = ["cash-transfers", "scrap-notes", "maintenance-orders", "purchase-costs"];

// One real id per ":id" pattern, of the van's branch where the list has one.
async function loadIds(request, vehicle) {
  const branchId = vehicle.branchId;
  const warehouses = await adminGet(request, "/inventory");
  const warehouseIds = new Set(warehouses.filter((row) => row.branchId === branchId).map((row) => row.id));
  const byBranch = (item) => item.branchId === branchId;
  const ids = {
    "purchase-quotations": await idInBranch(request, "/purchase-quotations", byBranch),
    "purchase-invoices": await idInBranch(request, "/purchase-invoices", byBranch),
    "purchase-returns": await idInBranch(request, "/purchase-returns", byBranch),
    "sales-quotations": await idInBranch(request, "/sales-quotations", byBranch),
    "sales-invoices": await idInBranch(request, "/sales-invoices", byBranch),
    "sales-returns": await idInBranch(request, "/sales-returns", byBranch),
    "stock-transfers": await idInBranch(request, "/stock-transfers", (item) => warehouseIds.has(item.fromWarehouseId)),
    "stock-counts": await idInBranch(request, "/stock-counts", (item) => warehouseIds.has(item.warehouseId)),
    "journal-entries": await idInBranch(request, "/journal-entries", byBranch),
    "receipt-vouchers": await idInBranch(request, "/receipt-vouchers", byBranch),
    "payment-vouchers": await idInBranch(request, "/payment-vouchers", byBranch),
    "vehicle-expenses": await idInBranch(request, "/vehicle-expenses", byBranch),
    "vehicle-days": await idInBranch(request, "/vehicle-days", (item) => item.vehicleId === vehicle.id),
    vehicles: { id: vehicle.id, inBranch: true },
    accounts: { id: "acc-1101", inBranch: true },
    // Week 8 / 10 documents: the database may hold none (see OPTIONAL_MODULES).
    "cash-transfers": await idInBranch(request, "/cash-transfers", byBranch),
    "scrap-notes": await idInBranch(request, "/scrap-notes", byBranch),
    "maintenance-orders": await idInBranch(request, "/maintenance-orders", byBranch),
    "purchase-costs": await idInBranch(request, "/purchase-costs", byBranch),
    customers: { id: (await adminGet(request, "/customer"))[0]?.id, inBranch: true },
    suppliers: { id: (await adminGet(request, "/supplier"))[0]?.id, inBranch: true },
    employees: { id: (await adminGet(request, "/employees"))[0]?.id, inBranch: true },
  };
  for (const [module, { id }] of Object.entries(ids)) {
    if (!OPTIONAL_MODULES.includes(module)) expect(id, `an id for /${module}/:id`).toBeTruthy();
  }
  return { ids, scope: { branchId, warehouseIds } };
}

// Every page to open: the rules' patterns + the details pages, ":id" = the module's id; "/" first.
// → [{ path, otherBranch }] (otherBranch = the id is not of the van's branch).
function concretePages(ids) {
  const patterns = ["/", ...PAGE_PATTERNS, ...DETAIL_PATTERNS];
  return [...new Set(patterns)]
    .filter((pattern) => !pattern.includes(":id") || ids[pattern.split("/")[1]]?.id)
    .map((pattern) => {
      const record = pattern.includes(":id") ? ids[pattern.split("/")[1]] : null;
      return { path: pattern.replace(":id", () => record.id), otherBranch: record ? !record.inBranch : false };
    });
}

// Which keys of COST_KEYS an answer holds (any depth).
function costKeysIn(value, found = new Set()) {
  if (Array.isArray(value)) value.forEach((item) => costKeysIn(item, found));
  else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (COST_KEYS.has(key)) found.add(key);
      costKeysIn(item, found);
    }
  }
  return found;
}

// Records what the API answered while one page was open: { path → status }, problems of cost / branch.
function watchApi(page, current, { hideCost, scope }) {
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (url.origin !== API_URL || response.request().method() !== "GET") return;
    const visit = current.visit;
    if (!visit) return;
    visit.calls.push(`${url.pathname} ${response.status()}`);
    if (!response.ok()) return;
    let data;
    try {
      data = (await response.json()).data;
    } catch {
      return;
    }
    if (hideCost) {
      const keys = costKeysIn(data);
      if (keys.size > 0) visit.problems.push(`cost keys in GET ${url.pathname}${url.search}: ${[...keys].join(", ")}`);
    }
    const inScope = scope && SCOPED_LISTS[url.pathname];
    if (inScope) {
      const items = Array.isArray(data) ? data : (data?.items ?? []);
      const others = items.filter((item) => !inScope(item, scope));
      if (others.length > 0) visit.problems.push(`GET ${url.pathname}: ${others.length} item(s) of another branch (${others[0].code})`);
    }
  });
  page.on("console", (message) => {
    if (message.type() === "error" && current.visit) current.visit.problems.push(`console error: ${message.text()}`);
  });
  page.on("pageerror", (error) => current.visit?.problems.push(`page error: ${error.message}`));
}

// A details page of a record the user may not see: its GET answers 404, once per load (dev StrictMode loads twice).
function allowNotFoundLoads(page) {
  allowConsoleErrorOnce(page, /status of 404/);
  allowConsoleErrorOnce(page, /status of 404/);
}

// Opens one page and waits until it settled (no spinner in <main>).
async function openPage(page, path) {
  await page.goto(path);
  const main = page.locator("main");
  await expect(main.locator("h1").first().or(main.getByText(NO_PAGE_PERMISSION))).toBeVisible({ timeout: 20_000 });
  await expect(main.locator(".animate-spin")).toHaveCount(0, { timeout: 20_000 });
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  return main;
}

// What is wrong on an ALLOWED page (beside the API problems).
async function allowedPageProblems(main, { hideCost, scoped }) {
  const problems = [];
  if (await main.getByText(NO_PAGE_PERMISSION).count()) problems.push("shows the no-permission page");
  if (await main.getByRole("button", { name: "إعادة المحاولة" }).count()) problems.push(`ErrorState: ${await main.innerText()}`.slice(0, 300));
  if (await main.getByText("ليس لديك صلاحية لتنفيذ هذه العملية").count()) problems.push("an inline 403");
  if (await main.getByText(NOT_FOUND).count()) problems.push("a not-found state");
  if (hideCost) {
    const labels = await main.locator("th:visible, dt:visible").allInnerTexts();
    const shown = labels.filter((label) => COST_LABEL.test(label));
    if (shown.length > 0) problems.push(`cost labels shown: ${shown.join(" | ")}`);
  }
  if (scoped) {
    for (const control of await main.getByLabel("الفرع", { exact: true }).all()) {
      if ((await control.isVisible()) && (await control.isEnabled())) problems.push("an ENABLED الفرع filter / field");
    }
  }
  return problems;
}

async function loginAs(page, request, roleId, short, branchId) {
  const role = await adminGet(request, `/roles/${roleId}`);
  const scoped = !role.permissions.includes("branches.all");
  const username = `e2e.mx${short}.${randomTag()}`;
  createdUser = await createUserByApi(request, admin.access_token, {
    username,
    password: PASSWORD,
    roleId,
    ...(scoped ? { branchId } : {}),
  });
  await openAllSidebarGroups(page);
  await loginThroughPage(page, username, PASSWORD);
  const sessionUser = { role: { id: role.id, name: role.name, isSuperAdmin: false }, permissions: role.permissions };
  return { role, scoped, sessionUser, hideCost: !role.permissions.includes("cost.view") };
}

test.describe("with backend: every page × the Week 7 default roles", () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    admin = await apiLogin(request);
    createdUser = null;
  });

  test.afterEach(async ({ request }) => {
    if (createdUser) await deleteUserByApi(request, admin.access_token, createdUser.id);
  });

  for (const { id: roleId, short } of ROLES) {
    test(`${roleId}: every page allowed / refused as pagePermissions says, the Sidebar, hidden cost, branch scope`, async ({ page, request }) => {
      test.setTimeout(900_000);
      const vehicle = await getE2eVehicle(request, admin.access_token);
      const { ids, scope } = await loadIds(request, vehicle);
      const { scoped, sessionUser, hideCost, role } = await loginAs(page, request, roleId, short, vehicle.branchId);

      // The Sidebar: exactly the allowed links, in order.
      const expectedLinks = NAV_LINKS.filter((link) => canOpenPage(sessionUser, link.path)).map((link) => link.label);
      await expect(page.getByRole("navigation").getByRole("link")).toHaveText(expectedLinks);

      const current = { visit: null };
      watchApi(page, current, { hideCost, scope: scoped ? scope : null });
      const report = [];
      const notFoundPages = [];
      let allowedCount = 0;
      for (const { path, otherBranch } of concretePages(ids)) {
        const allowed = canOpenPage(sessionUser, path);
        // A scoped user on a record of another branch: the server answers 404 → the page's not-found state.
        const notFoundExpected = allowed && scoped && otherBranch;
        if (notFoundExpected) allowNotFoundLoads(page);
        current.visit = { calls: [], problems: [] };
        const main = await openPage(page, path);
        const visit = current.visit;
        if (allowed) allowedCount += 1;
        if (notFoundExpected) {
          visit.problems = visit.problems.filter((problem) => !/status of 404/.test(problem));
          if ((await main.getByText(NOT_FOUND).count()) === 0) visit.problems.push("another branch's record is NOT the not-found state");
          notFoundPages.push(path);
        } else if (allowed) {
          visit.problems.push(...(await allowedPageProblems(main, { hideCost, scoped })));
          const refusedCalls = visit.calls.filter((call) => / 403$/.test(call));
          if (refusedCalls.length > 0) visit.problems.push(`403 answers: ${refusedCalls.join(", ")}`);
        } else {
          if ((await main.getByText(NO_PAGE_PERMISSION).count()) === 0) visit.problems.push("a refused page is NOT the no-permission page");
          // The session check + the Sidebar's brand (GET /settings, every page since Week 9) are not the page's calls.
          const pageCalls = visit.calls.filter((call) => !call.startsWith("/auth/me ") && !call.startsWith("/settings "));
          if (pageCalls.length > 0) visit.problems.push(`API calls on a refused page: ${pageCalls.join(", ")}`);
        }
        current.visit = null;
        for (const problem of visit.problems) report.push(`${path} (${allowed ? "allowed" : "refused"}): ${problem}`);
      }
      console.log(
        `[matrix] ${role.name} (${role.permissions.length} keys, ${scoped ? "scoped" : "all branches"}, ${hideCost ? "no cost" : "cost"}): ` +
          `${concretePages(ids).length} pages, ${allowedCount} allowed` +
          `${notFoundPages.length ? ` (${notFoundPages.join(", ")} of another branch → not found)` : ""}, ${report.length} problem(s)`,
      );
      expect(report, `${role.name}: the pages`).toEqual([]);
    });
  }

  test("a أمين مخزن of ANOTHER branch: no van in the list, the van's page and its day = not found", async ({ page, request }) => {
    test.setTimeout(120_000);
    const vehicle = await getE2eVehicle(request, admin.access_token);
    const branches = await adminGet(request, "/branch");
    const other = branches.find((branch) => branch.id !== vehicle.branchId);
    expect(other, "a second branch").toBeTruthy();
    const day = (await idInBranch(request, "/vehicle-days", (item) => item.vehicleId === vehicle.id)).id;
    await loginAs(page, request, "role-storekeeper", "other", other.id);

    const vehicles = page.waitForResponse((res) => res.url().startsWith(`${API_URL}/vehicles`) && res.request().method() === "GET");
    await page.goto("/vehicles");
    const listed = (await (await vehicles).json()).data;
    expect(listed.filter((row) => row.branchId !== other.id), "vehicles of another branch").toEqual([]);
    await expect(page.locator("main").getByText(vehicle.plateNumber)).toHaveCount(0);
    await expect(page.locator("main").getByLabel("الفرع", { exact: true })).toHaveCount(0);

    allowNotFoundLoads(page);
    await page.goto(`/vehicles/${vehicle.id}`);
    await expect(page.locator("main").getByText(NOT_FOUND)).toBeVisible();

    if (day) {
      const days = page.waitForResponse((res) => res.url().startsWith(`${API_URL}/vehicle-days?`) && res.request().method() === "GET");
      await page.goto("/vehicle-days");
      const items = (await (await days).json()).data.items;
      expect(items.filter((row) => row.branchId !== other.id), "days of another branch").toEqual([]);
      allowNotFoundLoads(page);
      await page.goto(`/vehicle-days/${day}`);
      await expect(page.locator("main").getByText(NOT_FOUND)).toBeVisible();
    }
  });
});
