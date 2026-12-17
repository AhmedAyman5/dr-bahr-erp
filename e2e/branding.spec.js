// Prompt 90: the brand (AXON, or the company's name + logo from GET /settings) in the Sidebar, the browser tab and the
// login page (the last brand this browser saw: localStorage "brand"), a settings save updating it at once, and the
// print: no browser header / footer (@page margin 0 + the body's 12mm padding cloned on every page), the PDF file name
// while printing, the last «تم إنشاء هذا المستند ببرنامج AXON …» line. All mocked (no backend).
import { test, expect, API_URL, setFakeSession } from "./helpers";
import { CORS, mockGet, mockOtherApi, openMocked } from "./permission-fixtures";
import { BRANCH, WAREHOUSE, mockDetailsLists, salesInvoice } from "./fake-records";

const TAGLINE = "برنامج إدارة الموارد";
const LOGO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const COMPANY = "شركة النور للتجارة";
const SETTINGS = {
  id: "company",
  companyName: COMPANY,
  companyNameEn: null,
  logo: LOGO,
  phone: null,
  email: null,
  address: null,
  taxNumber: null,
  commercialRecord: null,
  defaultTaxPercent: "14",
  invoiceFooter: null,
  etaActivityCode: null,
  // Week 11 (0.2): the payroll settings, as GET /settings sends them.
  payrollDayDivisor: 30,
  workHoursPerDay: "8",
  overtimeMultiplier: "1.5",
  updatedAt: "2026-12-01T10:00:00.000Z",
  updatedBy: null,
};
const CREDIT = "تم إنشاء هذا المستند ببرنامج AXON لإدارة الموارد · للتواصل: +20 155 203 1617";

function sidebarBrand(page) {
  const aside = page.locator("aside");
  return { logo: aside.locator("img").first(), name: aside.locator("[data-brand-name]") };
}

async function savedBrand(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("brand")));
}

test.describe("the brand", () => {
  test("settings with a name + logo → the Sidebar, the tab title and the saved brand follow them", async ({ page }) => {
    await openMocked(page, "/", async () => {
      await mockGet(page, "/settings", SETTINGS);
    });
    const brand = sidebarBrand(page);
    await expect(brand.name).toHaveText(COMPANY);
    await expect(brand.name).toHaveAttribute("title", COMPANY);
    await expect(brand.logo).toHaveAttribute("src", LOGO);
    await expect(brand.logo).toHaveAttribute("alt", COMPANY);
    await expect(page).toHaveTitle(`${COMPANY} - ${TAGLINE}`);
    expect(await savedBrand(page)).toEqual({ name: COMPANY, logo: LOGO });
  });

  test("settings without a name / logo → AXON and its mark", async ({ page }) => {
    // mockOtherApi's settings row: companyName "", logo null.
    await openMocked(page, "/", async () => {});
    const brand = sidebarBrand(page);
    await expect(brand.name).toHaveText("AXON");
    await expect(brand.logo).toHaveAttribute("src", /axon-mark/);
    await expect(page).toHaveTitle(`AXON - ${TAGLINE}`);
    expect(await savedBrand(page)).toEqual({ name: "", logo: "" });
  });

  test("a long name stays on one line, cut, with the whole name as its tooltip; tablet = the logo only", async ({ page }) => {
    const longName = "شركة النور الكبرى للتجارة والتوزيع والاستيراد والتصدير ومستلزمات الصيدليات";
    await openMocked(page, "/", async () => {
      await mockGet(page, "/settings", { ...SETTINGS, companyName: longName });
    });
    const brand = sidebarBrand(page);
    await expect(brand.name).toHaveAttribute("title", longName);
    const box = await brand.name.evaluate((element) => ({
      cut: element.scrollWidth > element.clientWidth,
      lines: Math.round(element.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight)),
    }));
    expect(box).toEqual({ cut: true, lines: 1 });

    await page.setViewportSize({ width: 900, height: 720 });
    await expect(brand.name).toBeHidden();
    await expect(brand.logo).toBeVisible();
  });

  test("a settings save changes the Sidebar and the tab title at once (no reload)", async ({ page }) => {
    await openMocked(page, "/settings", async () => {
      // «آخر تعديل … بواسطة»: no audit line.
      await mockGet(page, "/audit-logs", { items: [], meta: { page: 1, pageSize: 1, total: 0, totalPages: 0 } });
      await page.route(
        (url) => url.origin === API_URL && url.pathname === "/settings",
        async (route) => {
          if (route.request().method() !== "PATCH") return route.fulfill({ headers: CORS, json: { message: "ok", data: SETTINGS } });
          const body = route.request().postDataJSON();
          return route.fulfill({ headers: CORS, json: { message: "ok", data: { ...SETTINGS, ...body } } });
        },
      );
    });
    await expect(page.getByLabel("اسم الشركة")).toHaveValue(COMPANY);
    const brand = sidebarBrand(page);
    await expect(brand.name).toHaveText(COMPANY);
    await page.evaluate(() => (window.notReloaded = true));

    await page.getByLabel("اسم الشركة").fill("شركة الأمل");
    await page.getByRole("button", { name: "إزالة الشعار" }).click();
    await page.getByRole("button", { name: "حفظ" }).click();
    await expect(page.getByText("تم حفظ إعدادات الشركة")).toBeVisible();
    await expect(brand.name).toHaveText("شركة الأمل");
    await expect(brand.logo).toHaveAttribute("src", /axon-mark/);
    await expect(page).toHaveTitle(`شركة الأمل - ${TAGLINE}`);
    expect(await page.evaluate(() => window.notReloaded)).toBe(true);
    expect(await savedBrand(page)).toEqual({ name: "شركة الأمل", logo: "" });
  });
});

test.describe("the login page", () => {
  test("no brand saved → AXON, the tagline, the default title", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("[data-brand-name]")).toHaveText("AXON");
    await expect(page.getByText(TAGLINE, { exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: "AXON" })).toHaveAttribute("src", /axon-mark/);
    await expect(page).toHaveTitle(`AXON - ${TAGLINE}`);
    await expect(page.getByRole("heading", { name: "تسجيل الدخول" })).toBeVisible();
  });

  test("the last brand this browser saw → its name, logo and title", async ({ page }) => {
    await page.addInitScript(
      ([name, logo]) => localStorage.setItem("brand", JSON.stringify({ name, logo })),
      [COMPANY, LOGO],
    );
    await page.goto("/login");
    await expect(page.locator("[data-brand-name]")).toHaveText(COMPANY);
    await expect(page.getByRole("img", { name: COMPANY })).toHaveAttribute("src", LOGO);
    await expect(page).toHaveTitle(`${COMPANY} - ${TAGLINE}`);
  });

  test("a broken saved brand or an outside logo URL is ignored → AXON (no crash)", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("brand", "{not json"));
    await page.goto("/login");
    await expect(page.locator("[data-brand-name]")).toHaveText("AXON");

    await page.addInitScript(() =>
      localStorage.setItem("brand", JSON.stringify({ name: "س", logo: "https://example.com/x.png" })),
    );
    // On reload both init scripts run in order: the last one (an outside logo URL) is what the page reads.
    await page.reload();
    await expect(page.locator("[data-brand-name]")).toHaveText("س");
    await expect(page.getByRole("img", { name: "س" })).toHaveAttribute("src", /axon-mark/);
  });

  test("logout keeps the saved brand: the login page shows the company", async ({ page }) => {
    await mockOtherApi(page);
    await setFakeSession(page);
    await mockGet(page, "/settings", SETTINGS);
    await page.goto("/");
    await expect(sidebarBrand(page).name).toHaveText(COMPANY);

    await page.getByRole("banner").getByRole("button", { name: "تسجيل الخروج" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "تسجيل الخروج" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator("[data-brand-name]")).toHaveText(COMPANY);
    expect(await savedBrand(page)).toEqual({ name: COMPANY, logo: LOGO });
  });
});

test.describe("printing", () => {
  async function openInvoice(page) {
    await openMocked(page, "/sales-invoices/si1", async () => {
      await mockDetailsLists(page);
      await mockGet(page, "/settings", SETTINGS);
      await mockGet(page, "/sales-invoices/si1", { ...salesInvoice("POSTED"), salesReturns: [] });
    });
    await expect(page.getByRole("heading", { name: /فاتورة بيع SI-2026-000001/ })).toBeVisible();
  }

  test("the page margin is 0 (no browser header / footer); the body keeps 12mm on every page", async ({ page }) => {
    await openInvoice(page);
    // The @page rule inside @media print, read from the app's own stylesheet.
    const pageMargins = await page.evaluate(() => {
      const found = [];
      for (const sheet of document.styleSheets) {
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSMediaRule && rule.media.mediaText.includes("print")) {
            for (const inner of rule.cssRules) {
              if (inner instanceof CSSPageRule) found.push(inner.style.getPropertyValue("margin"));
            }
          }
        }
      }
      return found;
    });
    expect(pageMargins).toEqual(["0px"]);

    await page.emulateMedia({ media: "print" });
    const body = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      const mm = (px) => Math.round((parseFloat(px) * 25.4) / 96);
      return {
        padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(mm),
        clone: style.boxDecorationBreak || style.webkitBoxDecorationBreak,
      };
    });
    expect(body).toEqual({ padding: [12, 12, 12, 12], clone: "clone" });
  });

  test("a document: the last credit line (print only) and the PDF file name while printing", async ({ page }) => {
    await openInvoice(page);
    const credit = page.locator("[data-print-sheet] [data-print-credit]");
    await expect(credit).toBeHidden();
    await expect(page).toHaveTitle(`${COMPANY} - ${TAGLINE}`);

    await page.emulateMedia({ media: "print" });
    await expect(credit).toBeVisible();
    await expect(credit).toHaveText(CREDIT);
    await expect(credit.locator("bdi")).toHaveAttribute("dir", "ltr");
    // The very last line of the sheet.
    expect(await page.locator("[data-print-sheet] > *").last().getAttribute("data-print-credit")).not.toBeNull();

    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(page).toHaveTitle("فاتورة بيع SI-2026-000001");
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(page).toHaveTitle(`${COMPANY} - ${TAGLINE}`);
  });

  test("a report: the credit line after the report and the PDF file name = the title + today", async ({ page }) => {
    await openMocked(page, "/reports/stock?tab=reorder", async () => {
      await mockGet(page, "/settings", SETTINGS);
      await mockGet(page, "/branch", [BRANCH]);
      await mockGet(page, "/inventory", [WAREHOUSE]);
      await mockGet(page, "/categories", []);
      await mockGet(page, "/reports/reorder", { rows: [], count: 0 });
    });
    await expect(page.getByRole("tab", { name: "حد الطلب" })).toBeVisible();
    const credit = page.locator("[data-print-credit]");
    await expect(credit).toHaveCount(1);
    await expect(credit).toBeHidden();
    await page.emulateMedia({ media: "print" });
    await expect(credit).toBeVisible();
    await expect(credit).toHaveText(CREDIT);

    const header = page.locator("[data-print-header]");
    const title = await header.getAttribute("data-print-title");
    expect(title).toMatch(/ \d{4}-\d{2}-\d{2}$/);
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(page).toHaveTitle(title);
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(page).toHaveTitle(`${COMPANY} - ${TAGLINE}`);
  });
});
