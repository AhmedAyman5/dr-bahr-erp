// Printing on the REAL API (read only, nothing is created): an EXISTING posted sales invoice and an existing sales
// quotation, taken from the real lists (skipped with a clear message when none exists). With print media emulated:
// the printed sheet ([data-print-sheet]) shows the company name of GET /settings, the right title, the document code,
// the quotation's "ليس فاتورة ضريبية" line, no stamp on a POSTED invoice; the screen-only parts are hidden.
// The mocked spec (print-documents.spec.js) checks every printed detail.
import { test, expect, setSession, isApiUp, apiLogin, API_URL, API_DOWN_MESSAGE } from "./helpers";

let admin;

async function apiGet(request, path, params = {}) {
  const response = await request.get(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${admin.access_token}` },
    params,
  });
  expect(response.ok(), `GET ${path} answered ${response.status()}`).toBeTruthy();
  return (await response.json()).data;
}

const sheet = (page) => page.locator("[data-print-sheet]");

test.describe("with backend: printing an existing document", () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    admin = await apiLogin(request);
    await setSession(page, admin.access_token, admin.user);
  });

  test("a POSTED sales invoice: the company name, «فاتورة بيع», its code, no stamp; the screen is hidden", async ({
    page,
    request,
  }) => {
    const list = await apiGet(request, "/sales-invoices", { page: 1, pageSize: 1, status: "POSTED" });
    const invoice = list.items[0];
    test.skip(!invoice, "No POSTED sales invoice in the database (run npm run seed:demo)");
    const settings = await apiGet(request, "/settings");

    await page.goto(`/sales-invoices/${invoice.id}`);
    const heading = page.getByRole("heading", { level: 1, name: new RegExp(`فاتورة بيع ${invoice.code}`) });
    await expect(heading).toBeVisible();
    const printButton = page.getByRole("button", { name: "طباعة" });
    await expect(printButton).toBeEnabled();
    await expect(sheet(page)).toBeHidden();

    await page.emulateMedia({ media: "print" });
    const printed = sheet(page);
    await expect(printed).toBeVisible();
    await expect(printed).toContainText(settings.companyName);
    await expect(printed.getByRole("heading", { name: "فاتورة بيع", exact: true })).toBeVisible();
    await expect(printed).toContainText(invoice.code);
    await expect(printed).toContainText(invoice.customer.name);
    await expect(printed.locator("[data-print-stamp]")).toHaveCount(0);
    await expect(printed).not.toContainText("ليس فاتورة ضريبية");
    // The screen-only parts do not print.
    await expect(heading).toBeHidden();
    await expect(printButton).toBeHidden();
    await expect(page.getByRole("navigation")).toBeHidden();
    await expect(page.getByRole("banner")).toBeHidden();
    await expect(page.getByText("التكلفة والربح")).toBeHidden();
  });

  test("a sales quotation: the company name, «عرض سعر» + «ليس فاتورة ضريبية», never an invoice title", async ({
    page,
    request,
  }) => {
    const list = await apiGet(request, "/sales-quotations", { page: 1, pageSize: 1 });
    const quotation = list.items[0];
    test.skip(!quotation, "No sales quotation in the database (run npm run seed:demo)");
    const settings = await apiGet(request, "/settings");

    await page.goto(`/sales-quotations/${quotation.id}`);
    const heading = page.getByRole("heading", { level: 1, name: new RegExp(`عرض سعر بيع ${quotation.code}`) });
    await expect(heading).toBeVisible();
    await expect(page.getByRole("button", { name: "طباعة" })).toBeEnabled();

    await page.emulateMedia({ media: "print" });
    const printed = sheet(page);
    await expect(printed).toBeVisible();
    await expect(printed).toContainText(settings.companyName);
    await expect(printed.getByRole("heading", { name: "عرض سعر", exact: true })).toBeVisible();
    await expect(printed).toContainText("عرض سعر — ليس فاتورة ضريبية");
    await expect(printed).toContainText(quotation.code);
    await expect(printed.locator("[data-print-stamp]")).toHaveCount(0);
    // "فاتورة" only inside "ليس فاتورة ضريبية" (a quotation never looks like an invoice).
    const text = await printed.innerText();
    expect(text.replace("ليس فاتورة ضريبية", "")).not.toContain("فاتورة");
    await expect(heading).toBeHidden();
    await expect(page.getByRole("button", { name: "طباعة" })).toBeHidden();
    await expect(page.getByRole("navigation")).toBeHidden();
  });
});
