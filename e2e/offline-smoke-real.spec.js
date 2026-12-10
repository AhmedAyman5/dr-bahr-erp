// OFFLINE SMOKE on the REAL API (prompt 73 part D): the app with every outside host blocked (a laptop with no
// internet), logged in through the LOGIN PAGE: 5 main pages settle with their data, a POSTED sales invoice prints,
// the bundled Cairo font is used, and not one request left localhost. Read only. Meant for the PRODUCTION build too:
//   npx vite preview --port 4173   +   a config whose baseURL is http://localhost:4173 (any other run: the dev server).
import { test, expect, isApiUp, apiLogin, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { loginThroughPage } from "./session-helpers";

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];
// The main pages: [path, a text of the loaded page (a table header or a card)].
const MAIN_PAGES = [
  ["/sales-invoices", "رقم الفاتورة"],
  ["/customers", "الرصيد"],
  ["/vehicles", "رقم اللوحة"],
  ["/reports/daily", "الخزن والبنوك"],
  ["/accounts", "الحساب"],
];

async function blockOutsideHosts(page) {
  const outside = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === "data:" || url.protocol === "blob:" || LOCAL_HOSTS.includes(url.hostname)) return route.fallback();
    outside.push(url.href);
    return route.abort("internetdisconnected");
  });
  return outside;
}

test.describe("with backend: the app works with no internet", () => {
  test("login, 5 main pages, a printed invoice: the Cairo font, no outside request", async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    const admin = await apiLogin(request);
    const invoices = await request.get(`${API_URL}/sales-invoices`, {
      headers: { Authorization: `Bearer ${admin.access_token}` },
      params: { page: 1, pageSize: 1, status: "POSTED" },
    });
    const invoice = (await invoices.json()).data.items[0];
    test.skip(!invoice, "No POSTED sales invoice in the database (run npm run seed:demo)");

    const outside = await blockOutsideHosts(page);
    await loginThroughPage(page, "admin", "admin123");
    const main = page.locator("main");
    for (const [path, text] of MAIN_PAGES) {
      await page.goto(path);
      await expect(main.locator("h1").first(), path).toBeVisible();
      await expect(main.locator(".animate-spin"), path).toHaveCount(0, { timeout: 20_000 });
      await expect(main.getByText(text, { exact: true }).first(), path).toBeVisible();
      await expect(main.getByRole("button", { name: "إعادة المحاولة" }), path).toHaveCount(0);
    }

    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(`فاتورة بيع ${invoice.code}`) })).toBeVisible();
    await page.emulateMedia({ media: "print" });
    const sheet = page.locator("[data-print-sheet]");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("heading", { name: "فاتورة بيع", exact: true })).toBeVisible();
    await expect(sheet).toContainText(invoice.code);

    const font = await page.evaluate(async () => {
      await Promise.all(["400", "700"].map((weight) => document.fonts.load(`${weight} 16px Cairo`, "فاتورة 123")));
      return {
        regular: document.fonts.check("400 16px Cairo", "فاتورة 123"),
        bold: document.fonts.check("700 16px Cairo", "فاتورة 123"),
        family: getComputedStyle(document.querySelector("[data-print-sheet]")).fontFamily,
      };
    });
    expect(font.regular && font.bold, "the bundled Cairo 400 + 700").toBe(true);
    expect(font.family.replace(/["']/g, "").startsWith("Cairo")).toBe(true);
    expect(outside, "requests to an outside host").toEqual([]);
  });
});
