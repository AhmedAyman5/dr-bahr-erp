// Prompt 57: the help of the pages. The "?" next to a page title (only on pages with an entry in src/help/registry.js)
// opens "شرح: <page>" with its 7 sections; the text of the group is downloaded on the FIRST click only. دليل
// الاستخدام (/help) lists the entries of the pages the user may open, with a search, each opened inline.
// The Sidebar's bottom link is there for every user. Mocked: no backend (fake sessions, every other API call 404).
import { test, expect, FAKE_USER } from "./helpers";
import { SALES_USER, STOREKEEPER_USER, mockGet, openMocked } from "./permission-fixtures";
import { BRANCH, CUSTOMER, WAREHOUSE, mockDetailsLists, salesInvoice } from "./fake-records";
import { HELP_LINK_LABEL } from "./session-helpers";
import SALES_HELP from "../src/help/content/sales.js";

const EMPTY_PAGE = { items: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 } };
const HELP_BUTTON = { name: "شرح الصفحة دي" };
const SECTION_TITLES = [
  "الصفحة دي بتعمل إيه؟",
  "إمتى تستخدمها؟",
  "خطوة بخطوة",
  "مثال من الواقع",
  "كلمات هتقابلها",
  "خد بالك",
  "صفحات ليها علاقة",
];
const NOTHING_YET = "لسه مفيش شروحات للصفحات اللي تقدر تفتحها";

// The requests of the sales help text (in dev every module is its own file).
function recordHelpTextRequests(page) {
  const requests = [];
  page.on("request", (request) => {
    if (request.url().includes("/src/help/content/sales.js")) requests.push(request.url());
  });
  return requests;
}

async function mockSalesLists(page) {
  await mockGet(page, "/customer", [CUSTOMER]);
  await mockGet(page, "/branch", [BRANCH]);
  await mockGet(page, "/inventory", [WAREHOUSE]);
  await mockGet(page, "/sales-invoices", EMPTY_PAGE);
  await mockGet(page, "/sales-quotations", EMPTY_PAGE);
}

test("فواتير البيع: the «?» downloads the text on the first click, shows the 7 sections, Escape gives the focus back", async ({
  page,
}) => {
  const helpRequests = recordHelpTextRequests(page);
  await openMocked(page, "/sales-invoices", () => mockSalesLists(page));
  await expect(page.getByText("لا توجد فواتير بيع بعد")).toBeVisible();
  const helpButton = page.getByRole("main").getByRole("button", HELP_BUTTON);
  await expect(helpButton).toBeVisible();
  await expect(helpButton).toHaveAttribute("title", "شرح الصفحة دي");
  expect(helpRequests, "the help text is not downloaded before the first click").toEqual([]);

  await helpButton.click();
  const dialog = page.getByRole("dialog", { name: "شرح: فواتير البيع" });
  await expect(dialog).toBeVisible();
  expect(helpRequests.length).toBeGreaterThan(0);
  await expect(dialog.getByText(SALES_HELP["sales-invoices"].oneLine)).toBeVisible();
  for (const title of SECTION_TITLES) await expect(dialog.getByRole("heading", { name: title })).toBeVisible();
  // A label of the app in bold, a glossary word, a related page link.
  await expect(dialog.locator("strong", { hasText: "«فاتورة بيع جديدة»" }).first()).toBeVisible();
  await expect(dialog.getByRole("term").filter({ hasText: "مسودة" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "مرتجعات البيع" })).toHaveAttribute("href", "/sales-returns");

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(helpButton).toBeFocused();

  // "كل الشروحات" → /help (the modal closes).
  await helpButton.click();
  await page.getByRole("dialog").getByRole("link", { name: "كل الشروحات" }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "دليل الاستخدام" })).toBeVisible();
});

test("the «?» is on a sales invoice's details and on عروض أسعار البيع, not on a page without an entry (الفروع)", async ({
  page,
}) => {
  await openMocked(page, "/sales-invoices/si1", async () => {
    await mockDetailsLists(page);
    await mockGet(page, "/sales-invoices/si1", salesInvoice("DRAFT"));
  });
  await expect(page.getByRole("heading", { name: /فاتورة بيع SI-2026-000001/ })).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  await expect(page.getByRole("dialog", { name: "شرح: فواتير البيع" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "قفل" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await mockSalesLists(page);
  await page.goto("/sales-quotations");
  await expect(page.getByText("لا توجد عروض أسعار بعد")).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  await expect(page.getByRole("dialog", { name: "شرح: عروض أسعار البيع" })).toBeVisible();
  await expect(page.getByRole("dialog").getByText(SALES_HELP["sales-quotations"].oneLine)).toBeVisible();
  await page.keyboard.press("Escape");

  await mockGet(page, "/accounts/cash", []);
  await page.goto("/branches");
  await expect(page.getByRole("heading", { level: 1, name: "الفروع" })).toBeVisible();
  await expect(page.getByRole("cell", { name: BRANCH.name, exact: true })).toBeVisible();
  await expect(page.getByRole("button", HELP_BUTTON)).toHaveCount(0);
});

test("دليل الاستخدام: the 3 entries under المبيعات, the search, «اقرأ الشرح» opens one inline", async ({ page }) => {
  await openMocked(page, "/help", async () => {});
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "دليل الاستخدام" })).toBeVisible();
  await expect(main.getByText("شرح كل صفحة في البرنامج ببساطة، مع أمثلة")).toBeVisible();
  const sales = main.getByRole("region", { name: "المبيعات" });
  await expect(sales.getByRole("heading", { level: 3 })).toHaveText(["فواتير البيع", "عروض أسعار البيع", "مرتجعات البيع"]);
  // No "?" on /help itself.
  await expect(main.getByRole("button", HELP_BUTTON)).toHaveCount(0);

  const search = main.getByRole("searchbox", { name: "ابحث في الشروحات" });
  await search.fill("مرتجع");
  await expect(main.getByRole("heading", { level: 3 })).toHaveText(["مرتجعات البيع"]);
  const card = main.getByRole("article");
  await expect(card.getByRole("link", { name: "افتح الصفحة" })).toHaveAttribute("href", "/sales-returns");
  const readButton = card.getByRole("button", { name: "اقرأ الشرح" });
  await expect(readButton).toHaveAttribute("aria-expanded", "false");
  await expect(card.getByRole("heading", { name: "خطوة بخطوة" })).toHaveCount(0);
  await readButton.click();
  await expect(readButton).toHaveAttribute("aria-expanded", "true");
  for (const title of SECTION_TITLES) await expect(card.getByRole("heading", { level: 4, name: title })).toBeVisible();
  await expect(card.getByText(SALES_HELP["sales-returns"].example[0])).toBeVisible();

  await search.fill("كلمة مش موجودة خالص");
  await expect(main.getByText("مفيش شرح بالكلمة دي")).toBeVisible();
  await expect(main.getByRole("article")).toHaveCount(0);
});

test("دليل الاستخدام follows the permissions: a بياع sees only his pages, an أمين مخزن sees none yet", async ({ page }) => {
  await openMocked(page, "/help", async () => {}, SALES_USER);
  await expect(page.getByRole("main").getByRole("heading", { level: 3 })).toHaveText(["فواتير البيع", "عروض أسعار البيع"]);

  const helpRequests = recordHelpTextRequests(page);
  await openMocked(page, "/help", async () => {}, STOREKEEPER_USER);
  await expect(page.getByRole("banner")).toContainText(STOREKEEPER_USER.username);
  await expect(page.getByRole("main").getByText(NOTHING_YET)).toBeVisible();
  await expect(page.getByRole("main").getByRole("searchbox")).toHaveCount(0);
  expect(helpRequests, "nothing to show: no help text downloaded").toEqual([]);
});

test("the Sidebar's bottom link دليل الاستخدام is there for every user", async ({ page }) => {
  for (const user of [FAKE_USER, SALES_USER, STOREKEEPER_USER]) {
    await openMocked(page, "/", async () => {}, user);
    await expect(page.getByRole("banner")).toContainText(user.username);
    const link = page.getByRole("navigation").getByRole("link", { name: HELP_LINK_LABEL });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/help");
  }
});
