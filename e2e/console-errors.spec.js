// Unit checks of filterConsoleErrors (e2e/helpers.js): which console errors make a test fail.
// Plain function: runs in Node, without a browser page (`test` comes straight from Playwright).
// The browser side (allowConsoleErrorOnce allowing ONE 409) is proven in branches.spec.js (mocked API).
// Plus: every Week 4 / 5 / 6 / 7 / 8 page opens on the real API with no console / page error (the `appTest` fixture fails on
// one), and a few Week 5 states (a record's history, a line's details, a role's edit modal) too. Read only.
import { test, expect } from "@playwright/test";
import {
  test as appTest,
  filterConsoleErrors,
  setSession,
  isApiUp,
  apiLogin,
  API_DOWN_MESSAGE,
  WEEK4_PAGES,
  WEEK5_PAGES,
  WEEK6_PAGES,
  WEEK7_PAGES,
  WEEK8_PAGES,
  WEEK10_PAGES,
  WEEK11_PAGES,
} from "./helpers.js";

const LOG_409 = "console error: Failed to load resource: the server responded with a status of 409 (Conflict)";
const LOG_500 = "console error: Failed to load resource: the server responded with a status of 500 (Internal Server Error)";

test("no allowance: every error is kept", () => {
  expect(filterConsoleErrors([LOG_409, LOG_500])).toEqual([LOG_409, LOG_500]);
});

test("a test.use pattern removes every matching error", () => {
  expect(filterConsoleErrors([LOG_409, LOG_409, LOG_500], [/status of 409/])).toEqual([LOG_500]);
});

test("an allow-once pattern removes exactly ONE matching error", () => {
  expect(filterConsoleErrors([LOG_409, LOG_409], [], [/status of 409/])).toEqual([LOG_409]);
  expect(filterConsoleErrors([LOG_409, LOG_409], [], [/status of 409/, /status of 409/])).toEqual([]);
  // A pattern that matches nothing removes nothing else.
  expect(filterConsoleErrors([LOG_500], [], [/status of 409/])).toEqual([LOG_500]);
});

appTest.describe("with backend", () => {
  appTest("every Week 4 / 5 / 6 / 7 / 8 / 10 / 11 page loads with its data and no console / page error", async ({ page, request }) => {
    appTest.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    // 36 full page loads (each one runs GET /auth/me first).
    appTest.setTimeout(105_000);
    const session = await apiLogin(request);
    await setSession(page, session.access_token, session.user);
    for (const { path, heading } of [...WEEK4_PAGES, ...WEEK5_PAGES, ...WEEK6_PAGES, ...WEEK7_PAGES, ...WEEK8_PAGES, ...WEEK10_PAGES, ...WEEK11_PAGES]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading }), path).toBeVisible();
      // Loaded: no spinner text, no error state.
      await expect(page.locator("main").getByText(/^جارٍ/), path).toHaveCount(0);
      await expect(page.getByRole("button", { name: "إعادة المحاولة" }), path).toHaveCount(0);
    }
  });

  appTest("Week 5 states: a record's history, a line's details, a role's edit modal — no console / page error", async ({
    page,
    request,
  }) => {
    appTest.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    const session = await apiLogin(request);
    await setSession(page, session.access_token, session.user);

    // The admin's own history (its logins): the record chip + lines.
    const admin = session.user;
    await page.goto(`/audit-logs?entityType=User&entityId=${admin.id}&entityCode=${admin.username}`);
    await expect(page.getByText(`سجل: مستخدم ${admin.username}`)).toBeVisible();
    const rows = page.locator("main table tbody tr");
    await expect(rows.first()).toBeVisible();
    await rows.first().getByRole("button", { name: /^تفاصيل العملية/ }).click();
    await expect(page.getByRole("dialog", { name: "تفاصيل العملية" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // A role's edit modal (GET /roles/:id inside the modal), closed without saving.
    await page.goto("/roles");
    await page.getByRole("button", { name: "تعديل بياع" }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل الدور" });
    await expect(dialog.getByLabel("اسم الدور")).toHaveValue("بياع");
    await dialog.getByRole("button", { name: "إلغاء", exact: true }).click();
    await expect(dialog).toBeHidden();
  });
});
