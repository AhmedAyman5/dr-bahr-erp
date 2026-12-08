// The audit log on the REAL API (week5flow W5-14, audit.txt; FRONTEND_WEEK5_READ_FIRST PART 6). READ ONLY: no write.
// A finished sales invoice (CANCELLED first: nothing can happen to it any more; else POSTED) with 2 … 19 audit lines
// of at least 2 kinds is opened as the admin → "السجل" → the audit page shows the record chip and ONLY that record's
// lines; one line's details modal opens; العملية narrows the lines; without the chip, نوع السجل + الكود find the same
// lines; "مسح الفلاتر" restores the full (unfiltered) list.
import { test, expect, setSession, isApiUp, apiLogin, API_URL, API_DOWN_MESSAGE } from "./helpers";
import { auditActionLabel } from "../src/pages/AuditLogs/auditLabels.js";

const PAGE_SIZE = 20;

// The first sales invoice of `status` whose audit history has 2 … PAGE_SIZE - 1 lines with at least 2 actions
// (fits one page, and every filter step changes the row count). → { invoice, lines } or null.
async function findInvoiceWithHistory(request, headers, status) {
  const list = await request.get(`${API_URL}/sales-invoices?status=${status}&page=1&pageSize=100`, { headers });
  for (const invoice of ((await list.json()).data?.items ?? []).slice(0, 40)) {
    const response = await request.get(
      `${API_URL}/audit-logs?entityType=SalesInvoice&entityId=${invoice.id}&page=1&pageSize=100`,
      { headers },
    );
    const lines = (await response.json()).data?.items ?? [];
    const actions = new Set(lines.map((line) => line.action));
    if (lines.length >= 2 && lines.length < PAGE_SIZE && actions.size >= 2) return { invoice, lines };
  }
  return null;
}

// Waits for the page's GET /audit-logs whose params pass `check(searchParams)` → its data { items, meta }.
function auditAnswer(page, check) {
  return page
    .waitForResponse((res) => {
      const url = new URL(res.url());
      return url.origin === API_URL && url.pathname === "/audit-logs" && res.request().method() === "GET" && check(url.searchParams);
    })
    .then(async (res) => (await res.json()).data);
}

test.describe("with backend: a sales invoice's history", () => {
  test("السجل → the record's lines only; details; العملية / نوع السجل / الكود narrow; مسح الفلاتر restores", async ({
    page,
    request,
  }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    const session = await apiLogin(request);
    const headers = { Authorization: `Bearer ${session.access_token}` };
    const found =
      (await findInvoiceWithHistory(request, headers, "CANCELLED")) ??
      (await findInvoiceWithHistory(request, headers, "POSTED"));
    test.skip(!found, "no POSTED / CANCELLED sales invoice with an audit history of 2-19 lines on this DB");
    const { invoice, lines } = found;
    const rows = page.locator("main table tbody tr");

    await setSession(page, session.access_token, session.user);
    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(invoice.code);
    const opened = auditAnswer(page, (params) => params.get("entityId") === invoice.id);
    await page.getByRole("link", { name: "السجل", exact: true }).click();
    await expect(page).toHaveURL(/\/audit-logs\?entityType=SalesInvoice&entityId=/);
    expect((await opened).meta.total).toBe(lines.length);

    // The chip + only this record's lines (newest first, like the API).
    await expect(page.getByText(`سجل: فاتورة بيع ${invoice.code}`)).toBeVisible();
    await expect(rows).toHaveCount(lines.length);
    for (let index = 0; index < lines.length; index += 1) {
      await expect(rows.nth(index)).toContainText(invoice.code);
      await expect(rows.nth(index)).toContainText(auditActionLabel(lines[index].action));
    }

    // One line's details.
    await rows.first().getByRole("button", { name: /^تفاصيل العملية/ }).click();
    const details = page.getByRole("dialog", { name: "تفاصيل العملية" });
    await expect(details).toBeVisible();
    await expect(details).toContainText(invoice.code);
    await expect(details).toContainText(auditActionLabel(lines[0].action));
    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();

    // العملية narrows the record's lines (the chip stays).
    const action = lines.at(-1).action;
    const expectedCount = lines.filter((line) => line.action === action).length;
    const narrowed = auditAnswer(page, (params) => params.get("action") === action && params.get("entityId") === invoice.id);
    await page.getByLabel("العملية", { exact: true }).selectOption(action);
    expect((await narrowed).meta.total).toBe(expectedCount);
    await expect(rows).toHaveCount(expectedCount);
    for (let index = 0; index < expectedCount; index += 1) {
      await expect(rows.nth(index)).toContainText(auditActionLabel(action));
    }
    await expect(page.getByText(`سجل: فاتورة بيع ${invoice.code}`)).toBeVisible();
    const back = auditAnswer(page, (params) => !params.has("action") && params.get("entityId") === invoice.id);
    await page.getByLabel("العملية", { exact: true }).selectOption("");
    await back;
    await expect(rows).toHaveCount(lines.length);

    // Without the chip: the whole log (a full page) …
    const all = auditAnswer(page, (params) => !params.has("entityId"));
    await page.getByRole("button", { name: "إزالة فلتر السجل" }).click();
    expect((await all).meta.total).toBeGreaterThan(lines.length);
    await expect(page.getByText(`سجل: فاتورة بيع ${invoice.code}`)).toHaveCount(0);
    await expect(rows).toHaveCount(PAGE_SIZE);

    // … نوع السجل + الكود (exact) find the same lines again.
    const byType = auditAnswer(page, (params) => params.get("entityType") === "SalesInvoice" && !params.has("entityCode"));
    await page.getByLabel("نوع السجل", { exact: true }).selectOption("SalesInvoice");
    await byType;
    const byCode = auditAnswer(
      page,
      (params) => params.get("entityType") === "SalesInvoice" && params.get("entityCode") === invoice.code,
    );
    await page.getByLabel("الكود", { exact: true }).fill(invoice.code);
    expect((await byCode).meta.total).toBe(lines.length);
    await expect(rows).toHaveCount(lines.length);
    for (let index = 0; index < lines.length; index += 1) {
      await expect(rows.nth(index)).toContainText(invoice.code);
    }

    // مسح الفلاتر: no filter is sent, the full page is back.
    const cleared = auditAnswer(page, (params) => [...params.keys()].every((key) => ["page", "pageSize"].includes(key)));
    await page.getByRole("button", { name: "مسح الفلاتر" }).first().click();
    await cleared;
    await expect(rows).toHaveCount(PAGE_SIZE);
    await expect(page.getByLabel("الكود", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("نوع السجل", { exact: true })).toHaveValue("");
  });
});
