// MONEY ORACLE 2 (prompt 73): a credit sales invoice (partly paid, a FIXED header discount, 14 % tax, a SERVICE line)
// and a sales return with a refund. Every number is computed by the TEST from the doc formulas (e2e/oracle-math.js),
// then compared with the API and the screen:
//   doc/week2/00-overview.txt + week2flow §9 (totals), doc/week3/sales-invoices.txt "cost" (stockUnitCost = the
//   average when the goods leave, lineCost = baseQuantity × it, 2 decimals, grossProfit = (subTotal − discountValue) ×
//   rate − totalCost), doc/week3/sales-returns.txt (price = lineTotal / quantity, the discount share, the goods come
//   back at the cost they LEFT with and the average is recomputed; a cancel takes them out at the CURRENT average),
//   week4flow §9 (the SI / SR entries and the cancel's "فرق تكلفة إلغاء" 5102 line).
// Between the invoice and the return the average of C is moved by a cost-only stock adjustment (13.0000), so the
// return's "back at the exit cost" really recomputes the average.
// Real API, the PERMANENT customer, the test's own branch / warehouse / products, dated 2001, "e2e-or-<tag>" notes;
// everything posted is cancelled (return first). RACE: the customer's balance is checked through his statement lines
// of THIS document + "GET balance = statement closing" in one step.
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  getE2eCustomer,
  deleteByTag,
  deleteProductsByTag,
  randomTag,
  addDays,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
} from "./helpers";
import { apiClient, infoValue, linesOf, screenTotals, totalsRow } from "./oracle-helpers";
import { add, createLedgerLog, d, mul, mulDiv, neg, r2, r4, same, s4, sub } from "./oracle-math";
import { formatMoney } from "../src/utils/format.js";

test.use({ timezoneId: "Africa/Cairo" });

const OPENING = { C: { quantity: "40", cost: "12.3457" }, D: { quantity: "25", cost: "7.0001" } };
const ADJUSTED_C_COST = "13";
const INVOICE = {
  discountValue: "17.35",
  taxPercent: "14",
  paid: "150",
  lines: [
    { key: "C", unit: "carton", factor: "6", quantity: "4", price: "88.88", discountPercent: "5", discountValue: "0" },
    { key: "D", unit: "piece", factor: "1", quantity: "9", price: "11.1111", discountPercent: "0", discountValue: "0" },
    { key: "S", unit: "piece", factor: "1", quantity: "1", price: "25.5", discountPercent: "0", discountValue: "0" },
  ],
};
const RETURN = { refund: "30", quantities: { C: "1", D: "4" } };

// ---- the oracle (doc formulas only) ----
function lineTotal(line) {
  const gross = mul(line.quantity, line.price);
  const discount = d(line.discountPercent) > 0n ? mulDiv(gross, line.discountPercent, "100", 8) : d(line.discountValue);
  return r4(sub(gross, discount));
}

function documentTotals(lineTotals, { discountPercent = "0", discountValue = "0", taxPercent }) {
  const subTotal = r2(add(...lineTotals));
  const discount = d(discountPercent) > 0n ? r2(mulDiv(subTotal, discountPercent, "100", 8)) : r2(discountValue);
  const tax = r2(mulDiv(sub(subTotal, discount), taxPercent, "100", 8));
  return { subTotal, discount, tax, net: add(sub(subTotal, discount), tax) };
}

function averageAfterIn(state, quantity, cost) {
  const value = add(mul(state.quantity, state.avg), mul(quantity, cost));
  return { quantity: add(state.quantity, quantity), avg: mulDiv(value, "1", add(state.quantity, quantity), 4) };
}

test.describe("with backend: sales invoice + return = the oracle", () => {
  let tag;
  let session;
  let api;
  let customer;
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
    customer = await getE2eCustomer(request, session.access_token);
    branch = await api.post("/branch", { name: `فرع أوراكل بيع ${tag}` });
    warehouse = await api.post(`/inventory/branch/${branch.id}`, { name: `مخزن أوراكل بيع ${tag}`, address: "عنوان" });
    units.piece = await api.post("/item-unit", { name: `قطعة أوراكل بيع ${tag}` });
    units.carton = await api.post("/item-unit", { name: `كرتونة أوراكل بيع ${tag}` });
    const category = await api.post("/categories", { name: `تصنيف أوراكل بيع ${tag}` });
    for (const key of ["C", "D", "S"]) {
      products[key] = await api.post("/products", {
        name: `صنف أوراكل بيع ${key} ${tag}`,
        categoryId: category.id,
        primaryItemUnitId: units.piece.id,
        retailPrice: 30,
        wholesalePrice: 25,
        bulkWholesalePrice: 22,
        ...(key === "S" ? { itemType: "SERVICE" } : {}),
      });
    }
    await api.post(`/products/${products.C.id}/units`, { itemUnitId: units.carton.id, factor: 6 });
    for (const key of ["C", "D"]) {
      await api.post(`/product-inventory/inventory/${warehouse.id}`, {
        productId: products[key].id,
        quantity: Number(OPENING[key].quantity),
        costPrice: Number(OPENING[key].cost),
      });
    }
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async ({ request }) => {
    if (!tag || !api) return;
    const token = session.access_token;
    const invoices = (await api.get(`/sales-invoices?search=${encodeURIComponent(tagText())}&pageSize=100`)).items;
    for (const invoice of invoices) {
      for (const item of (await api.get(`/sales-returns?salesInvoiceId=${invoice.id}&pageSize=100`)).items) {
        if (item.status === "POSTED") await api.tryCall("POST", `/sales-returns/${item.id}/cancel`);
        if (item.status === "DRAFT") await api.tryCall("DELETE", `/sales-returns/${item.id}`);
      }
    }
    for (const invoice of invoices) {
      if (invoice.status === "POSTED") await api.tryCall("POST", `/sales-invoices/${invoice.id}/cancel`);
      if (invoice.status === "DRAFT") await api.tryCall("DELETE", `/sales-invoices/${invoice.id}`);
    }
    for (const unit of (await api.get(`/products/${products.C.id}/units`)) ?? []) {
      if (unit.id) await api.tryCall("DELETE", `/product-units/${unit.id}`);
    }
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    await deleteByTag(request, token, "/inventory", tag);
    await deleteByTag(request, token, "/branch", tag);
    tag = undefined;
  });

  async function stockRow(productId) {
    const rows = await api.get(`/product-inventory/inventory/${warehouse.id}`);
    return rows.find((item) => item.productId === productId);
  }

  async function movementsOf(productId, code) {
    const { items } = await api.get(`/stock-movements?productId=${productId}&warehouseId=${warehouse.id}&pageSize=100`);
    return items.filter((item) => item.sourceCode === code);
  }

  // The entries of a document: the original and (after a cancel) the reversal → lines { account code, debit, credit }.
  async function entries(sourceType, code) {
    const { items } = await api.get(`/journal-entries?sourceType=${sourceType}&sourceCode=${code}&pageSize=100`);
    const read = async (entry) => (entry ? (await api.get(`/journal-entries/${entry.id}`)).lines : []);
    const toLines = (lines) =>
      lines.map((line) => ({ account: line.account.code, debit: line.debit, credit: line.credit, customerId: line.customerId }));
    return {
      original: toLines(await read(items.find((entry) => !entry.isReversal))),
      reversal: toLines(await read(items.find((entry) => entry.isReversal))),
    };
  }

  const net = (lines, account) =>
    lines.filter((line) => line.account === account).reduce((sum, line) => add(sum, sub(line.debit, line.credit)), 0n);

  // customer + = مدين: his balance moves by debit − credit of this document's lines.
  async function customerEffect(documentId, day) {
    const statement = await api.get(`/customer/${customer.id}/statement?dateFrom=${day}&dateTo=${day}`);
    return linesOf(statement, documentId).reduce((sum, line) => add(sum, sub(line.debit, line.credit)), 0n);
  }

  async function expectBalanceMatchesStatement() {
    await expect(async () => {
      const [row, statement] = await Promise.all([api.get(`/customer/${customer.id}`), api.get(`/customer/${customer.id}/statement`)]);
      expect(same(row.balance, statement.closingBalance), `balance ${row.balance} = closing ${statement.closingBalance}`).toBe(true);
    }).toPass({ intervals: [500, 1000, 2000], timeout: 15_000 });
  }

  test("SI credit + fixed discount + tax + service line: net / paid / remaining / COGS / profit; SR + refund: balance, stock, cost back", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const log = createLedgerLog("sales invoice + return");
    const compare = (label, oracle, apiValue) => {
      log.add(label, oracle, apiValue);
      expect(same(apiValue, oracle), `${label}: oracle ${s4(oracle)} / API ${apiValue}`).toBe(true);
    };
    const screen = (label, text, apiValue) => {
      const row = log.rows.find((item) => item[0] === label);
      if (row) row[3] = text;
      expect(text, `${label} on the screen`).toBe(formatMoney(apiValue));
    };
    const invoiceDay = TEST_DOC_DATE;
    const returnDay = addDays(TEST_DOC_DATE, 5);

    // ---- oracle: the invoice ----
    const lineTotals = INVOICE.lines.map(lineTotal);
    const totals = documentTotals(lineTotals, INVOICE);
    const remaining = sub(totals.net, INVOICE.paid);
    const state = {
      C: { quantity: d(OPENING.C.quantity), avg: d(OPENING.C.cost) },
      D: { quantity: d(OPENING.D.quantity), avg: d(OPENING.D.cost) },
    };
    const stockLines = INVOICE.lines.filter((line) => line.key !== "S");
    // The goods leave at the average (it does not change): stockUnitCost = the average, lineCost = base × it (2 dec).
    const lineCosts = Object.fromEntries(
      stockLines.map((line) => [line.key, r2(mul(mul(line.quantity, line.factor), state[line.key].avg))]),
    );
    const totalCost = add(...Object.values(lineCosts));
    const grossProfit = r2(sub(sub(totals.subTotal, totals.discount), totalCost));
    const salesNet = sub(totals.subTotal, totals.discount);

    // ---- API: create + post ----
    const draft = await api.post("/sales-invoices", {
      invoiceDate: invoiceDay,
      paymentType: "CREDIT",
      customerId: customer.id,
      branchId: branch.id,
      warehouseId: warehouse.id,
      discountPercent: 0,
      discountValue: Number(INVOICE.discountValue),
      taxPercent: Number(INVOICE.taxPercent),
      paidAmount: Number(INVOICE.paid),
      notes: `${tagText()} فاتورة بيع الأوراكل`,
      lines: INVOICE.lines.map((line) => ({
        productId: products[line.key].id,
        itemUnitId: line.unit === "carton" ? units.carton.id : units.piece.id,
        quantity: Number(line.quantity),
        unitPrice: Number(line.price),
        ...(Number(line.discountPercent) > 0 ? { discountPercent: Number(line.discountPercent) } : {}),
      })),
    });
    await api.post(`/sales-invoices/${draft.id}/post`);
    const invoice = await api.get(`/sales-invoices/${draft.id}`);
    const apiLine = (key) => invoice.lines.find((item) => item.productId === products[key].id);

    INVOICE.lines.forEach((line, index) => compare(`SI line ${line.key} lineTotal`, lineTotals[index], apiLine(line.key).lineTotal));
    compare("SI subTotal", totals.subTotal, invoice.subTotal);
    compare("SI discountValue (fixed)", totals.discount, invoice.discountValue);
    compare("SI taxValue", totals.tax, invoice.taxValue);
    compare("SI netTotal", totals.net, invoice.netTotal);
    compare("SI paidAmount", d(INVOICE.paid), invoice.paidAmount);
    compare("SI remainingAmount", remaining, invoice.remainingAmount);
    for (const line of stockLines) {
      compare(`SI ${line.key} stockUnitCost (the average)`, state[line.key].avg, apiLine(line.key).stockUnitCost);
      compare(`SI ${line.key} lineCost`, lineCosts[line.key], apiLine(line.key).lineCost);
    }
    compare("SI S (service) lineCost", 0n, apiLine("S").lineCost);
    compare("SI totalCost (COGS)", totalCost, invoice.totalCost);
    compare("SI grossProfit", grossProfit, invoice.grossProfit);
    const afterInvoice = {};
    for (const line of stockLines) {
      const base = mul(line.quantity, line.factor);
      afterInvoice[line.key] = { quantity: sub(state[line.key].quantity, base), avg: state[line.key].avg };
      const [movement] = await movementsOf(products[line.key].id, invoice.code);
      compare(`SI ${line.key} movement totalCost`, neg(lineCosts[line.key]), movement.totalCost);
      const row = await stockRow(products[line.key].id);
      compare(`stock ${line.key} after SI`, afterInvoice[line.key].quantity, row.quantity);
      compare(`stock ${line.key} average after SI (unchanged)`, afterInvoice[line.key].avg, row.costPrice);
    }
    const si = await entries("SI", invoice.code);
    compare("SI entry 1103 (Dr net − Cr paid)", remaining, net(si.original, "1103"));
    compare("SI entry 4101 Cr", neg(salesNet), net(si.original, "4101"));
    compare("SI entry 2102 Cr", neg(totals.tax), net(si.original, "2102"));
    compare("SI entry 1101 Dr paid", d(INVOICE.paid), net(si.original, "1101"));
    compare("SI entry 5101 Dr COGS", totalCost, net(si.original, "5101"));
    compare("SI entry 1104 Cr COGS", neg(totalCost), net(si.original, "1104"));
    compare("SI entry 5102 (rounding)", sub(totals.net, add(salesNet, totals.tax)), net(si.original, "5102"));
    compare("customer Δ balance by the SI", remaining, await customerEffect(invoice.id, invoiceDay));
    await expectBalanceMatchesStatement();

    // ---- screen ----
    await page.goto(`/sales-invoices/${invoice.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(invoice.code) })).toBeVisible();
    const shown = await screenTotals(page);
    screen("SI subTotal", totalsRow(shown, "الإجمالي"), invoice.subTotal);
    screen("SI discountValue (fixed)", totalsRow(shown, "الخصم"), invoice.discountValue);
    screen("SI taxValue", totalsRow(shown, "الضريبة"), invoice.taxValue);
    screen("SI netTotal", totalsRow(shown, "الصافي"), invoice.netTotal);
    screen("SI paidAmount", totalsRow(shown, "المدفوع مع الفاتورة"), invoice.paidAmount);
    screen("SI remainingAmount", totalsRow(shown, "المتبقي وقت الترحيل"), invoice.remainingAmount);
    // The cost card «التكلفة والربح» (InvoiceCostCard): COGS + gross profit.
    screen("SI totalCost (COGS)", await infoValue(page, "تكلفة البضاعة المباعة"), invoice.totalCost);
    screen("SI grossProfit", await infoValue(page, "مجمل الربح"), invoice.grossProfit);

    // ---- a cost-only adjustment of C (13.0000): the average moves before the return ----
    const cRow = await stockRow(products.C.id);
    await api.patch(`/product-inventory/${cRow.id}`, { costPrice: Number(ADJUSTED_C_COST), reason: `${tagText()} تعديل تكلفة` });
    const adjusted = { C: { quantity: afterInvoice.C.quantity, avg: d(ADJUSTED_C_COST) }, D: afterInvoice.D };

    // ---- oracle: the return ----
    const returnLines = stockLines.map((line, index) => {
      const price = mulDiv(lineTotals[INVOICE.lines.indexOf(line)], "1", line.quantity, 4);
      const quantity = d(RETURN.quantities[line.key]);
      const base = mul(quantity, line.factor);
      return { key: line.key, index, price, quantity, base, total: r4(mul(quantity, price)), cost: r2(mul(base, state[line.key].avg)) };
    });
    const returnSubTotal = r2(add(...returnLines.map((line) => line.total)));
    const returnTotals = documentTotals(
      returnLines.map((line) => line.total),
      { discountValue: mulDiv(returnSubTotal, totals.discount, totals.subTotal, 2), taxPercent: INVOICE.taxPercent },
    );
    const returnCost = add(...returnLines.map((line) => line.cost));
    // Back at the exit cost → the average is recomputed with it.
    const afterReturn = Object.fromEntries(
      returnLines.map((line) => [line.key, averageAfterIn(adjusted[line.key], line.base, state[line.key].avg)]),
    );

    const draftReturn = await api.post("/sales-returns", {
      returnDate: returnDay,
      salesInvoiceId: invoice.id,
      refundAmount: Number(RETURN.refund),
      notes: `${tagText()} مرتجع بيع الأوراكل`,
      lines: returnLines.map((line) => ({ salesInvoiceLineId: apiLine(line.key).id, quantity: Number(RETURN.quantities[line.key]) })),
    });
    await api.post(`/sales-returns/${draftReturn.id}/post`);
    const salesReturn = await api.get(`/sales-returns/${draftReturn.id}`);
    for (const line of returnLines) {
      const item = salesReturn.lines.find((entry) => entry.productId === products[line.key].id);
      compare(`SR line ${line.key} unitPrice (lineTotal / qty)`, line.price, item.unitPrice);
      compare(`SR line ${line.key} lineTotal`, line.total, item.lineTotal);
      compare(`SR line ${line.key} lineCost (exit cost)`, line.cost, item.lineCost);
    }
    compare("SR subTotal", returnTotals.subTotal, salesReturn.subTotal);
    compare("SR discountValue (share)", returnTotals.discount, salesReturn.discountValue);
    compare("SR taxValue", returnTotals.tax, salesReturn.taxValue);
    compare("SR netTotal", returnTotals.net, salesReturn.netTotal);
    compare("SR refundAmount", d(RETURN.refund), salesReturn.refundAmount);
    compare("SR totalCost (COGS back)", returnCost, salesReturn.totalCost);
    for (const line of returnLines) {
      const row = await stockRow(products[line.key].id);
      compare(`stock ${line.key} after SR`, afterReturn[line.key].quantity, row.quantity);
      compare(`stock ${line.key} average after SR (recomputed)`, afterReturn[line.key].avg, row.costPrice);
    }
    const sr = await entries("SR", salesReturn.code);
    const returnSalesNet = sub(returnTotals.subTotal, returnTotals.discount);
    compare("SR entry 4102 Dr", returnSalesNet, net(sr.original, "4102"));
    compare("SR entry 2102 Dr", returnTotals.tax, net(sr.original, "2102"));
    compare("SR entry 1103 (Cr net − Dr refund)", sub(RETURN.refund, returnTotals.net), net(sr.original, "1103"));
    compare("SR entry 1101 Cr refund", neg(d(RETURN.refund)), net(sr.original, "1101"));
    compare("SR entry 1104 Dr goods back", returnCost, net(sr.original, "1104"));
    compare("SR entry 5101 Cr COGS back", neg(returnCost), net(sr.original, "5101"));
    compare("customer Δ balance by the SR", sub(RETURN.refund, returnTotals.net), await customerEffect(salesReturn.id, returnDay));
    await expectBalanceMatchesStatement();

    await page.goto(`/sales-returns/${salesReturn.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(salesReturn.code) })).toBeVisible();
    const returnShown = await screenTotals(page);
    screen("SR subTotal", totalsRow(returnShown, "الإجمالي"), salesReturn.subTotal);
    screen("SR discountValue (share)", totalsRow(returnShown, "الخصم"), salesReturn.discountValue);
    screen("SR taxValue", totalsRow(returnShown, "الضريبة"), salesReturn.taxValue);
    screen("SR netTotal", totalsRow(returnShown, "الصافي"), salesReturn.netTotal);
    screen("SR totalCost (COGS back)", await infoValue(page, "تكلفة البضاعة الراجعة"), salesReturn.totalCost);

    // ---- cancel the return: the goods leave at the CURRENT average → the reversal's 1104 + one 5102 line ----
    await api.post(`/sales-returns/${salesReturn.id}/cancel`);
    const cancelOut = Object.fromEntries(returnLines.map((line) => [line.key, r2(mul(line.base, afterReturn[line.key].avg))]));
    const cancelOutTotal = add(...Object.values(cancelOut));
    const srCancel = await entries("SR", salesReturn.code);
    compare("SR reversal 1104 Cr (current average)", neg(cancelOutTotal), net(srCancel.reversal, "1104"));
    compare("SR reversal 5101 Dr (mirror)", returnCost, net(srCancel.reversal, "5101"));
    compare("SR reversal 5102 (فرق تكلفة إلغاء)", sub(cancelOutTotal, returnCost), net(srCancel.reversal, "5102"));
    compare("customer Δ by SR + its cancel", 0n, await customerEffect(salesReturn.id, returnDay));
    for (const line of returnLines) {
      const row = await stockRow(products[line.key].id);
      compare(`stock ${line.key} after SR cancel`, adjusted[line.key].quantity, row.quantity);
      compare(`stock ${line.key} average after SR cancel (unchanged)`, afterReturn[line.key].avg, row.costPrice);
    }

    // ---- cancel the invoice: the goods come back at the cost they LEFT with (the average is recomputed) ----
    await api.post(`/sales-invoices/${invoice.id}/cancel`);
    compare("customer Δ by SI + its cancel", 0n, await customerEffect(invoice.id, invoiceDay));
    for (const line of stockLines) {
      const back = averageAfterIn(
        { quantity: adjusted[line.key].quantity, avg: afterReturn[line.key].avg },
        mul(line.quantity, line.factor),
        state[line.key].avg,
      );
      const row = await stockRow(products[line.key].id);
      compare(`stock ${line.key} after SI cancel`, back.quantity, row.quantity);
      compare(`stock ${line.key} average after SI cancel`, back.avg, row.costPrice);
    }
    await expectBalanceMatchesStatement();
    log.print();
  });
});
