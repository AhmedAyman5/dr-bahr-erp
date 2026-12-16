// The Sidebar (prompt 56): the order by daily use, collapsible groups saved per user, the group of the current page
// opened by itself, "ابحث عن صفحة", and the tablet width (icons only, no collapsing). Mocked: no backend
// (openMocked: fake sessions, every other API call 404).
import { test, expect, FAKE_USER } from "./helpers";
import { HELP_LINK_LABEL, NAV_LINKS, SIDEBAR_GROUP_TITLES } from "./session-helpers";
import { ACCOUNTANT_USER, SALES_USER, openMocked } from "./permission-fixtures";
import { canOpenPage } from "../src/routes/pagePermissions.js";

const nav = (page) => page.getByRole("navigation");
const groupButton = (page, id) => nav(page).getByRole("button", { name: SIDEBAR_GROUP_TITLES[id] });
const allGroupButtons = (page) => nav(page).locator("button[aria-expanded]");
const searchBox = (page) => nav(page).getByRole("searchbox", { name: "ابحث عن صفحة" });

// The groups a user sees, in order: { id, title, count } from NAV_LINKS + canOpenPage (no "home" and no "help": they
// have no button).
function expectedGroups(user) {
  const groups = [];
  const inGroups = (item) => item.group !== "home" && item.group !== "help";
  for (const link of NAV_LINKS.filter((item) => canOpenPage(user, item.path) && inGroups(item))) {
    const last = groups.at(-1);
    if (last?.id === link.group) last.count += 1;
    else groups.push({ id: link.group, title: SIDEBAR_GROUP_TITLES[link.group], count: 1 });
  }
  return groups;
}

const savedGroups = (page, userId) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)), `sidebar-open-groups:${userId}`);

test("system administrator: the groups by daily use, only المبيعات open at first; every group open = NAV_LINKS in order", async ({
  page,
}) => {
  await openMocked(page, "/", async () => {});
  const groups = expectedGroups(FAKE_USER);
  expect(groups.map((group) => group.id)).toEqual(["sales", "purchases", "cash", "parties", "stock", "fleet", "reports", "accounting", "setup", "admin"]);
  // Each button: the title + the count of its links.
  await expect(allGroupButtons(page)).toHaveText(groups.map((group) => new RegExp(`^${group.title}\\s*${group.count}$`)));

  // Nothing saved yet: الرئيسية + المبيعات (the default); the others closed (their links not rendered). The bottom
  // link is always there.
  await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "true");
  await expect(nav(page).getByRole("link")).toHaveText([
    "الرئيسية",
    "فواتير البيع",
    "عروض أسعار البيع",
    "مرتجعات البيع",
    "أوامر الصيانة",
    HELP_LINK_LABEL,
  ]);
  for (const { id } of groups.slice(1)) await expect(groupButton(page, id)).toHaveAttribute("aria-expanded", "false");

  // Open every closed group: all the links, in the Sidebar's order.
  for (const { id } of groups.slice(1)) await groupButton(page, id).click();
  await expect(nav(page).getByRole("link")).toHaveText(NAV_LINKS.map((link) => link.label));
});

test("a closed group hides its links; open / close are saved per user (reload), another user does not get them", async ({
  page,
}) => {
  await openMocked(page, "/", async () => {});
  const stock = groupButton(page, "stock");
  await expect(stock).toHaveAttribute("aria-expanded", "false");
  await expect(stock).toContainText("7");
  await expect(nav(page).getByRole("link", { name: "أرصدة المخزون" })).toHaveCount(0);

  await stock.click();
  await expect(stock).toHaveAttribute("aria-expanded", "true");
  await expect(nav(page).getByRole("link", { name: "أرصدة المخزون" })).toBeVisible();
  await groupButton(page, "sales").click();
  await expect(nav(page).getByRole("link", { name: "فواتير البيع" })).toHaveCount(0);
  expect(await savedGroups(page, FAKE_USER.id)).toEqual(["stock"]);

  await page.reload();
  await expect(groupButton(page, "stock")).toHaveAttribute("aria-expanded", "true");
  await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "false");
  await expect(nav(page).getByRole("link", { name: "حركات المخزون" })).toBeVisible();

  // Another user on the same device: the default (المبيعات), not the first user's groups.
  await openMocked(page, "/", async () => {}, ACCOUNTANT_USER);
  await expect(page.getByRole("banner")).toContainText("e2e-accountant");
  await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "true");
  await expect(groupButton(page, "stock")).toHaveAttribute("aria-expanded", "false");
});

// The pages opened here call their API: 404 in these mocks.
test.describe("the group of the current page + the search", () => {
  test.use({ allowedConsoleErrors: [/status of 404/] });

  test("opening /sales-returns/x1 directly opens المبيعات (even when saved closed); the user may close it", async ({
    page,
  }) => {
    await openMocked(page, "/", async () => {});
    await page.evaluate((key) => localStorage.setItem(key, "[]"), `sidebar-open-groups:${FAKE_USER.id}`);
    await page.goto("/sales-returns/x1");
    await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "true");
    const link = nav(page).getByRole("link", { name: "مرتجعات البيع" });
    await expect(link).toHaveAttribute("aria-current", "page");
    // The active link = the theme's gradient pill (prompt 102).
    await expect(link).toHaveClass(/from-active/);

    await groupButton(page, "sales").click();
    await expect(link).toHaveCount(0);
    expect(await savedGroups(page, FAKE_USER.id)).toEqual([]);
  });

  test("a click saves every group shown open (with the current page's); closing it stays until another page of it", async ({
    page,
  }) => {
    await openMocked(page, "/", async () => {});
    await page.evaluate((key) => localStorage.setItem(key, "[]"), `sidebar-open-groups:${FAKE_USER.id}`);
    await page.goto("/sales-invoices");
    await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "true");

    await groupButton(page, "stock").click();
    await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "true");
    await expect(groupButton(page, "stock")).toHaveAttribute("aria-expanded", "true");
    expect(await savedGroups(page, FAKE_USER.id)).toEqual(["sales", "stock"]);

    await page.reload();
    await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "true");
    await expect(groupButton(page, "stock")).toHaveAttribute("aria-expanded", "true");

    // Closed by its button while on its page: closed (and saved without it).
    await groupButton(page, "sales").click();
    await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "false");
    expect(await savedGroups(page, FAKE_USER.id)).toEqual(["stock"]);

    // Another page (no reload) keeps it closed; then a page of المبيعات (from the search, no reload) opens it again.
    await nav(page).getByRole("link", { name: "حركات المخزون" }).click();
    await expect(page).toHaveURL(/\/stock-movements$/);
    await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "false");
    await searchBox(page).fill("مرتجعات البيع");
    await searchBox(page).press("Enter");
    await expect(page).toHaveURL(/\/sales-returns$/);
    await expect(groupButton(page, "sales")).toHaveAttribute("aria-expanded", "true");
  });

  test("ابحث عن صفحة: ة / ه, Enter opens the first match, Escape clears, no match, the saved state comes back", async ({
    page,
  }) => {
    await openMocked(page, "/", async () => {});
    const box = searchBox(page);
    await expect(box).toBeVisible();

    // Typed text: only the matching links, their groups shown open (no toggle buttons), the others hidden (the
    // bottom link stays: it is not searched).
    await box.fill("فاتوره");
    await expect(nav(page).getByRole("link")).toHaveText(["فواتير البيع", "فواتير الشراء", HELP_LINK_LABEL]);
    await expect(allGroupButtons(page)).toHaveCount(0);
    await expect(nav(page).getByText("المشتريات", { exact: true })).toBeVisible();
    await expect(nav(page).getByText("الحسابات", { exact: true })).toHaveCount(0);

    await box.press("Enter");
    await expect(page).toHaveURL(/\/sales-invoices$/);
    await expect(box).toHaveValue("");
    await expect(groupButton(page, "purchases")).toHaveAttribute("aria-expanded", "false");

    // A closed group's link is found; Escape clears and the group is closed again (nothing saved by the search).
    await box.fill("جرد");
    await expect(nav(page).getByRole("link")).toHaveText(["الجرد", HELP_LINK_LABEL]);
    await box.press("Escape");
    await expect(box).toHaveValue("");
    await expect(groupButton(page, "stock")).toHaveAttribute("aria-expanded", "false");
    await expect(nav(page).getByRole("link", { name: "الجرد" })).toHaveCount(0);
    expect(await savedGroups(page, FAKE_USER.id)).toBeNull();

    await box.fill("حاجة مش موجودة");
    await expect(nav(page).getByText("مفيش صفحة بالاسم ده")).toBeVisible();
    await expect(nav(page).getByRole("link")).toHaveText([HELP_LINK_LABEL]);
    await box.press("Enter");
    await expect(page).toHaveURL(/\/sales-invoices$/);
    await box.fill("");
    await expect(nav(page).getByText("مفيش صفحة بالاسم ده")).toHaveCount(0);
    await expect(nav(page).getByRole("link", { name: "فواتير البيع" })).toBeVisible();

    // Entering a closed group's page without a reload (here: from the search) opens that group.
    await box.fill("مرتجع شراء");
    await box.press("Enter");
    await expect(page).toHaveURL(/\/purchase-returns$/);
    await expect(groupButton(page, "purchases")).toHaveAttribute("aria-expanded", "true");
    await expect(nav(page).getByRole("link", { name: "مرتجعات الشراء" })).toHaveAttribute("aria-current", "page");
  });
});

test("a بياع sees only his groups (and their counts)", async ({ page }) => {
  await openMocked(page, "/", async () => {}, SALES_USER);
  const groups = expectedGroups(SALES_USER);
  expect(groups).toEqual([
    { id: "sales", title: "المبيعات", count: 3 },
    { id: "parties", title: "العملاء والموردين", count: 1 },
    { id: "stock", title: "المخزون", count: 4 },
    { id: "fleet", title: "الأسطول", count: 1 },
  ]);
  await expect(allGroupButtons(page)).toHaveText(groups.map((group) => new RegExp(`^${group.title}\\s*${group.count}$`)));
  await expect(nav(page).getByRole("link")).toHaveText(["الرئيسية", "فواتير البيع", "عروض أسعار البيع", "أوامر الصيانة", HELP_LINK_LABEL]);
});

test("دليل الاستخدام: the fixed last link, outside the groups and the search; it opens /help", async ({ page }) => {
  await openMocked(page, "/", async () => {});
  const link = nav(page).getByRole("link", { name: HELP_LINK_LABEL });
  await expect(link).toHaveAttribute("href", "/help");
  await expect(nav(page).getByRole("link").last()).toHaveText(HELP_LINK_LABEL);
  // Not inside a group's list: closing المبيعات (the only open group) keeps it.
  await expect(nav(page).locator('[id^="sidebar-group-"]').getByRole("link", { name: HELP_LINK_LABEL })).toHaveCount(0);
  await groupButton(page, "sales").click();
  await expect(nav(page).getByRole("link")).toHaveText(["الرئيسية", HELP_LINK_LABEL]);

  await link.click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole("heading", { level: 1, name: "دليل الاستخدام" })).toBeVisible();
  await expect(link).toHaveAttribute("aria-current", "page");
});

test.describe("tablet width (below lg: icons only)", () => {
  // lg = 64rem = 1024px: at 1024 the labels (and the groups) are already shown, so the tablet check is just below.
  test.use({ viewport: { width: 1000, height: 720 } });

  test("every allowed icon is shown, no group button, no search box", async ({ page }) => {
    await openMocked(page, "/", async () => {});
    const links = nav(page).getByRole("link");
    await expect(links).toHaveCount(NAV_LINKS.length);
    for (const link of await links.all()) await expect(link).toBeVisible();
    await expect(allGroupButtons(page)).toHaveCount(0);
    await expect(searchBox(page)).toHaveCount(0);
    // The labels are hidden: each link keeps its title.
    await expect(nav(page).getByRole("link", { name: "الفروع" })).toHaveAttribute("title", "الفروع");
  });
});
