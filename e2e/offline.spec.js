// The app runs OFFLINE at the client (a laptop with no internet, the backend serves the build on localhost:8080):
// no CDN or outside URL at runtime. The Cairo font is bundled (@fontsource/cairo, imported in src/main.jsx).
// Every request to a host that is not localhost / 127.0.0.1 is aborted and recorded: the list must stay empty,
// and the Cairo font (400 + 700, Arabic + latin) must still load. Mocked session: no backend needed.
import { test, expect, setFakeSession } from "./helpers";
import { mockOtherApi } from "./permission-fixtures";

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];
const SAMPLE_TEXT = "الرئيسية Cairo 123";

// Registered FIRST: Playwright runs the handlers added later first, so the API mocks still answer; whatever they
// leave falls back here. Outside hosts are aborted (like a laptop with no internet) and remembered.
async function blockOutsideHosts(page) {
  const outside = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === "data:" || url.protocol === "blob:" || LOCAL_HOSTS.includes(url.hostname)) {
      return route.fallback();
    }
    outside.push(url.href);
    return route.abort("internetdisconnected");
  });
  return outside;
}

// Loads the weights the test checks (a weight no element uses yet is not downloaded by itself), then reads the
// font state the way the printed sheet / the screen would see it.
async function readFontState(page, selector) {
  return page.evaluate(
    async ({ text, selector }) => {
      await Promise.all(["400", "700"].map((weight) => document.fonts.load(`${weight} 16px Cairo`, text)));
      await document.fonts.ready;
      return {
        regular: document.fonts.check("400 16px Cairo", text),
        bold: document.fonts.check("700 16px Cairo", text),
        family: getComputedStyle(document.querySelector(selector)).fontFamily,
      };
    },
    { text: SAMPLE_TEXT, selector },
  );
}

function expectCairo(state) {
  expect(state.regular).toBe(true);
  expect(state.bold).toBe(true);
  expect(state.family.replace(/["']/g, "").startsWith("Cairo")).toBe(true);
}

test("login page: the bundled Cairo font loads with no outside request", async ({ page }) => {
  const outside = await blockOutsideHosts(page);
  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1, name: "تسجيل الدخول" })).toBeVisible();

  expectCairo(await readFontState(page, "h1"));
  expect(outside).toEqual([]);
});

test("a logged-in page: the bundled Cairo font loads with no outside request", async ({ page }) => {
  const outside = await blockOutsideHosts(page);
  await mockOtherApi(page); // "/" is the Dashboard: no real API call with the fake token
  await setFakeSession(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "الرئيسية" })).toBeVisible();

  expectCairo(await readFontState(page, "main h1"));
  expect(outside).toEqual([]);
});
