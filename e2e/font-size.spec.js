// Font size setting (حجم الخط) in the Header — utils/fontSize.js + the «المظهر» panel (components/layout/AppearanceMenu.jsx).
// It sets the ROOT font size on <html> (14 / 16 / 18px with the browser's normal 16px default),
// saved on the device in localStorage ("ui.fontSize"). No backend needed: fake session + mocked login.
import {
  test,
  expect,
  setFakeSession,
  setSession,
  isApiUp,
  apiLogin,
  FAKE_USER,
  API_DOWN_MESSAGE,
  WEEK4_PAGES,
  WEEK5_PAGES,
  WEEK6_PAGES,
  WEEK7_PAGES,
  WEEK8_PAGES,
  WEEK10_PAGES,
  WEEK11_PAGES,
} from "./helpers";
import { mockOtherApi } from "./permission-fixtures";

const STORAGE_KEY = "ui.fontSize";

function rootFontSize(page) {
  return page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
}

function menuButton(page) {
  return page.getByRole("banner").getByRole("button", { name: "المظهر" });
}

function panel(page) {
  return page.getByRole("dialog", { name: "المظهر" });
}

// The حجم الخط choices: a radio group inside the «المظهر» panel.
function option(page, label) {
  return page.getByRole("radiogroup", { name: "حجم الخط" }).getByRole("radio", { name: label });
}

// Opens the panel with the mouse, picks a size (the panel stays open: another choice can be tried), closes it.
async function chooseFontSize(page, label) {
  await menuButton(page).click();
  await option(page, label).click();
  await expect(option(page, label)).toHaveAttribute("aria-checked", "true");
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
}

// Records the root font size at the moment React puts the first element in #root,
// to prove the saved size is applied BEFORE the first render (no flash).
async function recordFontSizeAtFirstRender(page) {
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (document.getElementById("root")?.firstChild) {
        window.fontSizeAtFirstRender = getComputedStyle(document.documentElement).fontSize;
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
}

test("default is متوسط (16px): nothing saved, the panel marks متوسط", async ({ page }) => {
  await page.goto("/login");
  expect(await rootFontSize(page)).toBe("16px");
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();

  await mockOtherApi(page); // "/" is the Dashboard: no real API call with the fake token
  await setFakeSession(page);
  await page.goto("/");
  await menuButton(page).click();
  await expect(option(page, "متوسط")).toHaveAttribute("aria-checked", "true");
  await expect(option(page, "صغير")).toHaveAttribute("aria-checked", "false");
  await expect(option(page, "كبير")).toHaveAttribute("aria-checked", "false");
  // Roving tabindex: only the current option is in the Tab order, and it has the focus when the panel opens.
  await expect(option(page, "متوسط")).toHaveAttribute("tabindex", "0");
  await expect(option(page, "كبير")).toHaveAttribute("tabindex", "-1");
  await expect(option(page, "متوسط")).toBeFocused();
});

test("كبير sets 18px on <html>, is saved, and survives a reload and logout / login", async ({ page }) => {
  await mockOtherApi(page); // "/" is the Dashboard: no real API call with the fake token
  await setFakeSession(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "الرئيسية" })).toBeVisible();

  await chooseFontSize(page, "كبير");
  expect(await rootFontSize(page)).toBe("18px");
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe("large");
  // rem sizes scale with it: the Header (h-16 = 4rem) is now 72px high.
  expect((await page.getByRole("banner").boundingBox()).height).toBeCloseTo(72, 0);

  // Reload: applied before the first render.
  await recordFontSizeAtFirstRender(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "الرئيسية" })).toBeVisible();
  expect(await page.evaluate(() => window.fontSizeAtFirstRender)).toBe("18px");
  expect(await rootFontSize(page)).toBe("18px");

  // Logout keeps it (a device setting, not a user setting) …
  await page.getByRole("banner").getByRole("button", { name: "تسجيل الخروج" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "تسجيل الخروج" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await rootFontSize(page)).toBe("18px");

  // … and so does the next login.
  await page.route(
    (url) => url.pathname === "/auth/login",
    (route) =>
      route.fulfill({
        status: 201,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { message: "ok", data: { access_token: "e2e-fake-token", user: FAKE_USER } },
      }),
  );
  await page.getByLabel("اسم المستخدم").fill(FAKE_USER.username);
  await page.getByLabel("كلمة المرور").fill("secret123");
  await page.getByRole("button", { name: "دخول", exact: true }).click();
  await expect(page.getByRole("heading", { name: "الرئيسية" })).toBeVisible();
  expect(await rootFontSize(page)).toBe("18px");
  await menuButton(page).click();
  await expect(option(page, "كبير")).toHaveAttribute("aria-checked", "true");
});

test("صغير sets 14px; متوسط goes back to 16px", async ({ page }) => {
  await mockOtherApi(page); // "/" is the Dashboard: no real API call with the fake token
  await setFakeSession(page);
  await page.goto("/");

  await chooseFontSize(page, "صغير");
  expect(await rootFontSize(page)).toBe("14px");
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe("small");

  await chooseFontSize(page, "متوسط");
  expect(await rootFontSize(page)).toBe("16px");
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe("medium");
});

test("a bad saved value falls back to متوسط (16px)", async ({ page }) => {
  await mockOtherApi(page); // "/" is the Dashboard: no real API call with the fake token
  await setFakeSession(page);
  await page.evaluate((key) => localStorage.setItem(key, "huge"), STORAGE_KEY);
  await page.goto("/");

  expect(await rootFontSize(page)).toBe("16px");
  await menuButton(page).click();
  await expect(option(page, "متوسط")).toHaveAttribute("aria-checked", "true");
});

test("the saved size also applies on the login page (before any login)", async ({ page }) => {
  await page.goto("/login");
  await page.evaluate((key) => localStorage.setItem(key, "small"), STORAGE_KEY);
  await recordFontSizeAtFirstRender(page);
  await page.reload();

  await expect(page.getByRole("heading", { name: "تسجيل الدخول" })).toBeVisible();
  expect(await page.evaluate(() => window.fontSizeAtFirstRender)).toBe("14px");
  expect(await rootFontSize(page)).toBe("14px");
});

test("keyboard: open with Enter, the arrows move AND choose, Escape closes, Tab leaves", async ({ page }) => {
  await mockOtherApi(page); // "/" is the Dashboard: no real API call with the fake token
  await setFakeSession(page);
  await page.goto("/");
  const button = menuButton(page);

  await expect(button).toHaveAttribute("title", "المظهر");
  await expect(button).toHaveAttribute("aria-haspopup", "dialog");
  await expect(button).toHaveAttribute("aria-expanded", "false");

  // Enter opens the panel on the current size.
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(option(page, "متوسط")).toBeFocused();

  // A radio group: the arrows move and choose at once (RTL: ← = next), wrapping around; Home / End jump.
  await page.keyboard.press("ArrowLeft");
  await expect(option(page, "كبير")).toBeFocused();
  await expect(option(page, "كبير")).toHaveAttribute("aria-checked", "true");
  expect(await rootFontSize(page)).toBe("18px");
  await page.keyboard.press("ArrowLeft");
  await expect(option(page, "صغير")).toBeFocused();
  expect(await rootFontSize(page)).toBe("14px");
  await page.keyboard.press("ArrowRight");
  await expect(option(page, "كبير")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(option(page, "صغير")).toBeFocused();
  await page.keyboard.press("End");
  await expect(option(page, "كبير")).toBeFocused();
  expect(await rootFontSize(page)).toBe("18px");
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe("large");
  await expect(panel(page)).toBeVisible(); // a choice never closes the panel

  // Escape closes, focus back on the button, the size stays.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  expect(await rootFontSize(page)).toBe("18px");

  // Space opens it again on the current size; Tab goes to the colors group (still inside), the next Tab leaves.
  await page.keyboard.press("Space");
  await expect(option(page, "كبير")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radiogroup", { name: "الألوان" }).getByRole("radio", { checked: true })).toBeFocused();
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(panel(page)).toBeHidden();
  expect(await rootFontSize(page)).toBe("18px");
});

test("a click outside closes the panel without changing the size", async ({ page }) => {
  await mockOtherApi(page); // "/" is the Dashboard: no real API call with the fake token
  await setFakeSession(page);
  await page.goto("/");

  await menuButton(page).click();
  await expect(panel(page)).toBeVisible();
  // Outside = the far (left) edge of the page content: the open panel covers the page heading.
  await page.locator("main").click({ position: { x: 10, y: 300 } });
  await expect(panel(page)).toBeHidden();
  expect(await rootFontSize(page)).toBe("16px");

  // The button itself toggles it closed too.
  await menuButton(page).click();
  await expect(panel(page)).toBeVisible();
  await menuButton(page).click();
  await expect(panel(page)).toBeHidden();
});

test.describe("Week 4 / Week 5 / Week 6 pages at كبير, 1280×720 (real API)", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("every Week 4 / 5 / 6 / 7 / 8 / 10 / 11 page: 18px, the heading on screen, the page itself never scrolls sideways", async ({
    page,
    request,
  }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    // 36 full page loads (each one runs GET /auth/me first).
    test.setTimeout(105_000);
    const session = await apiLogin(request);
    await setSession(page, session.access_token, session.user);
    await page.evaluate((key) => localStorage.setItem(key, "large"), STORAGE_KEY);
    for (const { path, heading } of [...WEEK4_PAGES, ...WEEK5_PAGES, ...WEEK6_PAGES, ...WEEK7_PAGES, ...WEEK8_PAGES, ...WEEK10_PAGES, ...WEEK11_PAGES]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading }), path).toBeVisible();
      await expect(page.locator("main").getByText(/^جارٍ/), path).toHaveCount(0);
      expect(await rootFontSize(page)).toBe("18px");
      // A wide table scrolls inside its own box (DataTable): the document never gets a sideways scroll.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} scrolls sideways at كبير`).toBeLessThanOrEqual(1);
    }
  });
});
