// Prompt 57: the help of the pages. The "?" next to a page title (only on pages with an entry in src/help/registry.js)
// opens "شرح: <page>" with its 7 sections; the text of the group is downloaded on the FIRST click only. دليل
// الاستخدام (/help) lists the entries of the pages the user may open, with a search, each opened inline.
// The Sidebar's bottom link is there for every user. Mocked: no backend (fake sessions, every other API call 404).
import { test, expect, FAKE_USER } from "./helpers";
import { SALES_USER, STOREKEEPER_USER, mockGet, openMocked } from "./permission-fixtures";
import { BRANCH, CUSTOMER, WAREHOUSE, mockDetailsLists, salesInvoice } from "./fake-records";
import { HELP_LINK_LABEL } from "./session-helpers";
import SALES_HELP from "../src/help/content/sales.js";
import PURCHASES_HELP from "../src/help/content/purchases.js";
import HOME_HELP from "../src/help/content/home.js";
import STOCK_HELP from "../src/help/content/stock.js";
import SETUP_HELP from "../src/help/content/setup.js";
import REPORTS_HELP from "../src/help/content/reports.js";
import ACCOUNTING_HELP from "../src/help/content/accounting.js";
import ADMIN_HELP from "../src/help/content/admin.js";
import FLEET_HELP from "../src/help/content/fleet.js";
import { todayDay } from "../src/utils/dates.js";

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

// The requests of the sales help text (in dev every module is its own file).
function recordHelpTextRequests(page, group = "sales") {
  const requests = [];
  page.on("request", (request) => {
    if (request.url().includes(`/src/help/content/${group}.js`)) requests.push(request.url());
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

test("the «?» is on a sales invoice's details, on عروض أسعار البيع and on الأدوار والصلاحيات (every page has an entry)", async ({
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

  await mockGet(page, "/roles", []);
  await mockGet(page, "/permissions", []);
  await page.goto("/roles");
  await expect(page.getByRole("heading", { level: 1, name: "الأدوار والصلاحيات" })).toBeVisible();
  await expect(page.getByText("لا توجد أدوار بعد")).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const rolesDialog = page.getByRole("dialog", { name: "شرح: الأدوار والصلاحيات" });
  await expect(rolesDialog).toBeVisible();
  await expect(rolesDialog.getByText(ADMIN_HELP.roles.oneLine)).toBeVisible();
});

test("إعدادات الشركة: the «?» opens its own help (الإدارة texts)", async ({ page }) => {
  // GET /settings: mockOtherApi's default row; GET /audit-logs (the "بواسطة" of the system administrator): no line.
  await openMocked(page, "/settings", async () => {
    await mockGet(page, "/audit-logs", EMPTY_PAGE);
  });
  await expect(page.getByRole("heading", { level: 1, name: "إعدادات الشركة" })).toBeVisible();
  await expect(page.getByLabel("اسم الشركة")).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const dialog = page.getByRole("dialog", { name: "شرح: إعدادات الشركة" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(ADMIN_HELP.settings.oneLine)).toBeVisible();
  for (const title of SECTION_TITLES) await expect(dialog.getByRole("heading", { name: title })).toBeVisible();
  await expect(dialog.locator("strong", { hasText: "«الضريبة الافتراضية للصنف الجديد %»" }).first()).toBeVisible();
  await expect(dialog.getByRole("term").filter({ hasText: "تذييل الفاتورة" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "فواتير البيع" })).toHaveAttribute("href", "/sales-invoices");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("button", HELP_BUTTON)).toBeFocused();
});

test("الجرد and الفروع: the «?» opens their own help (المخزون / البيانات الأساسية texts)", async ({ page }) => {
  await openMocked(page, "/stock-counts", async () => {
    await mockGet(page, "/branch", [BRANCH]);
    await mockGet(page, "/inventory", [WAREHOUSE]);
    await mockGet(page, "/stock-counts", EMPTY_PAGE);
  });
  await expect(page.getByText("لا يوجد جرد بعد")).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const countDialog = page.getByRole("dialog", { name: "شرح: الجرد" });
  await expect(countDialog).toBeVisible();
  await expect(countDialog.getByText(STOCK_HELP["stock-counts"].oneLine)).toBeVisible();
  await expect(countDialog.getByRole("term").filter({ hasText: "الكمية في البرنامج" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await mockGet(page, "/accounts/cash", []);
  await page.goto("/branches");
  await expect(page.getByRole("cell", { name: BRANCH.name, exact: true })).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const branchDialog = page.getByRole("dialog", { name: "شرح: الفروع" });
  await expect(branchDialog).toBeVisible();
  await expect(branchDialog.getByText(SETUP_HELP.branches.oneLine)).toBeVisible();
  await expect(branchDialog.getByRole("link", { name: "المخازن" })).toHaveAttribute("href", "/inventories");
});

// GET /reports/daily of a day with nothing in it (../backend/doc/week6/reports.txt section 1: every part empty).
const NOTHING = { count: 0, amount: "0.00", taxValue: "0.00", totalWithTax: "0.00" };
const EMPTY_DAILY_REPORT = {
  date: todayDay(),
  branch: null,
  sales: {
    cash: NOTHING,
    credit: { ...NOTHING, paidAmount: "0.00" },
    returns: NOTHING,
    net: { amount: "0.00", taxValue: "0.00", totalWithTax: "0.00" },
  },
  cash: [],
  profit: { netSales: "0.00", totalCost: "0.00", grossProfit: "0.00", grossMargin: "0.00" },
  newCredit: [],
  documents: [],
};

test("التقرير اليومي: the «?» opens its own help (التقارير texts)", async ({ page }) => {
  await openMocked(page, "/reports/daily", async () => {
    await mockGet(page, "/reports/daily", EMPTY_DAILY_REPORT);
  });
  await expect(page.getByText("مفيش مستندات مُرحّلة في اليوم ده")).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const dialog = page.getByRole("dialog", { name: "شرح: التقرير اليومي" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(REPORTS_HELP["daily-report"].oneLine)).toBeVisible();
  await expect(dialog.getByRole("term").filter({ hasText: "نسبة الربح" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "تقرير المبيعات" })).toHaveAttribute("href", "/reports/sales");
});

test("العربيات: the «?» opens its own help (الأسطول texts)", async ({ page }) => {
  await openMocked(page, "/vehicles", async () => {
    await mockGet(page, "/vehicles", []);
    await mockGet(page, "/branch", [BRANCH]);
  });
  await expect(page.getByText("لا توجد عربيات بعد")).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const dialog = page.getByRole("dialog", { name: "شرح: العربيات" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(FLEET_HELP.vehicles.oneLine)).toBeVisible();
  await expect(dialog.getByRole("term").filter({ hasText: "عهدة عربية" })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "مصروفات العربيات" })).toHaveAttribute("href", "/vehicle-expenses");
});

// A small balanced answer of GET /accounts/trial-balance (statements.txt §4): the capital only.
const BALANCED_TRIAL_BALANCE = {
  dateTo: null,
  accounts: [
    { accountId: "acc-1101", code: "1101", name: "الخزنة الرئيسية", type: "ASSET", debit: "10000.00", credit: "0.00", balanceDebit: "10000.00", balanceCredit: "0.00" },
    { accountId: "acc-3101", code: "3101", name: "رأس المال", type: "EQUITY", debit: "0.00", credit: "10000.00", balanceDebit: "0.00", balanceCredit: "10000.00" },
  ],
  totals: { debit: "10000.00", credit: "10000.00", balanceDebit: "10000.00", balanceCredit: "10000.00" },
  balanced: true,
};

test("ميزان المراجعة: the «?» opens its own help (الحسابات texts)", async ({ page }) => {
  await openMocked(page, "/trial-balance", async () => {
    await mockGet(page, "/accounts/trial-balance", BALANCED_TRIAL_BALANCE);
  });
  await expect(page.getByRole("alert").filter({ hasText: "الميزان متوازن ✓" })).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const dialog = page.getByRole("dialog", { name: "شرح: ميزان المراجعة" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(ACCOUNTING_HELP["trial-balance"].oneLine)).toBeVisible();
  await expect(dialog.getByRole("term").filter({ hasText: /^متوازن$/ })).toBeVisible();
  await expect(dialog.getByRole("link", { name: "فحص السلامة" })).toHaveAttribute("href", "/integrity-check");
});

test("دليل الاستخدام: the 3 entries under المبيعات, the search, «اقرأ الشرح» opens one inline", async ({ page }) => {
  await openMocked(page, "/help", async () => {});
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "دليل الاستخدام" })).toBeVisible();
  await expect(main.getByText("شرح كل صفحة في البرنامج ببساطة، مع أمثلة")).toBeVisible();
  const sales = main.getByRole("region", { name: "المبيعات" });
  await expect(sales.getByRole("heading", { level: 3 })).toHaveText(["فواتير البيع", "عروض أسعار البيع", "مرتجعات البيع", "أوامر الصيانة"]);
  // No "?" on /help itself.
  await expect(main.getByRole("button", HELP_BUTTON)).toHaveCount(0);

  const search = main.getByRole("searchbox", { name: "ابحث في الشروحات" });
  // Two words, both needed: "مرتجع" alone also finds the purchase returns and the parties. أذون الهالك (المخزون: the
  // damaged goods come from the sales returns) and the sales report (التقارير) speak of the sales returns too.
  await search.fill("مرتجعات البيع");
  await expect(main.getByRole("heading", { level: 3 })).toHaveText(["مرتجعات البيع", "أذون الهالك", "تقرير المبيعات"]);
  const card = main.getByRole("region", { name: "المبيعات" }).getByRole("article");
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

test("دليل الاستخدام follows the permissions: a بياع sees only his pages, an أمين مخزن only الرئيسية + المخزون + العربيات + اليوميات + تقارير المخزن", async ({
  page,
}) => {
  await openMocked(page, "/help", async () => {}, SALES_USER);
  await expect(page.getByRole("main").getByRole("heading", { level: 3 })).toHaveText([
    "الرئيسية",
    "فواتير البيع",
    "عروض أسعار البيع",
    "أوامر الصيانة", // maintenance.view (Week 8 default role)
    "العملاء",
    "أرصدة المخزون",
    "كارت الصنف",
    "الأصناف",
    "حركات المخزون",
    // vehicles.view (Week 7 default role)
    "العربيات",
    "صفحة العربية",
  ]);

  // A group's text is never downloaded for a user without a page in it (since Week 8 the أمين مخزن has
  // «أوامر الصيانة» in المبيعات, so the check uses الحسابات).
  const helpRequests = recordHelpTextRequests(page, "accounting");
  await openMocked(page, "/help", async () => {}, STOREKEEPER_USER);
  await expect(page.getByRole("banner")).toContainText(STOREKEEPER_USER.username);
  await expect(page.getByRole("main").getByRole("heading", { level: 3 })).toHaveText([
    "الرئيسية",
    // maintenance.view (Week 8 default role)
    "أوامر الصيانة",
    "أرصدة المخزون",
    "كارت الصنف",
    "الأصناف",
    "التحويلات المخزنية",
    "الجرد",
    // scrap-notes.view + create (Week 8 default role)
    "أذون الهالك",
    "حركات المخزون",
    // vehicles.view + vehicle-days.view (Week 7 default role)
    "العربيات",
    "صفحة العربية",
    "يوميات العربيات",
    "صفحة اليومية",
    // reports.stock (Week 6 default role)
    "تقارير المخزن",
  ]);
  expect(helpRequests, "no accounting page: the accounting help text is not downloaded").toEqual([]);
});

test("فواتير الشراء and الرئيسية: the «?» opens their own help", async ({ page }) => {
  await openMocked(page, "/purchase-invoices", async () => {
    await mockGet(page, "/supplier", []);
    await mockGet(page, "/branch", [BRANCH]);
    await mockGet(page, "/inventory", [WAREHOUSE]);
    await mockGet(page, "/purchase-invoices", EMPTY_PAGE);
  });
  await expect(page.getByText("لا توجد فواتير شراء بعد")).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const purchaseDialog = page.getByRole("dialog", { name: "شرح: فواتير الشراء" });
  await expect(purchaseDialog).toBeVisible();
  await expect(purchaseDialog.getByText(PURCHASES_HELP["purchase-invoices"].oneLine)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // "/" (the Dashboard for the system administrator): "/" matches only itself, not every page.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "الرئيسية" })).toBeVisible();
  await page.getByRole("main").getByRole("button", HELP_BUTTON).click();
  const homeDialog = page.getByRole("dialog", { name: "شرح: الرئيسية" });
  await expect(homeDialog).toBeVisible();
  await expect(homeDialog.getByText(HOME_HELP.home.oneLine)).toBeVisible();
});

test("دليل الاستخدام as the system administrator: the groups in the Sidebar's order, a statement card without a page link", async ({
  page,
}) => {
  await openMocked(page, "/help", async () => {});
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 2 })).toHaveText([
    "الرئيسية",
    "المبيعات",
    "المشتريات",
    "الخزنة",
    "العملاء والموردين",
    "المخزون",
    "الأسطول",
    "التقارير",
    "الحسابات",
    "البيانات الأساسية",
    "الإدارة",
  ]);
  await expect(main.getByRole("region", { name: "الإدارة" }).getByRole("heading", { level: 3 })).toHaveText([
    "المستخدمين",
    "الأدوار والصلاحيات",
    "إعدادات الشركة",
    "الاستيراد من Excel",
    "النسخ الاحتياطي",
    "سجل العمليات",
  ]);
  await expect(main.getByRole("region", { name: "الحسابات" }).getByRole("heading", { level: 3 })).toHaveText([
    "القيود اليومية",
    "دليل الحسابات",
    "كشف حساب",
    "ميزان المراجعة",
    "قائمة الدخل",
    "الميزانية",
    "تقرير الضريبة",
    "فحص السلامة",
  ]);
  await expect(main.getByRole("region", { name: "التقارير" }).getByRole("heading", { level: 3 })).toHaveText([
    "التقرير اليومي",
    "تقرير المبيعات",
    "تقرير المشتريات",
    "تقارير المخزن",
    "تقارير الهالك والصيانة",
    "تقرير مصاريف الشراء",
    "أعمار الديون",
  ]);
  await expect(main.getByRole("region", { name: "البيانات الأساسية" }).getByRole("heading", { level: 3 })).toHaveText([
    "الفروع",
    "المخازن",
    "التصنيفات",
    "الوحدات",
    "العملات",
    "الموظفين",
  ]);
  await expect(main.getByRole("region", { name: "المشتريات" }).getByRole("heading", { level: 3 })).toHaveText([
    "فواتير الشراء",
    "عروض أسعار الشراء",
    "مرتجعات الشراء",
    "مصاريف الشراء",
  ]);
  await expect(main.getByRole("region", { name: "الخزنة" }).getByRole("heading", { level: 3 })).toHaveText([
    "سندات القبض والصرف",
    "تحويل النقدية",
  ]);
  const parties = main.getByRole("region", { name: "العملاء والموردين" });
  await expect(parties.getByRole("heading", { level: 3 })).toHaveText(["العملاء", "الموردين", "كشف حساب العميل والمورد"]);
  // A statement needs a record id: no "افتح الصفحة" on its card.
  const statementCard = parties.getByRole("article").filter({ hasText: "كشف حساب العميل والمورد" });
  await expect(statementCard.getByRole("link", { name: "افتح الصفحة" })).toHaveCount(0);
  await expect(parties.getByRole("article").first().getByRole("link", { name: "افتح الصفحة" })).toHaveAttribute(
    "href",
    "/customers",
  );
});

test("دليل الاستخدام: a role with only سندات الصرف sees the vouchers entry, linked to /payment-vouchers", async ({ page }) => {
  const paymentsOnly = {
    id: "e2e-payments",
    username: "e2e-payments",
    branchId: "b1",
    role: { id: "role-payments", name: "صرف فقط", isSuperAdmin: false },
    permissions: ["payment-vouchers.view"],
  };
  await openMocked(page, "/help", async () => {}, paymentsOnly);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 3 })).toHaveText(["الرئيسية", "سندات القبض والصرف"]);
  const card = main.getByRole("region", { name: "الخزنة" }).getByRole("article");
  await expect(card.getByRole("link", { name: "افتح الصفحة" })).toHaveAttribute("href", "/payment-vouchers");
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
