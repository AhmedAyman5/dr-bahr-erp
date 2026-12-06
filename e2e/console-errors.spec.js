// Unit checks of filterConsoleErrors (e2e/helpers.js): which console errors make a test fail.
// Plain function: runs in Node, without a browser page (`test` comes straight from Playwright).
// The browser side (allowConsoleErrorOnce allowing ONE 409) is proven in branches.spec.js (mocked API).
// Plus: every Week 4 page opens on the real API with no console / page error (the `appTest` fixture fails on one).
import { test, expect } from "@playwright/test";
import {
  test as appTest,
  filterConsoleErrors,
  setSession,
  isApiUp,
  apiLogin,
  API_DOWN_MESSAGE,
  WEEK4_PAGES,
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
  appTest("every Week 4 page loads with its data and no console / page error", async ({ page, request }) => {
    appTest.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    const session = await apiLogin(request);
    await setSession(page, session.access_token, session.user);
    for (const { path, heading } of WEEK4_PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading }), path).toBeVisible();
      // Loaded: no spinner text, no error state.
      await expect(page.locator("main").getByText(/^جارٍ/), path).toHaveCount(0);
      await expect(page.getByRole("button", { name: "إعادة المحاولة" }), path).toHaveCount(0);
    }
  });
});
