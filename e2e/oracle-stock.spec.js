// MONEY ORACLE 4 (prompt 73): a stock transfer (2 cartons × 4 = 8 pieces) and a stock count with a shortage, every
// number computed by the TEST from the docs (e2e/oracle-math.js):
//   doc/week3/stock-transfers.txt (unitCost = the source average, totalCost = Σ round2(base × unitCost), the
//   destination's average recomputed like a purchase; cancel: back into the source at the SAME cost, out of the
//   destination at its CURRENT average), doc/week3/stock-counts.txt (difference = counted − balance at posting, at the
//   average; movement totalCost 2 decimals), week4flow §9 (ST: 1104 Dr to / 1104 Cr from; SC shortage: 5102 Dr / 1104
//   Cr; a cancel's 1104 lines = the cancel movements + ONE 5102 line).
// Real API, the test's own branch / two warehouses / product, dated 2001, "e2e-or-<tag>" notes. The transfer is
// cancelled at the end; the POSTED count stays (no cancel, an allowed leftover).
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  deleteByTag,
  deleteProductsByTag,
  randomTag,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
} from "./helpers";
import { apiClient, infoValue } from "./oracle-helpers";
import { add, createLedgerLog, d, mul, mulDiv, neg, r2, same, s4, sub } from "./oracle-math";
import { formatMoney, formatMoney4 } from "../src/utils/format.js";

test.use({ timezoneId: "Africa/Cairo" });

const OPENING = { from: { quantity: "30", cost: "5.5555" }, to: { quantity: "10", cost: "6.1" } };
const TRANSFER = { cartons: "2", factor: "4" };
const COUNTED = "15";

function averageAfterIn(state, quantity, cost) {
  const value = add(mul(state.quantity, state.avg), mul(quantity, cost));
  return { quantity: add(state.quantity, quantity), avg: mulDiv(value, "1", add(state.quantity, quantity), 4) };
}

test.describe("with backend: stock transfer + count = the oracle", () => {
  let tag;
  let session;
  let api;
  let branch;
  const warehouses = {};
  let product;
  let units;

  const tagText = () => `e2e-or-${tag}`;

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    api = apiClient(request, session.access_token);
    branch = await api.post("/branch", { name: `فرع أوراكل مخزن ${tag}` });
    warehouses.from = await api.post(`/inventory/branch/${branch.id}`, { name: `مخزن أوراكل من ${tag}`, address: "عنوان" });
    warehouses.to = await api.post(`/inventory/branch/${branch.id}`, { name: `مخزن أوراكل إلى ${tag}`, address: "عنوان" });
    units = {
      piece: await api.post("/item-unit", { name: `قطعة أوراكل مخزن ${tag}` }),
      carton: await api.post("/item-unit", { name: `كرتونة أوراكل مخزن ${tag}` }),
    };
    const category = await api.post("/categories", { name: `تصنيف أوراكل مخزن ${tag}` });
    product = await api.post("/products", {
      name: `صنف أوراكل مخزن ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: units.piece.id,
      retailPrice: 9,
      wholesalePrice: 8,
      bulkWholesalePrice: 7,
    });
    await api.post(`/products/${product.id}/units`, { itemUnitId: units.carton.id, factor: Number(TRANSFER.factor) });
    for (const key of ["from", "to"]) {
      await api.post(`/product-inventory/inventory/${warehouses[key].id}`, {
        productId: product.id,
        quantity: Number(OPENING[key].quantity),
        costPrice: Number(OPENING[key].cost),
      });
    }
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!tag || !api) return;
    for (const transfer of (await api.get(`/stock-transfers?search=${encodeURIComponent(tagText())}&pageSize=100`)).items) {
      if (transfer.status === "POSTED") await api.tryCall("POST", `/stock-transfers/${transfer.id}/cancel`);
      if (transfer.status === "DRAFT") await api.tryCall("DELETE", `/stock-transfers/${transfer.id}`);
    }
    for (const count of (await api.get(`/stock-counts?warehouseId=${warehouses.to.id}&pageSize=100`)).items) {
      if (count.status === "DRAFT") await api.tryCall("DELETE", `/stock-counts/${count.id}`);
    }
    for (const unit of (await api.get(`/products/${product.id}/units`)) ?? []) {
      if (unit.id) await api.tryCall("DELETE", `/product-units/${unit.id}`);
    }
    await deleteProductsByTag(request, session.access_token, tag);
    await deleteByTag(request, session.access_token, "/categories", tag);
    await deleteByTag(request, session.access_token, "/item-unit", tag);
    await deleteByTag(request, session.access_token, "/inventory", tag);
    await deleteByTag(request, session.access_token, "/branch", tag);
    tag = undefined;
  });

  async function stockIn(key) {
    const row = (await api.get(`/product-inventory/inventory/${warehouses[key].id}`)).find((item) => item.productId === product.id);
    return { quantity: row.quantity, avg: row.costPrice };
  }

  async function entryLines(sourceType, code, reversal = false) {
    const { items } = await api.get(`/journal-entries?sourceType=${sourceType}&sourceCode=${code}&pageSize=10`);
    const entry = items.find((item) => Boolean(item.isReversal) === reversal);
    return (await api.get(`/journal-entries/${entry.id}`)).lines;
  }

  // Dr − Cr of one account (+ one warehouse) in an entry.
  const net = (lines, code, warehouseId) =>
    lines
      .filter((line) => line.account.code === code && (!warehouseId || line.warehouseId === warehouseId))
      .reduce((sum, line) => add(sum, sub(line.debit, line.credit)), 0n);

  test("transfer 8 pieces at the source average, destination average recomputed; count −3 at the average → 5102; transfer cancel", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const log = createLedgerLog("stock transfer + count");
    const compare = (label, oracle, apiValue) => {
      log.add(label, oracle, apiValue);
      expect(same(apiValue, oracle), `${label}: oracle ${s4(oracle)} / API ${apiValue}`).toBe(true);
    };
    const state = {
      from: { quantity: d(OPENING.from.quantity), avg: d(OPENING.from.cost) },
      to: { quantity: d(OPENING.to.quantity), avg: d(OPENING.to.cost) },
    };

    // ---- oracle: the transfer ----
    const pieces = mul(TRANSFER.cartons, TRANSFER.factor);
    const unitCost = state.from.avg;
    const transferValue = r2(mul(pieces, unitCost));
    const afterTransfer = {
      from: { quantity: sub(state.from.quantity, pieces), avg: state.from.avg },
      to: averageAfterIn(state.to, pieces, unitCost),
    };

    const draft = await api.post("/stock-transfers", {
      transferDate: TEST_DOC_DATE,
      fromWarehouseId: warehouses.from.id,
      toWarehouseId: warehouses.to.id,
      notes: `${tagText()} تحويل الأوراكل`,
      lines: [{ productId: product.id, itemUnitId: units.carton.id, quantity: Number(TRANSFER.cartons) }],
    });
    await api.post(`/stock-transfers/${draft.id}/post`);
    const transfer = await api.get(`/stock-transfers/${draft.id}`);
    compare("ST line unitCost (source average)", unitCost, transfer.lines[0].unitCost);
    compare("ST totalCost (قيمة التحويل)", transferValue, transfer.totalCost);
    for (const key of ["from", "to"]) {
      const row = await stockIn(key);
      compare(`stock ${key} quantity after ST`, afterTransfer[key].quantity, row.quantity);
      compare(`stock ${key} average after ST`, afterTransfer[key].avg, row.avg);
    }
    const stLines = await entryLines("ST", transfer.code);
    compare("ST entry 1104 Dr (to)", transferValue, net(stLines, "1104", warehouses.to.id));
    compare("ST entry 1104 Cr (from)", neg(transferValue), net(stLines, "1104", warehouses.from.id));

    await page.goto(`/stock-transfers/${transfer.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(transfer.code) })).toBeVisible();
    const shownValue = await infoValue(page, "قيمة التحويل");
    expect(shownValue).toBe(formatMoney(transfer.totalCost));
    log.rows.find((row) => row[0] === "ST totalCost (قيمة التحويل)")[3] = shownValue;

    // ---- oracle: the count on the destination (18 in the system, 15 counted) ----
    const systemQuantity = afterTransfer.to.quantity;
    const difference = sub(COUNTED, systemQuantity);
    const countValue = r2(mul(difference, afterTransfer.to.avg));
    const opened = await api.post("/stock-counts", {
      countDate: TEST_DOC_DATE,
      warehouseId: warehouses.to.id,
      notes: `${tagText()} جرد الأوراكل`,
    });
    const line = opened.lines.find((item) => item.productId === product.id);
    compare("SC systemQuantity", systemQuantity, line.systemQuantity);
    await api.patch(`/stock-counts/${opened.id}/lines`, { lines: [{ lineId: line.id, countedQuantity: Number(COUNTED) }] });
    const count = await api.post(`/stock-counts/${opened.id}/post`);
    const postedLine = count.lines.find((item) => item.productId === product.id);
    compare("SC difference", difference, postedLine.difference);
    compare("SC unitCost (the average at posting)", afterTransfer.to.avg, postedLine.unitCost);
    const { items: movements } = await api.get(
      `/stock-movements?productId=${product.id}&warehouseId=${warehouses.to.id}&pageSize=100`,
    );
    compare("SC movement totalCost", countValue, movements.find((item) => item.sourceCode === count.code).totalCost);
    const afterCount = await stockIn("to");
    compare("stock to quantity after SC", d(COUNTED), afterCount.quantity);
    compare("stock to average after SC (unchanged)", afterTransfer.to.avg, afterCount.avg);
    const scLines = await entryLines("SC", count.code);
    compare("SC entry 5102 Dr (shortage)", neg(countValue), net(scLines, "5102"));
    compare("SC entry 1104 Cr", countValue, net(scLines, "1104", warehouses.to.id));

    await page.goto(`/stock-counts/${count.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(count.code) })).toBeVisible();
    const resultRow = page.locator("main table:visible tbody tr").filter({ hasText: product.name });
    await expect(resultRow).toContainText(formatMoney4(postedLine.unitCost));
    await expect(resultRow).toContainText("عجز 3"); // DifferenceText: a shortage = «عجز» + the pieces
    log.rows.find((row) => row[0] === "SC unitCost (the average at posting)")[3] = formatMoney4(postedLine.unitCost);

    // ---- cancel the transfer: back into the source at the SAME cost, out of the destination at its average ----
    await api.post(`/stock-transfers/${transfer.id}/cancel`);
    const outOfDestination = r2(mul(pieces, afterTransfer.to.avg));
    const reversal = await entryLines("ST", transfer.code, true);
    compare("ST reversal 1104 Dr (from, same cost)", transferValue, net(reversal, "1104", warehouses.from.id));
    compare("ST reversal 1104 Cr (to, current average)", neg(outOfDestination), net(reversal, "1104", warehouses.to.id));
    compare("ST reversal 5102 (فرق تكلفة إلغاء)", sub(outOfDestination, transferValue), net(reversal, "5102"));
    const back = averageAfterIn(afterTransfer.from, pieces, unitCost);
    const fromAfter = await stockIn("from");
    compare("stock from after ST cancel", back.quantity, fromAfter.quantity);
    compare("stock from average after ST cancel", back.avg, fromAfter.avg);
    const toAfter = await stockIn("to");
    compare("stock to after ST cancel", sub(COUNTED, pieces), toAfter.quantity);
    compare("stock to average after ST cancel (unchanged)", afterTransfer.to.avg, toAfter.avg);
    log.print();
  });
});
