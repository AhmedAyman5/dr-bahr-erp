// Shared pieces of the MONEY ORACLE specs (e2e/oracle-*.spec.js, prompt 73): real-API calls that must succeed, the
// screen's totals box, a party's / an account's lines of one document. The EXPECTED numbers never come from here or
// from app code: each spec computes them with e2e/oracle-math.js from the doc formulas.
import { expect, API_URL } from "./helpers";

// API calls with the admin token: every call must succeed (the status + body are in the failure message).
export function apiClient(request, token) {
  const headers = { Authorization: `Bearer ${token}` };
  async function call(method, path, body) {
    const response = await request.fetch(`${API_URL}${path}`, { method, headers, data: body });
    const text = await response.text();
    expect(response.ok(), `${method} ${path} answered ${response.status()} ${text.slice(0, 400)}`).toBeTruthy();
    return text ? JSON.parse(text).data : null;
  }
  return {
    get: (path) => call("GET", path),
    post: (path, body) => call("POST", path, body),
    patch: (path, body) => call("PATCH", path, body),
    put: (path, body) => call("PUT", path, body),
    del: (path) => call("DELETE", path),
    // A cleanup call: never fails the test (the item may be gone already); returns the status.
    async tryCall(method, path) {
      const response = await request.fetch(`${API_URL}${path}`, { method, headers });
      return response.status();
    },
  };
}

// The visible TotalsBox (role group "الإجماليات") of a details page → { "<row label>": "<amount text>" } with the
// label as shown ("الخصم (3.5%)", "الضريبة (14%)", "الصافي", "المدفوع" …).
export async function screenTotals(page) {
  const group = page.getByRole("group", { name: "الإجماليات" }).locator("visible=true").first();
  await expect(group).toBeVisible();
  return group.evaluate((element) => {
    const rows = {};
    for (const row of element.querySelectorAll(":scope > div, :scope > div > div")) {
      const spans = row.querySelectorAll(":scope > span");
      if (spans.length < 2) continue;
      const amount = spans[1].querySelector("span[dir=ltr]") ?? spans[1];
      rows[spans[0].textContent.trim()] = amount.textContent.trim();
    }
    return rows;
  });
}

// The value of the first totals row whose label starts with `label` ("الخصم" matches "الخصم (3.5%)").
export function totalsRow(totals, label) {
  const key = Object.keys(totals).find((name) => name === label || name.startsWith(`${label} `));
  return key === undefined ? undefined : totals[key];
}

// A statement's lines of ONE document (sourceId), summed: { debit, credit } as decimal strings (party statements:
// /customer/:id/statement, /supplier/:id/statement, /employees/:id/statement; account ledgers: /accounts/:id/ledger).
export function linesOf(statement, sourceId) {
  return statement.lines.filter((line) => line.sourceId === sourceId);
}

// The amount (its dir=ltr span, else the whole value) of the visible InfoItem labelled `label` (dt → dd), e.g.
// "تكلفة البضاعة المباعة", "قيمة التحويل". undefined when the screen has no such field.
export async function infoValue(page, label) {
  await expect(page.locator("main dt").filter({ hasText: label }).first()).toBeVisible();
  return page.evaluate((wanted) => {
    for (const dt of document.querySelectorAll("main dt")) {
      if (dt.textContent.trim() !== wanted || dt.offsetParent === null) continue;
      const dd = dt.nextElementSibling;
      const amount = dd?.querySelector("span[dir=ltr]") ?? dd;
      return amount?.textContent.trim();
    }
    return undefined;
  }, label);
}
