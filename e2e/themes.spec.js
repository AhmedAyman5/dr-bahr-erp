// Color themes (prompt 102): utils/theme.js sets data-theme="<id>" on <html>, saved on the device in localStorage
// ("ui.theme"), chosen in the Header's «المظهر» panel (components/layout/AppearanceMenu.jsx, «الألوان» radio group).
// The colors are CSS tokens (index.css) overridden per theme under @media screen only: the print stays neutral.
// Mocked: fake session, no backend.
import { test, expect, setFakeSession } from "./helpers";
import { mockOtherApi } from "./permission-fixtures";

const STORAGE_KEY = "ui.theme";

function appliedTheme(page) {
  return page.evaluate(() => document.documentElement.dataset.theme);
}

function savedTheme(page) {
  return page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
}

function themeOption(page, label) {
  return page.getByRole("radiogroup", { name: "الألوان" }).getByRole("radio", { name: label });
}

// The colors a page really uses: the body (page gradient + its base color) and a surface (a card).
function pageColors(page) {
  return page.evaluate(() => {
    const probe = document.createElement("div");
    probe.className = "bg-surface";
    document.body.append(probe);
    const body = getComputedStyle(document.body);
    const colors = {
      bodyColor: body.backgroundColor,
      bodyImage: body.backgroundImage,
      surface: getComputedStyle(probe).backgroundColor,
    };
    probe.remove();
    return colors;
  });
}

async function openHome(page) {
  await mockOtherApi(page); // "/" is the Dashboard: no real API call with the fake token
  await setFakeSession(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "الرئيسية" })).toBeVisible();
}

test("default = royal («أزرق ملكي»): data-theme on <html>, nothing saved, marked in «المظهر»", async ({ page }) => {
  await openHome(page);
  expect(await appliedTheme(page)).toBe("royal");
  expect(await savedTheme(page)).toBeNull();

  await page.getByRole("banner").getByRole("button", { name: "المظهر" }).click();
  await expect(page.getByRole("radiogroup", { name: "الألوان" }).getByRole("radio")).toHaveCount(6);
  await expect(themeOption(page, "أزرق ملكي")).toHaveAttribute("aria-checked", "true");
  await expect(themeOption(page, "أسود وذهبي")).toHaveAttribute("aria-checked", "false");
});

test("choosing «أسود وذهبي» sets data-theme + ui.theme at once, the colors follow, and it survives a reload", async ({
  page,
}) => {
  await openHome(page);
  const royal = await pageColors(page);

  await page.getByRole("banner").getByRole("button", { name: "المظهر" }).click();
  await themeOption(page, "أسود وذهبي").click();
  expect(await appliedTheme(page)).toBe("onyx");
  expect(await savedTheme(page)).toBe("onyx");
  await expect(themeOption(page, "أسود وذهبي")).toHaveAttribute("aria-checked", "true");
  await expect(themeOption(page, "أزرق ملكي")).toHaveAttribute("aria-checked", "false");
  // The panel stays open (another theme can be tried).
  await expect(page.getByRole("dialog", { name: "المظهر" })).toBeVisible();

  // The tokens changed: the onyx surface (#faf4e6) and page gradient (#e3d2a8 → #f0e5c9).
  const onyx = await pageColors(page);
  expect(onyx.surface).toBe("rgb(250, 244, 230)");
  expect(onyx.surface).not.toBe(royal.surface);
  expect(onyx.bodyImage).toContain("rgb(227, 210, 168)");

  // Reload: applied BEFORE the first render (no flash of the default theme).
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (document.getElementById("root")?.firstChild) {
        window.themeAtFirstRender = document.documentElement.dataset.theme;
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "الرئيسية" })).toBeVisible();
  expect(await page.evaluate(() => window.themeAtFirstRender)).toBe("onyx");
  expect(await appliedTheme(page)).toBe("onyx");
  expect((await pageColors(page)).surface).toBe("rgb(250, 244, 230)");
});

test("an unknown saved value falls back to royal", async ({ page }) => {
  await mockOtherApi(page);
  await setFakeSession(page);
  await page.evaluate((key) => localStorage.setItem(key, "neon-pink"), STORAGE_KEY);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "الرئيسية" })).toBeVisible();

  expect(await appliedTheme(page)).toBe("royal");
  await page.getByRole("banner").getByRole("button", { name: "المظهر" }).click();
  await expect(themeOption(page, "أزرق ملكي")).toHaveAttribute("aria-checked", "true");
});

test("print media: the page is neutral whatever the theme (white page, no gradient, white surfaces)", async ({ page }) => {
  await mockOtherApi(page);
  await setFakeSession(page);
  await page.evaluate((key) => localStorage.setItem(key, "burgundy"), STORAGE_KEY);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "الرئيسية" })).toBeVisible();
  expect(await appliedTheme(page)).toBe("burgundy");

  // On screen: the burgundy page gradient (#f2c9b6 → …) and surface (#fff3ec).
  const screen = await pageColors(page);
  expect(screen.bodyImage).toContain("rgb(242, 201, 182)");
  expect(screen.surface).toBe("rgb(255, 243, 236)");

  await page.emulateMedia({ media: "print" });
  const print = await pageColors(page);
  expect(print.bodyColor).toBe("rgb(255, 255, 255)");
  expect(print.bodyImage).toBe("none");
  expect(print.surface).toBe("rgb(255, 255, 255)");
  // data-theme stays (the choice is kept): only the colors are screen only.
  expect(await appliedTheme(page)).toBe("burgundy");
});
