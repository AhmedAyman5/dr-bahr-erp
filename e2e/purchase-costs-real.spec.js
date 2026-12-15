// Week 10 (Prompt 100), REAL API: مصاريف الشراء (LC) end to end, with week10flow PART 5's numbers on the test's own
// invoice: 12 paste × 20 (240) + 2 electric × 380 (760), posted into the test's own warehouse where paste 28 @ 25 and
// electric 2 @ 400 already were → paste 40 @ 23.5, electric 4 @ 390.
//   1) cash, typed on the SCREEN from the invoice («إضافة مصاريف», the invoice locked): shipping 150 + customs 100 = 250
//      by value → the preview 60.00 / 190.00 = the saved allocations; edited to «بالكمية» (PATCH) → 214.29 / 35.71;
//      back to «بالقيمة» (API); then goods leave (adjustments: paste 40 → 30, electric 4 → 1: 75 % / 25 % still there);
//      posted on the screen → 92.50 on stock (45.00 + 47.50), 157.50 to 5101 (15.00 + 142.50); the item card's
//      «مصاريف شراء» row has no quantity, its value + the new average = the API (paste 30 @ 25, electric 1 @ 437.5); the
//      entry 1104 Dr 92.50 / 5101 Dr 157.50 / acc-1101 Cr 250.00; the invoice cancel is refused with the Arabic text +
//      the link to «مصاريف الشراء»; the cost cancelled on the screen → «إلغاء مصاريف شراء» rows, the entry reversed;
//      then the invoice can be cancelled.
//   2) credit to the permanent e2e supplier (API): its statement shows the posted cost as دائن, then cancelled.
// The test's own branch / warehouse / products (tag in the names), the PERMANENT supplier, documents dated 2001 with
// "e2e-lc-<tag>" in their notes; never a new cash account (acc-1101 = the test branch's cash box). Cleanup: the costs
// (DRAFT deleted, POSTED cancelled) before the invoice (POSTED cancelled), then the stock, products, warehouse, branch.
import {
  test,
  expect,
  setSession,
  allowConsoleErrorOnce,
  isApiUp,
  apiLogin,
  getE2eSupplier,
  deleteByTag,
  deleteProductsByTag,
  randomTag,
  typedDate,
  addDays,
  API_DOWN_MESSAGE,
  API_URL,
  TEST_DOC_DATE,
} from "./helpers";
import { apiClient } from "./oracle-helpers";
import { formatMoney, formatMoney4 } from "../src/utils/format.js";

test.use({ timezoneId: "Africa/Cairo" });

const MAIN_CASH = "acc-1101";
const INVENTORY = "acc-1104";
const COGS = "acc-5101";
const COST_DATE = addDays(TEST_DOC_DATE, 2);

const cents = (text) => Math.round(Number(text) * 100);

// The visible allocation table → [[product name cell, quantity, …the other cells]] (no totals row).
async function allocationRows(page) {
  const table = page
    .locator("main table:visible")
    .filter({ has: page.getByRole("columnheader", { name: "الكمية" }) })
    .filter({ has: page.getByRole("columnheader", { name: "نصيب الصنف" }) });
  await expect(table).toBeVisible();
  return table.locator("tbody tr").evaluateAll((rows) =>
    rows.map((row) => Array.from(row.querySelectorAll("td"), (cell) => cell.textContent.replace(/\s+/g, " ").trim())),
  );
}

// The cells after the product of the allocation row of one product ([] while the table loads).
async function allocationCells(page, name) {
  const row = (await allocationRows(page)).find((cells) => cells[0].includes(name));
  return row ? row.slice(1) : [];
}

test.describe("with backend: purchase costs (Week 10)", () => {
  let tag;
  let session;
  let api;
  let supplier;
  let branch;
  let warehouse;
  let piece;
  let invoice;
  const products = {};

  const tagText = () => `e2e-lc-${tag}`;

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    api = apiClient(request, session.access_token);
    supplier = await getE2eSupplier(request, session.access_token);
    branch = await api.post("/branch", { name: `فرع مصاريف الشراء ${tag}` });
    warehouse = await api.post(`/inventory/branch/${branch.id}`, { name: `مخزن مصاريف الشراء ${tag}`, address: "عنوان" });
    piece = await api.post("/item-unit", { name: `قطعة مصاريف ${tag}` });
    const category = await api.post("/categories", { name: `تصنيف مصاريف الشراء ${tag}` });
    for (const [key, name, price] of [
      ["paste", "معجون مصاريف", 35],
      ["electric", "كهربائية مصاريف", 650],
    ]) {
      products[key] = await api.post("/products", {
        name: `${name} ${tag}`,
        categoryId: category.id,
        primaryItemUnitId: piece.id,
        retailPrice: price,
        wholesalePrice: price,
        bulkWholesalePrice: price,
      });
    }
    await api.post(`/product-inventory/inventory/${warehouse.id}`, { productId: products.paste.id, quantity: 28, costPrice: 25 });
    await api.post(`/product-inventory/inventory/${warehouse.id}`, { productId: products.electric.id, quantity: 2, costPrice: 400 });
    const draft = await api.post("/purchase-invoices", {
      invoiceDate: TEST_DOC_DATE,
      paymentType: "CASH",
      supplierId: supplier.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: 0,
      notes: `${tagText()} فاتورة`,
      lines: [
        { productId: products.paste.id, itemUnitId: piece.id, quantity: 12, unitCost: 20, taxPercent: 0 },
        { productId: products.electric.id, itemUnitId: piece.id, quantity: 2, unitCost: 380, taxPercent: 0 },
      ],
    });
    invoice = await api.post(`/purchase-invoices/${draft.id}/post`);
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!tag || !api) return;
    const token = session.access_token;
    if (invoice) {
      const costs = (await api.get(`/purchase-costs?purchaseInvoiceId=${invoice.id}&pageSize=100`)).items;
      for (const cost of costs) {
        if (cost.status === "POSTED") await api.tryCall("POST", `/purchase-costs/${cost.id}/cancel`);
        if (cost.status === "DRAFT") await api.tryCall("DELETE", `/purchase-costs/${cost.id}`);
      }
      const current = await api.get(`/purchase-invoices/${invoice.id}`);
      if (current.status === "POSTED") {
        // The test took goods out: put them back so the invoice cancel can take its own quantities out again.
        for (const row of await api.get(`/product-inventory/inventory/${warehouse.id}`)) {
          const need = row.productId === products.paste.id ? 40 : 4;
          if (Number(row.quantity) < need) {
            await api.patch(`/product-inventory/${row.id}`, { quantity: need, reason: `${tagText()} رجوع` });
          }
        }
        await api.tryCall("POST", `/purchase-invoices/${invoice.id}/cancel`);
      }
      invoice = undefined;
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  // Takes goods out by a stock adjustment (تسوية): the balance becomes `quantity`.
  async function adjustTo(productKey, quantity) {
    const rows = await api.get(`/product-inventory/inventory/${warehouse.id}`);
    const row = rows.find((item) => item.productId === products[productKey].id);
    await api.patch(`/product-inventory/${row.id}`, { quantity, reason: `${tagText()} بيع` });
  }

  async function itemCard(productKey) {
    return api.get(`/stock-movements/item-card?productId=${products[productKey].id}&warehouseId=${warehouse.id}`);
  }

  async function entryLines(code) {
    const entries = (await api.get(`/journal-entries?sourceType=LC&sourceCode=${code}&pageSize=10`)).items;
    const lines = [];
    for (const item of entries) {
      const entry = await api.get(`/journal-entries/${item.id}`);
      lines.push(...entry.lines.map((line) => ({ account: line.accountId, net: cents(line.debit) - cents(line.credit) })));
    }
    return { count: entries.length, lines };
  }

  const netOf = (lines, account) => lines.filter((line) => line.account === account).reduce((sum, line) => sum + line.net, 0);

  test("cash by value = the preview, by quantity, post (75 % / 25 %), item card + entry, invoice cancel refused, cancel", async ({
    page,
  }) => {
    test.setTimeout(180_000);

    // 1) From the invoice: «إضافة مصاريف» opens the form with the invoice locked.
    await page.goto(`/purchase-invoices/${invoice.id}`);
    const section = page.locator("#purchase-costs");
    await expect(section.getByText("مفيش مصاريف شراء على الفاتورة دي")).toBeVisible();
    await section.getByRole("link", { name: "إضافة مصاريف" }).click();
    await expect(page).toHaveURL(new RegExp(`/purchase-costs/new\\?invoice=${invoice.id}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("مصاريف شراء جديدة");
    await expect(page.getByRole("combobox", { name: /فاتورة الشراء/ })).toHaveCount(0);
    await expect(page.locator("main")).toContainText(invoice.code);

    await page.getByLabel(/^التاريخ\*?$/).fill(typedDate(COST_DATE));
    await page.getByRole("radio", { name: /بالقيمة/ }).check();
    await page.getByRole("radio", { name: /نقدي/ }).check();
    await page.getByLabel(/^اتدفع من/).selectOption(MAIN_CASH);
    await page.getByLabel("النوع — البند 1").selectOption("SHIPPING");
    await page.getByLabel("المبلغ — البند 1").fill("150");
    await page.getByRole("button", { name: "إضافة بند" }).click();
    await page.getByLabel("النوع — البند 2").selectOption("CUSTOMS");
    await page.getByLabel("المبلغ — البند 2").fill("100");
    await page.getByLabel("ملاحظات").fill(`${tagText()} شحن وجمارك`);

    // The live preview (the invoice line ids decide the order; compare by product).
    await expect.poll(() => allocationCells(page, products.paste.name)).toEqual(["12", "60.00"]);
    await expect.poll(() => allocationCells(page, products.electric.name)).toEqual(["2", "190.00"]);

    const created = page.waitForResponse((res) => res.url() === `${API_URL}/purchase-costs` && res.request().method() === "POST");
    await page.getByRole("button", { name: "حفظ" }).click();
    const createResponse = await created;
    const sent = createResponse.request().postDataJSON();
    expect(sent.cashAccountId).toBe(MAIN_CASH);
    expect("supplierId" in sent).toBe(false);
    expect(sent).not.toHaveProperty("totalAmount");
    const draft = (await createResponse.json()).data;
    await expect(page).toHaveURL(new RegExp(`/purchase-costs/${draft.id}$`));
    expect(Number(draft.totalAmount)).toBe(250);
    const savedByProduct = Object.fromEntries(draft.allocations.map((row) => [row.product.id, row.landedCost]));
    expect(Number(savedByProduct[products.paste.id])).toBe(60);
    expect(Number(savedByProduct[products.electric.id])).toBe(190);
    await expect
      .poll(() => allocationCells(page, products.paste.name))
      .toEqual(["12", formatMoney(savedByProduct[products.paste.id])]);

    // 2) Edit → «بالكمية» (PATCH with the full lines): 250 × 12 / 14 = 214.29, the last takes 35.71.
    await page.getByRole("link", { name: "تعديل" }).click();
    await page.getByRole("radio", { name: /بالكمية/ }).check();
    const edited = page.waitForResponse(
      (res) => res.url() === `${API_URL}/purchase-costs/${draft.id}` && res.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "حفظ" }).click();
    const patchResponse = await edited;
    const patchBody = patchResponse.request().postDataJSON();
    expect(patchBody.allocationMethod).toBe("QUANTITY");
    expect(patchBody.lines).toHaveLength(2);
    await expect(page).toHaveURL(new RegExp(`/purchase-costs/${draft.id}$`));
    await expect.poll(() => allocationCells(page, products.paste.name)).toEqual(["12", "214.29"]);
    await expect.poll(() => allocationCells(page, products.electric.name)).toEqual(["2", "35.71"]);

    // Back to by value (API), then goods leave before the post: paste 40 → 30, electric 4 → 1.
    await api.patch(`/purchase-costs/${draft.id}`, { allocationMethod: "VALUE" });
    await adjustTo("paste", 30);
    await adjustTo("electric", 1);

    // 3) Post on the screen.
    await page.reload();
    await page.getByRole("button", { name: "ترحيل" }).click();
    const postDialog = page.getByRole("dialog", { name: "ترحيل مصاريف الشراء" });
    await expect(postDialog).toContainText("الترحيل هيغيّر متوسط تكلفة أصناف الفاتورة");
    const posted = page.waitForResponse((res) => res.url() === `${API_URL}/purchase-costs/${draft.id}/post`);
    await postDialog.getByRole("button", { name: "ترحيل المصاريف" }).click();
    const postedCost = (await (await posted).json()).data;
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مُرحّل");
    const postedBy = Object.fromEntries(postedCost.allocations.map((row) => [row.product.id, row]));
    expect(Number(postedBy[products.paste.id].landedCost)).toBe(60);
    expect(Number(postedBy[products.paste.id].stockCost)).toBe(45);
    expect(Number(postedBy[products.paste.id].cogsCost)).toBe(15);
    expect(Number(postedBy[products.paste.id].onHandShare)).toBe(0.75);
    expect(Number(postedBy[products.electric.id].stockCost)).toBe(47.5);
    expect(Number(postedBy[products.electric.id].cogsCost)).toBe(142.5);
    expect(Number(postedBy[products.electric.id].onHandShare)).toBe(0.25);
    await expect.poll(() => allocationCells(page, products.paste.name)).toEqual(["12", "60.00", "75%", "45.00", "15.00"]);
    await expect.poll(() => allocationCells(page, products.electric.name)).toEqual(["2", "190.00", "25%", "47.50", "142.50"]);
    await expect(page.locator("main")).toContainText("من إجمالي 250.00: 92.50 على المخزون، 157.50 على تكلفة المبيعات");
    await expect(page.getByRole("link", { name: "عرض القيد" })).toBeVisible();

    // The item card: the «مصاريف شراء» row = the API (no quantity, its value, the new average).
    const card = await itemCard("paste");
    const landed = card.movements.find((row) => row.type === "LANDED_COST");
    expect(Number(landed.quantity)).toBe(0);
    expect(Number(landed.totalCost)).toBe(45);
    expect(Number(landed.avgCostAfter)).toBe(25);
    expect(Number(card.avgCost)).toBe(25);
    expect(Number((await itemCard("electric")).avgCost)).toBe(437.5);
    await page.goto(`/item-card?product=${products.paste.id}&inventory=${warehouse.id}`);
    const landedRow = page.locator("main table:visible tbody tr").filter({ hasText: "مصاريف شراء" });
    await expect(landedRow).toHaveCount(1);
    const cells = await landedRow.locator("td").allTextContents();
    expect(cells[3].trim()).toBe(""); // وارد
    expect(cells[4].trim()).toBe(""); // منصرف
    expect(cells[6]).toContain("القيمة");
    expect(cells[6]).toContain("+45.00");
    expect(cells[6]).toContain(formatMoney4(landed.avgCostAfter));
    await expect(landedRow.getByRole("link", { name: postedCost.code })).toHaveAttribute("href", `/purchase-costs/${draft.id}`);

    // The entry: 1104 Dr 92.50, 5101 Dr 157.50, the cash box Cr 250.00.
    const entry = await entryLines(postedCost.code);
    expect(entry.count).toBe(1);
    expect(netOf(entry.lines, INVENTORY)).toBe(9250);
    expect(netOf(entry.lines, COGS)).toBe(15750);
    expect(netOf(entry.lines, MAIN_CASH)).toBe(-25000);

    // 4) The invoice cancel is refused while the cost is POSTED: the Arabic text + the link to the section.
    await page.goto(`/purchase-invoices/${invoice.id}`);
    await expect(page.locator("#purchase-costs").getByRole("link", { name: postedCost.code })).toBeVisible();
    await page.getByRole("button", { name: "إلغاء الفاتورة" }).click();
    allowConsoleErrorOnce(page, /status of 400/);
    const refused = page.waitForResponse((res) => res.url() === `${API_URL}/purchase-invoices/${invoice.id}/cancel`);
    await page.getByRole("dialog").getByRole("button", { name: "إلغاء الفاتورة" }).click();
    expect((await refused).status()).toBe(400);
    const alert = page.getByRole("alert").filter({ hasText: "الفاتورة عليها مصاريف شراء مرحّلة: الغيها الأول" });
    await expect(alert).toBeVisible();
    await alert.getByRole("button", { name: "عرض مصاريف الشراء" }).click();
    await expect(page.locator("#purchase-costs")).toBeInViewport();

    // 5) Cancel the cost on the screen: «إلغاء مصاريف شراء» takes off what is still there, the entry is reversed.
    await page.locator("#purchase-costs").getByRole("link", { name: postedCost.code }).click();
    await page.getByRole("button", { name: "إلغاء المصاريف" }).click();
    const cancelDialog = page.getByRole("dialog");
    await expect(cancelDialog).toContainText("الإلغاء هيشيل من المتوسط اللي لسه في المخزن ويعكس القيد");
    await cancelDialog.getByRole("button", { name: "إلغاء المصاريف" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("ملغي");
    await expect(page.getByRole("link", { name: "عرض القيود" })).toBeVisible();
    const cancelled = (await itemCard("paste")).movements.find((row) => row.type === "LANDED_COST_CANCEL");
    expect(Number(cancelled.quantity)).toBe(0);
    expect(Number(cancelled.totalCost)).toBe(-45);
    expect(Number(cancelled.avgCostAfter)).toBe(23.5);
    const reversed = await entryLines(postedCost.code);
    expect(reversed.count).toBe(2);
    for (const account of [INVENTORY, COGS, MAIN_CASH]) expect(netOf(reversed.lines, account)).toBe(0);

    // 6) Now the invoice can be cancelled (the goods put back first: the test took some out).
    await adjustTo("paste", 40);
    await adjustTo("electric", 4);
    const done = await api.post(`/purchase-invoices/${invoice.id}/cancel`);
    expect(done.status).toBe("CANCELLED");
  });

  test("credit to the permanent supplier: his statement shows it, then cancelled", async ({ page }) => {
    test.setTimeout(120_000);
    const draft = await api.post("/purchase-costs", {
      costDate: COST_DATE,
      purchaseInvoiceId: invoice.id,
      allocationMethod: "VALUE",
      supplierId: supplier.id,
      notes: `${tagText()} آجل`,
      lines: [{ type: "CLEARANCE", amount: 80 }],
    });
    const posted = await api.post(`/purchase-costs/${draft.id}/post`);
    const statement = await api.get(`/supplier/${supplier.id}/statement?dateFrom=${COST_DATE}&dateTo=${COST_DATE}`);
    const lines = statement.lines.filter((line) => line.sourceId === draft.id);
    expect(lines.reduce((sum, line) => sum + cents(line.credit) - cents(line.debit), 0)).toBe(8000);

    // The list: «المدفوع» = «آجل: <المورد>», filtered by «المدفوع له».
    await page.goto(`/purchase-costs?invoice=${invoice.id}`);
    const row = page.locator("main table:visible tbody tr").filter({ hasText: posted.code });
    await expect(row).toContainText(`آجل: ${supplier.name}`);
    await expect(row).toContainText("80.00");
    await expect(page.getByRole("combobox", { name: "المدفوع له" })).toBeVisible();

    // His statement screen lists the cost.
    await page.goto(`/suppliers/${supplier.id}/statement?dateFrom=${COST_DATE}&dateTo=${COST_DATE}`);
    await expect(page.locator("main table:visible tbody tr").filter({ hasText: posted.code })).toHaveCount(1);

    const cancelled = await api.post(`/purchase-costs/${draft.id}/cancel`);
    expect(cancelled.status).toBe("CANCELLED");
    const after = await api.get(`/supplier/${supplier.id}/statement?dateFrom=${COST_DATE}&dateTo=${COST_DATE}`);
    const net = after.lines
      .filter((line) => line.sourceId === draft.id)
      .reduce((sum, line) => sum + cents(line.credit) - cents(line.debit), 0);
    expect(net).toBe(0);
  });
});
