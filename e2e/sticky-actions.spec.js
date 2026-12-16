// DataTable: the actions column is sticky on the inline-end side (left in RTL).
// At font size كبير (large) and 1280x720, Products and Stock Movements are wider than the screen:
// the row buttons must stay visible and clickable without scrolling, and still after scrolling.
// Real backend + demo data, looking only (an edit form is opened and closed without saving).
import { test, expect, setSession, setFakeSession, isApiUp, apiLogin, API_URL, API_DOWN_MESSAGE } from "./helpers";

const FONT_SIZE_KEY = "ui.fontSize";

function scrollBox(page) {
  return page.locator("main table").first().locator("xpath=..");
}

// Fully inside the viewport (and not clipped by the scroll box) + the topmost element at its center.
async function expectClickable(button) {
  await expect(button).toBeInViewport({ ratio: 1 });
  const onTop = await button.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  expect(onTop, "the button is covered by another element").toBe(true);
}

// The end fade sits just before the sticky column: in RTL the column is on the left and the fade starts at its right edge.
async function expectFadeBeforeStickyColumn(page) {
  const fade = page.locator('main [data-overflow-fade="end"]').first();
  await expect(fade).toBeVisible();
  const fadeBox = await fade.boundingBox();
  const stickyBox = await page.locator("main th[data-sticky-actions]").first().boundingBox();
  expect(Math.abs(fadeBox.x - (stickyBox.x + stickyBox.width))).toBeLessThan(2);
}

async function openAt(page, request, fontSize, path) {
  const session = await apiLogin(request);
  await setSession(page, session.access_token, session.user);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [FONT_SIZE_KEY, fontSize]);
  await page.goto(path);
  await expect(page.locator("main table tbody tr").first()).toBeVisible();
}

async function scrollTable(page, where) {
  await scrollBox(page).evaluate((el, to) => {
    const max = el.scrollWidth - el.clientWidth;
    // RTL: scrollLeft goes negative towards the end (left).
    el.scrollTo({ left: to === "end" ? -max : -max / 2 });
  }, where);
}

test.describe("with backend", () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
  });

  test.describe("large font, 1280x720", () => {
    test.use({ viewport: { width: 1280, height: 720 } });

    test("Products: الوحدات / تعديل / حذف stay visible and clickable before and after scrolling", async ({
      page,
      request,
    }) => {
      await openAt(page, request, "large", "/products");
      const box = scrollBox(page);
      expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth), "the table should overflow here").toBeGreaterThan(0);

      // A DEMO product, not the first row: the first row is the newest product, usually one another test made
      // and deletes while this test runs (its edit form then gets a 404).
      const name = "مياه معدنية 1.5 لتر";
      const row = page.locator("main table tbody tr").filter({ hasText: name });
      await row.scrollIntoViewIfNeeded();
      const edit = page.getByRole("button", { name: `تعديل ${name}` });
      const remove = page.getByRole("button", { name: `حذف ${name}` });
      const units = page.getByRole("button", { name: `وحدات ${name}` });

      for (const where of ["start", "middle", "end"]) {
        if (where !== "start") await scrollTable(page, where);
        for (const button of [units, edit, remove]) await expectClickable(button);
      }
      await scrollTable(page, "middle");
      await expectFadeBeforeStickyColumn(page);

      // A real click works (opens the edit form; closed without saving).
      await edit.click();
      const dialog = page.getByRole("dialog", { name: "تعديل الصنف" });
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });

    test("Stock Movements: كارت الصنف stays visible and clickable before and after scrolling", async ({
      page,
      request,
    }) => {
      await openAt(page, request, "large", "/stock-movements");
      expect(await scrollBox(page).evaluate((el) => el.scrollWidth - el.clientWidth), "the table should overflow here").toBeGreaterThan(0);

      const link = page.locator("main table tbody tr").first().getByRole("link", { name: /^كارت الصنف/ });
      await expectClickable(link);
      await expectFadeBeforeStickyColumn(page);
      for (const where of ["middle", "end"]) {
        await scrollTable(page, where);
        await expectClickable(link);
      }

      await link.click();
      await expect(page).toHaveURL(/\/item-card\?product=.+&inventory=.+/);
    });

    test("Products' units modal: the row buttons are visible and clickable", async ({ page, request }) => {
      await openAt(page, request, "large", "/products");
      await page.getByRole("button", { name: "وحدات مياه معدنية 1.5 لتر" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.locator("table tbody tr")).not.toHaveCount(0);

      await expect(dialog.locator("th[data-sticky-actions]")).toHaveCSS("position", "sticky");
      const edit = dialog.getByRole("button", { name: /^تعديل وحدة/ }).first();
      await expectClickable(edit);
      await expectClickable(dialog.getByRole("button", { name: /^حذف وحدة/ }).first());
    });
  });
});

// Week 4 lists at كبير: the row actions stay on screen and clickable (sticky when the table is wider than the box).
test.describe("with backend: Week 4 lists", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test.beforeEach(async ({ request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
  });

  test("accounts, journal entries, receipt / payment vouchers: the first row's actions are clickable", async ({
    page,
    request,
  }) => {
    await openAt(page, request, "large", "/accounts");
    const cashRow = page.locator("main table tbody tr").filter({ hasText: "الخزنة الرئيسية" }).first();
    await expectClickable(cashRow.getByRole("link", { name: "كشف حساب الخزنة الرئيسية" }));
    await expectClickable(cashRow.getByRole("button", { name: "تعديل الخزنة الرئيسية" }));
    await scrollTable(page, "end");
    await expectClickable(cashRow.getByRole("button", { name: "تعديل الخزنة الرئيسية" }));

    for (const path of ["/journal-entries", "/receipt-vouchers", "/payment-vouchers"]) {
      await page.goto(path);
      const firstRow = page.locator("main table tbody tr").first();
      await expect(firstRow, path).toBeVisible();
      const view = firstRow.getByRole("link", { name: /^عرض / });
      await expectClickable(view);
      await scrollTable(page, "end");
      await expectClickable(view);
    }
    await page.locator("main table tbody tr").first().getByRole("link", { name: /^عرض / }).click();
    await expect(page).toHaveURL(/\/payment-vouchers\/[^/]+$/);
  });

  // Week 5 lists (read only: the modals are opened and closed).
  test("roles and the audit log: the row actions are clickable before and after scrolling", async ({ page, request }) => {
    await openAt(page, request, "large", "/roles");
    const salesRow = page.locator("main table tbody tr").filter({ hasText: "بياع" }).first();
    for (const name of ["تعديل بياع", "حذف بياع"]) {
      await expectClickable(salesRow.getByRole("button", { name }));
    }
    await expectClickable(salesRow.getByRole("link", { name: "السجل — بياع" }));
    await scrollTable(page, "end");
    await expectClickable(salesRow.getByRole("button", { name: "تعديل بياع" }));

    await page.goto("/audit-logs");
    const details = page.locator("main table tbody tr").first().getByRole("button", { name: /^تفاصيل العملية/ });
    await expectClickable(details);
    await scrollTable(page, "end");
    await expectClickable(details);
    await details.click();
    await expect(page.getByRole("dialog", { name: "تفاصيل العملية" })).toBeVisible();
  });

  // Week 6: the only report tables with a row action (كارت الصنف) are the stock value and reorder tabs.
  test("stock reports (value, reorder): كارت الصنف is clickable before and after scrolling", async ({ page, request }) => {
    await openAt(page, request, "large", "/reports/stock");
    const card = page.locator("main table tbody tr").first().getByRole("link", { name: /^كارت الصنف/ });
    await expectClickable(card);
    await scrollTable(page, "end");
    await expectClickable(card);

    const reorderAnswer = page.waitForResponse((res) => new URL(res.url()).pathname === "/reports/reorder");
    await page.getByRole("tab", { name: "حد الطلب" }).click();
    const reorder = (await (await reorderAnswer).json()).data;
    test.skip(reorder.rows.length === 0, "No item at its reorder level (run npm run seed:demo)");
    const reorderCard = page.locator("main table tbody tr").first().getByRole("link", { name: /^كارت الصنف/ });
    await expectClickable(reorderCard);
    await scrollTable(page, "end");
    await expectClickable(reorderCard);
    await reorderCard.click();
    await expect(page).toHaveURL(/\/item-card\?product=/);
  });
});

// Mocked list (fixed data): other tests running in parallel add products with long names, so the
// real Products table may grow a few px wider than the screen at any moment.
test.describe("mocked API", () => {
  const CORS = { "Access-Control-Allow-Origin": "*" };
  const DATES = { createdAt: "2026-11-21T10:00:00.000Z", updatedAt: "2026-11-21T10:00:00.000Z", deletedAt: null };
  const CATEGORY = { id: "cat1", code: "category-000001", name: "منظفات", ...DATES };
  const UNIT = { id: "unit1", code: "unit-000001", name: "قطعة", ...DATES };
  const PRODUCT = {
    id: "p1",
    code: "PRD-000001",
    barcode: "6221234567890",
    name: "صابون سائل",
    categoryId: CATEGORY.id,
    primaryItemUnitId: UNIT.id,
    itemType: "STOCK",
    costingMethod: "WEIGHTED_AVERAGE",
    retailPrice: "65",
    wholesalePrice: "58",
    bulkWholesalePrice: "54",
    reorderLimit: "0",
    hasExpiryDate: false,
    ...DATES,
    category: CATEGORY,
    primaryItemUnit: UNIT,
  };

  test("a table that fits (medium, 1366x768): no line, no fade, same background as the row", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    // Week 9: the page also reads GET /settings (the default rate of a NEW product).
    const lists = {
      "/products": [PRODUCT],
      "/categories": [CATEGORY],
      "/item-unit": [UNIT],
      "/settings": { id: "company", companyName: "", logo: null, defaultTaxPercent: "0" },
    };
    await page.route(
      (url) => url.origin === API_URL && lists[url.pathname] !== undefined,
      (route) => route.fulfill({ headers: CORS, json: { message: "ok", data: lists[new URL(route.request().url()).pathname] } }),
    );
    await setFakeSession(page);
    await page.goto("/products");
    await expect(page.locator("main table tbody tr")).toHaveCount(1);
    expect(await scrollBox(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);

    await expect(page.locator("main [data-overflow-fade]")).toHaveCount(0);
    const header = page.locator("main th[data-sticky-actions]");
    const cell = page.locator("main td[data-sticky-actions]").first();
    for (const sticky of [header, cell]) {
      // No separating line (the ::before is not drawn).
      expect(await sticky.evaluate((el) => getComputedStyle(el, "::before").content)).toBe("none");
    }
    // Same colors as its row / header row.
    const headerRowBg = await page.locator("main thead").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await header.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(headerRowBg);
    // The body cell is OPAQUE (the scrolled columns never show through) and has the row's visible background: the
    // rows are transparent on the table's card, whose color is the theme's surface (prompt 102: not always white).
    const cellBg = await cell.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(cellBg).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
    const rowBg = await page
      .locator("main table tbody tr")
      .first()
      .evaluate((el) => {
        for (let node = el; node; node = node.parentElement) {
          const color = getComputedStyle(node).backgroundColor;
          if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") return color;
        }
        return null;
      });
    expect(cellBg).toBe(rowBg);
    // On hover the sticky cell follows the row's hover color.
    const row = page.locator("main table tbody tr").first();
    await row.locator("td").first().hover();
    const rowHoverBg = await row.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(await cell.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rowHoverBg);
    // The actions column is still the last (left) column, right next to the others.
    const lastBefore = await page.locator("main thead th").nth(-2).boundingBox();
    const actions = await header.boundingBox();
    expect(Math.abs(actions.x + actions.width - lastBefore.x)).toBeLessThan(2);
  });
});
