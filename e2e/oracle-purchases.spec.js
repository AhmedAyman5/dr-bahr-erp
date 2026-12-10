// MONEY ORACLE 1 (prompt 73): a purchase invoice + a partial purchase return, every number computed by the TEST from
// the doc formulas (e2e/oracle-math.js, exact decimals, half up), then compared with the API and with the screen.
//   doc/week2/00-overview.txt "Totals are computed by the server" + week2flow §9 (line 4 decimals, document 2, the
//   stock cost of one piece, the moving average, a return's price = lineTotal / quantity and its discount share),
//   doc/week2/stock.txt (movement totalCost = quantity × unitCost, 2 decimals), week4flow §9 (the PI / PR entries).
// Real API (skipped when down), the PERMANENT supplier (a supplier with a PI can never be deleted), the test's own
// branch / warehouse / products, documents dated 2001 (TEST_DOC_DATE) with "e2e-<tag>" in the notes. What it posts it
// cancels (the return first), and the oracle checks the cancels too: the supplier back where he was, the stock back.
// RACE: other specs post on the permanent supplier at the same moment, so the balance is checked through the
// supplier's statement lines of THIS document (sourceId) + "GET balance = statement closing" read in one step.
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  getE2eSupplier,
  deleteByTag,
  deleteProductsByTag,
  randomTag,
  addDays,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
} from "./helpers";
import { apiClient, linesOf, screenTotals, totalsRow } from "./oracle-helpers";
import { add, createLedgerLog, d, mul, mulDiv, neg, r2, r4, same, s2, s4, sub } from "./oracle-math";
import { formatMoney } from "../src/utils/format.js";

test.use({ timezoneId: "Africa/Cairo" });

// The invoice of the oracle (chosen so the rounding is on an edge: 277.47225 → 277.4723 half up).
const A_OPENING = { quantity: "50", cost: "9.8765" };
const INVOICE = {
  discountPercent: "3.5",
  taxPercent: "14",
  paid: "100.25",
  // A: 3 cartons (× 12) × 99.99, 7.5 % line discount · B: 7 pieces × 13.3333, 1.11 fixed line discount.
  lines: [
    { key: "A", unit: "carton", factor: "12", quantity: "3", price: "99.99", discountPercent: "7.5", discountValue: "0" },
    { key: "B", unit: "piece", factor: "1", quantity: "7", price: "13.3333", discountPercent: "0", discountValue: "1.11" },
  ],
};
const RETURN = { refund: "20", quantities: { A: "1", B: "3" } };

// ---- the oracle (doc formulas only) ----

// One line: qty × price − its discount (a percent of the gross, or the fixed value), 4 decimals.
function lineTotal(line) {
  const gross = mul(line.quantity, line.price);
  const discount = d(line.discountPercent) > 0n ? mulDiv(gross, line.discountPercent, "100", 8) : d(line.discountValue);
  return r4(sub(gross, discount));
}

// Header totals from the line totals (week2flow §9): discount (percent wins) → tax on the amount after it → net.
function documentTotals(lineTotals, { discountPercent = "0", discountValue = "0", taxPercent }) {
  const subTotal = r2(add(...lineTotals));
  const discount = d(discountPercent) > 0n ? r2(mulDiv(subTotal, discountPercent, "100", 8)) : r2(discountValue);
  const tax = r2(mulDiv(sub(subTotal, discount), taxPercent, "100", 8));
  return { subTotal, discount, tax, net: add(sub(subTotal, discount), tax) };
}

// The piece's stock cost on post: lineTotal × (1 − discount / subTotal) × rate / baseQuantity, 4 decimals (one
// rational, then rounded once).
function stockUnitCost(total, totals, baseQuantity) {
  return mulDiv(total, sub(totals.subTotal, totals.discount), mul(totals.subTotal, baseQuantity), 4);
}

// The moving average after a stock IN (4 decimals): (oldQty × oldAvg + inQty × inCost) / (oldQty + inQty).
function averageAfterIn(state, quantity, cost) {
  const value = add(mul(state.quantity, state.avg), mul(quantity, cost));
  return { quantity: add(state.quantity, quantity), avg: mulDiv(value, "1", add(state.quantity, quantity), 4) };
}

test.describe("with backend: purchase invoice + return = the oracle", () => {
  let tag;
  let session;
  let api;
  let supplier;
  let branch;
  let warehouse;
  const products = {};
  const units = {};

  const tagText = () => `e2e-or-${tag}`;

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    api = apiClient(request, session.access_token);
    supplier = await getE2eSupplier(request, session.access_token);
    branch = await api.post("/branch", { name: `فرع أوراكل شراء ${tag}` });
    warehouse = await api.post(`/inventory/branch/${branch.id}`, { name: `مخزن أوراكل شراء ${tag}`, address: "عنوان" });
    units.piece = await api.post("/item-unit", { name: `قطعة أوراكل ${tag}` });
    units.carton = await api.post("/item-unit", { name: `كرتونة أوراكل ${tag}` });
    const category = await api.post("/categories", { name: `تصنيف أوراكل شراء ${tag}` });
    for (const key of ["A", "B"]) {
      products[key] = await api.post("/products", {
        name: `صنف أوراكل ${key} ${tag}`,
        categoryId: category.id,
        primaryItemUnitId: units.piece.id,
        retailPrice: 20,
        wholesalePrice: 18,
        bulkWholesalePrice: 16,
      });
    }
    await api.post(`/products/${products.A.id}/units`, { itemUnitId: units.carton.id, factor: 12 });
    await api.post(`/product-inventory/inventory/${warehouse.id}`, {
      productId: products.A.id,
      quantity: Number(A_OPENING.quantity),
      costPrice: Number(A_OPENING.cost),
    });
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!tag || !api) return;
    const token = session.access_token;
    const invoices = (await api.get(`/purchase-invoices?search=${encodeURIComponent(tagText())}&pageSize=100`)).items;
    for (const invoice of invoices) {
      for (const item of (await api.get(`/purchase-returns?purchaseInvoiceId=${invoice.id}&pageSize=100`)).items) {
        if (item.status === "POSTED") await api.tryCall("POST", `/purchase-returns/${item.id}/cancel`);
        if (item.status === "DRAFT") await api.tryCall("DELETE", `/purchase-returns/${item.id}`);
      }
    }
    for (const invoice of invoices) {
      if (invoice.status === "POSTED") await api.tryCall("POST", `/purchase-invoices/${invoice.id}/cancel`);
      if (invoice.status === "DRAFT") await api.tryCall("DELETE", `/purchase-invoices/${invoice.id}`);
    }
    for (const unit of (await api.get(`/products/${products.A.id}/units`)) ?? []) {
      if (unit.id) await api.tryCall("DELETE", `/product-units/${unit.id}`);
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  // The stock row of a product in the test's warehouse: { quantity, avg } (API strings).
  async function stockOf(productId) {
    const rows = await api.get(`/product-inventory/inventory/${warehouse.id}`);
    const row = rows.find((item) => item.productId === productId);
    return row ? { quantity: row.quantity, avg: row.costPrice } : { quantity: "0", avg: "0" };
  }

  // The movements of one document (sourceCode) for a product, newest first in the API.
  async function movementsOf(productId, code) {
    const { items } = await api.get(`/stock-movements?productId=${productId}&warehouseId=${warehouse.id}&pageSize=100`);
    return items.filter((item) => item.sourceCode === code);
  }

  // The automatic entry of a document (+ its reversal when cancelled): lines { account code, debit, credit }.
  async function entryLines(sourceType, code) {
    const { items } = await api.get(`/journal-entries?sourceType=${sourceType}&sourceCode=${code}&pageSize=100`);
    const original = items.find((entry) => !entry.isReversal);
    const entry = await api.get(`/journal-entries/${original.id}`);
    return entry.lines.map((line) => ({ account: line.account.code, debit: line.debit, credit: line.credit, supplierId: line.supplierId }));
  }

  // Σ debit − Σ credit of one account in an entry's lines.
  function net(lines, account) {
    return lines.filter((line) => line.account === account).reduce((sum, line) => add(sum, sub(line.debit, line.credit)), 0n);
  }

  // The supplier's lines of one document in his statement on that date (+ GET balance = statement closing, together).
  async function supplierEffect(documentId, day) {
    const statement = await api.get(`/supplier/${supplier.id}/statement?dateFrom=${day}&dateTo=${day}`);
    const lines = linesOf(statement, documentId);
    // supplier + = دائن: the balance moves by credit − debit.
    return lines.reduce((sum, line) => add(sum, sub(line.credit, line.debit)), 0n);
  }

  async function expectBalanceMatchesStatement() {
    await expect(async () => {
      const [row, statement] = await Promise.all([api.get(`/supplier/${supplier.id}`), api.get(`/supplier/${supplier.id}/statement`)]);
      expect(same(row.balance, statement.closingBalance), `balance ${row.balance} = closing ${statement.closingBalance}`).toBe(true);
    }).toPass({ intervals: [500, 1000, 2000], timeout: 15_000 });
  }

  test("PI: line % + fixed discounts, 3.5 % header, 14 % tax, partly paid; PR of part: totals, stock, average, entries, balance", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const log = createLedgerLog("purchase invoice + return");
    const invoiceDay = TEST_DOC_DATE;
    const returnDay = addDays(TEST_DOC_DATE, 5);

    // ---- oracle: the invoice ----
    const lineTotals = INVOICE.lines.map(lineTotal);
    const totals = documentTotals(lineTotals, INVOICE);
    const remaining = sub(totals.net, INVOICE.paid);
    const baseQuantities = INVOICE.lines.map((line) => mul(line.quantity, line.factor));
    const unitCosts = INVOICE.lines.map((_, index) => stockUnitCost(lineTotals[index], totals, baseQuantities[index]));
    const movementTotals = unitCosts.map((cost, index) => r2(mul(baseQuantities[index], cost)));
    const state = { A: { quantity: d(A_OPENING.quantity), avg: d(A_OPENING.cost) }, B: { quantity: 0n, avg: 0n } };
    const afterInvoice = {
      A: averageAfterIn(state.A, baseQuantities[0], unitCosts[0]),
      B: averageAfterIn(state.B, baseQuantities[1], unitCosts[1]),
    };
    const inventoryDebit = add(...movementTotals);
    // The entry (week4flow §9 PI): 1104 Dr Σ movements, 1105 Dr tax, 2101 Cr net, 5102 = what balances it; paid:
    // 2101 Dr / the branch's cash (a new branch: acc-1101) Cr.
    const rounding5102 = sub(sub(totals.net, totals.tax), inventoryDebit);

    // ---- API: create + post ----
    const before = await stockOf(products.A.id);
    expect(same(before.quantity, A_OPENING.quantity) && same(before.avg, A_OPENING.cost), "the opening stock").toBe(true);
    const draft = await api.post("/purchase-invoices", {
      invoiceDate: invoiceDay,
      paymentType: "CREDIT",
      supplierId: supplier.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: Number(INVOICE.discountPercent),
      discountValue: 0,
      taxPercent: Number(INVOICE.taxPercent),
      paidAmount: Number(INVOICE.paid),
      notes: `${tagText()} فاتورة الأوراكل`,
      lines: INVOICE.lines.map((line) => ({
        productId: products[line.key].id,
        itemUnitId: line.unit === "carton" ? units.carton.id : units.piece.id,
        quantity: Number(line.quantity),
        unitCost: Number(line.price),
        // A line takes ONE of the two (400 "send discountPercent or discountValue, not both").
        ...(Number(line.discountPercent) > 0 ? { discountPercent: Number(line.discountPercent) } : {}),
        ...(Number(line.discountValue) > 0 ? { discountValue: Number(line.discountValue) } : {}),
      })),
    });
    const invoice = await api.post(`/purchase-invoices/${draft.id}/post`);

    const compare = (label, oracle, apiValue) => {
      log.add(label, oracle, apiValue);
      expect(same(apiValue, oracle), `${label}: oracle ${s4(oracle)} / API ${apiValue}`).toBe(true);
    };
    INVOICE.lines.forEach((line, index) => {
      const apiLine = invoice.lines.find((item) => item.productId === products[line.key].id);
      compare(`PI line ${line.key} lineTotal`, lineTotals[index], apiLine.lineTotal);
    });
    compare("PI subTotal", totals.subTotal, invoice.subTotal);
    compare("PI discountValue", totals.discount, invoice.discountValue);
    compare("PI taxValue", totals.tax, invoice.taxValue);
    compare("PI netTotal", totals.net, invoice.netTotal);
    compare("PI paidAmount", d(INVOICE.paid), invoice.paidAmount);
    compare("PI remainingAmount", remaining, invoice.remainingAmount);

    // Stock IN: each line's movement (unit cost, total, average after) and the warehouse row.
    for (const [index, line] of INVOICE.lines.entries()) {
      const [movement] = await movementsOf(products[line.key].id, invoice.code);
      compare(`PI ${line.key} movement quantity`, baseQuantities[index], movement.quantity);
      compare(`PI ${line.key} stockUnitCost`, unitCosts[index], movement.unitCost);
      compare(`PI ${line.key} movement totalCost`, movementTotals[index], movement.totalCost);
      compare(`PI ${line.key} avgCostAfter`, afterInvoice[line.key].avg, movement.avgCostAfter);
      const row = await stockOf(products[line.key].id);
      compare(`stock ${line.key} quantity after PI`, afterInvoice[line.key].quantity, row.quantity);
      compare(`stock ${line.key} average after PI`, afterInvoice[line.key].avg, row.avg);
    }

    // The entry.
    const piLines = await entryLines("PI", invoice.code);
    compare("PI entry 1104 Dr", inventoryDebit, net(piLines, "1104"));
    compare("PI entry 1105 Dr", totals.tax, net(piLines, "1105"));
    compare("PI entry 2101 net (Cr net − Dr paid)", neg(remaining), net(piLines, "2101"));
    compare("PI entry 5102 (rounding)", rounding5102, net(piLines, "5102"));
    compare("PI entry 1101 Cr paid", neg(d(INVOICE.paid)), net(piLines, "1101"));
    expect(piLines.filter((line) => line.account === "2101").every((line) => line.supplierId === supplier.id)).toBe(true);

    // The supplier: + remaining (his statement lines of this invoice), and his balance = his statement.
    compare("supplier Δ balance by the PI", remaining, await supplierEffect(invoice.id, invoiceDay));
    await expectBalanceMatchesStatement();

    // ---- screen: the details page shows the server's totals ----
    await page.goto(`/purchase-invoices/${invoice.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(invoice.code) })).toBeVisible();
    const shown = await screenTotals(page);
    const screenRows = [
      ["PI subTotal", "الإجمالي", invoice.subTotal],
      ["PI discountValue", "الخصم", invoice.discountValue],
      ["PI taxValue", "الضريبة", invoice.taxValue],
      ["PI netTotal", "الصافي", invoice.netTotal],
      ["PI paidAmount", "المدفوع مع الفاتورة", invoice.paidAmount],
      ["PI remainingAmount", "المتبقي وقت الترحيل", invoice.remainingAmount],
    ];
    for (const [label, rowLabel, apiValue] of screenRows) {
      const text = totalsRow(shown, rowLabel);
      log.rows.find((row) => row[0] === label)[3] = text;
      expect(text, `${label} on the screen`).toBe(formatMoney(apiValue));
    }

    // ---- oracle: the return (linked: its price = lineTotal / quantity, the invoice's discount share + tax) ----
    const returnLines = INVOICE.lines.map((line, index) => {
      const price = mulDiv(lineTotals[index], "1", line.quantity, 4);
      const quantity = d(RETURN.quantities[line.key]);
      return { key: line.key, price, quantity, total: r4(mul(quantity, price)), base: mul(quantity, line.factor) };
    });
    const returnSubTotal = r2(add(...returnLines.map((line) => line.total)));
    const returnDiscount = mulDiv(returnSubTotal, totals.discount, totals.subTotal, 2);
    const returnTotals = documentTotals(
      returnLines.map((line) => line.total),
      { discountValue: returnDiscount, taxPercent: INVOICE.taxPercent },
    );
    // The goods leave at the CURRENT average (it does not change).
    const returnMovements = returnLines.map((line) => r2(mul(neg(line.base), afterInvoice[line.key].avg)));
    const inventoryCredit = add(...returnMovements); // negative
    // The main lines (refund aside) balance with ONE 5102 line: net (Dr) + inventory (Cr, negative) − tax (Cr) + x = 0.
    const returnRounding = neg(add(returnTotals.net, inventoryCredit, neg(returnTotals.tax)));

    const invoiceLineOf = (key) => invoice.lines.find((item) => item.productId === products[key].id);
    const draftReturn = await api.post("/purchase-returns", {
      returnDate: returnDay,
      purchaseInvoiceId: invoice.id,
      refundAmount: Number(RETURN.refund),
      notes: `${tagText()} مرتجع الأوراكل`,
      lines: INVOICE.lines.map((line) => ({
        purchaseInvoiceLineId: invoiceLineOf(line.key).id,
        quantity: Number(RETURN.quantities[line.key]),
      })),
    });
    const purchaseReturn = await api.post(`/purchase-returns/${draftReturn.id}/post`);
    for (const line of returnLines) {
      const apiLine = purchaseReturn.lines.find((item) => item.productId === products[line.key].id);
      compare(`PR line ${line.key} unitCost (lineTotal / qty)`, line.price, apiLine.unitCost);
      compare(`PR line ${line.key} lineTotal`, line.total, apiLine.lineTotal);
    }
    compare("PR subTotal", returnTotals.subTotal, purchaseReturn.subTotal);
    compare("PR discountValue (the invoice's share)", returnTotals.discount, purchaseReturn.discountValue);
    compare("PR taxValue", returnTotals.tax, purchaseReturn.taxValue);
    compare("PR netTotal", returnTotals.net, purchaseReturn.netTotal);
    compare("PR refundAmount", d(RETURN.refund), purchaseReturn.refundAmount);
    for (const [index, line] of returnLines.entries()) {
      const [movement] = await movementsOf(products[line.key].id, purchaseReturn.code);
      compare(`PR ${line.key} movement totalCost (at the average)`, returnMovements[index], movement.totalCost);
      const row = await stockOf(products[line.key].id);
      compare(`stock ${line.key} quantity after PR`, sub(afterInvoice[line.key].quantity, line.base), row.quantity);
      compare(`stock ${line.key} average after PR (unchanged)`, afterInvoice[line.key].avg, row.avg);
    }
    const prLines = await entryLines("PR", purchaseReturn.code);
    compare("PR entry 2101 net (Dr net − Cr refund)", sub(returnTotals.net, RETURN.refund), net(prLines, "2101"));
    compare("PR entry 1104 Cr", inventoryCredit, net(prLines, "1104"));
    compare("PR entry 1105 Cr", neg(returnTotals.tax), net(prLines, "1105"));
    compare("PR entry 5102 (price vs average)", returnRounding, net(prLines, "5102"));
    compare("PR entry 1101 Dr refund", d(RETURN.refund), net(prLines, "1101"));
    compare("supplier Δ balance by the PR", sub(RETURN.refund, returnTotals.net), await supplierEffect(purchaseReturn.id, returnDay));
    await expectBalanceMatchesStatement();

    await page.goto(`/purchase-returns/${purchaseReturn.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(purchaseReturn.code) })).toBeVisible();
    const returnShown = await screenTotals(page);
    for (const [label, rowLabel, apiValue] of [
      ["PR subTotal", "الإجمالي", purchaseReturn.subTotal],
      ["PR discountValue (the invoice's share)", "الخصم", purchaseReturn.discountValue],
      ["PR taxValue", "الضريبة", purchaseReturn.taxValue],
      ["PR netTotal", "الصافي", purchaseReturn.netTotal],
    ]) {
      const text = totalsRow(returnShown, rowLabel);
      log.rows.find((row) => row[0] === label)[3] = text;
      expect(text, `${label} on the screen`).toBe(formatMoney(apiValue));
    }

    // ---- cancels: return (the goods come back at the same cost), then the invoice (they leave at the average) ----
    await api.post(`/purchase-returns/${purchaseReturn.id}/cancel`);
    await api.post(`/purchase-invoices/${invoice.id}/cancel`);
    compare("supplier Δ by PR + its cancel", 0n, await supplierEffect(purchaseReturn.id, returnDay));
    compare("supplier Δ by PI + its cancel", 0n, await supplierEffect(invoice.id, invoiceDay));
    const finalA = await stockOf(products.A.id);
    compare("stock A quantity after both cancels", state.A.quantity, finalA.quantity);
    // Out at the average never changes it: A keeps the average of the purchase.
    compare("stock A average after both cancels", afterInvoice.A.avg, finalA.avg);
    compare("stock B quantity after both cancels", 0n, (await stockOf(products.B.id)).quantity);
    await expectBalanceMatchesStatement();

    log.print();
    expect(s2(totals.net)).toBe(s2(d(invoice.netTotal))); // the headline number, once more for the report
  });
});
