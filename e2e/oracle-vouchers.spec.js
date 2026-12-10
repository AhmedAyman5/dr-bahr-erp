// MONEY ORACLE 3 (prompt 73): a receipt voucher (the PERMANENT customer pays) and a payment voucher (we pay the
// PERMANENT supplier), both into / out of الخزنة الرئيسية (acc-1101). The TEST computes the effects itself from
// doc/week4/week4flow.txt §9 (RV: cash Dr / the party Cr; PV: the party Dr / cash Cr; a customer's balance = debit −
// credit, a supplier's = credit − debit, an ASSET account's = debit − credit; a cancel = the exact mirror, same date),
// then compares the API (the entries, the party statements, the 1101 ledger) and the screens (the voucher details,
// the customer statement row).
// Week 4 rules for vouchers: an EXISTING branch (read only), dated 2001, "e2e-or-<tag>" in the notes; whatever is
// posted is cancelled (net 0). RACE: other specs post on 1101 and on the permanent parties at the same moment: every
// delta is read from the lines of THIS voucher (sourceId), never from a "balance after − balance before".
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  getE2eCustomer,
  getE2eSupplier,
  getOldestRecord,
  randomTag,
  API_DOWN_MESSAGE,
  TEST_DOC_DATE,
} from "./helpers";
import { apiClient, infoValue, linesOf } from "./oracle-helpers";
import { add, createLedgerLog, d, neg, same, s4, sub } from "./oracle-math";
import { formatMoney } from "../src/utils/format.js";

test.use({ timezoneId: "Africa/Cairo" });

const RECEIPT = "123.45";
const PAYMENT = "67.89";

test.describe("with backend: receipt + payment voucher = the oracle", () => {
  let tag;
  let session;
  let api;

  const tagText = () => `e2e-or-${tag}`;

  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isApiUp(request)), API_DOWN_MESSAGE);
    tag = randomTag();
    session = await apiLogin(request);
    api = apiClient(request, session.access_token);
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    if (!tag || !api) return;
    for (const path of ["/receipt-vouchers", "/payment-vouchers"]) {
      for (const voucher of (await api.get(`${path}?search=${encodeURIComponent(tagText())}&pageSize=100`)).items) {
        if (voucher.status === "POSTED") await api.tryCall("POST", `${path}/${voucher.id}/cancel`);
        if (voucher.status === "DRAFT") await api.tryCall("DELETE", `${path}/${voucher.id}`);
      }
    }
    tag = undefined;
  });

  test("RV 123.45 from the customer + PV 67.89 to the supplier: entries, party balances, الخزنة الرئيسية; cancel = 0", async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    const log = createLedgerLog("receipt + payment voucher");
    const compare = (label, oracle, apiValue) => {
      log.add(label, oracle, apiValue);
      expect(same(apiValue, oracle), `${label}: oracle ${s4(oracle)} / API ${apiValue}`).toBe(true);
    };
    const customer = await getE2eCustomer(request, session.access_token);
    const supplier = await getE2eSupplier(request, session.access_token);
    const branch = await getOldestRecord(request, session.access_token, "/branch");
    const day = TEST_DOC_DATE;

    const receipt = await api.post("/receipt-vouchers", {
      voucherDate: day,
      branchId: branch.id,
      cashAccountId: "acc-1101",
      partyType: "CUSTOMER",
      customerId: customer.id,
      amount: Number(RECEIPT),
      notes: `${tagText()} سند قبض الأوراكل`,
    });
    const payment = await api.post("/payment-vouchers", {
      voucherDate: day,
      branchId: branch.id,
      cashAccountId: "acc-1101",
      partyType: "SUPPLIER",
      supplierId: supplier.id,
      amount: Number(PAYMENT),
      notes: `${tagText()} سند صرف الأوراكل`,
    });
    const postedReceipt = await api.post(`/receipt-vouchers/${receipt.id}/post`);
    const postedPayment = await api.post(`/payment-vouchers/${payment.id}/post`);
    compare("RV amount", d(RECEIPT), postedReceipt.amount);
    compare("PV amount", d(PAYMENT), postedPayment.amount);

    // The entries: RV 1101 Dr / 1103 Cr (customerId); PV 2101 Dr (supplierId) / 1101 Cr.
    const entryOf = async (sourceType, code) => {
      const { items } = await api.get(`/journal-entries?sourceType=${sourceType}&sourceCode=${code}&pageSize=10`);
      return (await api.get(`/journal-entries/${items.find((entry) => !entry.isReversal).id}`)).lines;
    };
    const net = (lines, code) =>
      lines.filter((line) => line.account.code === code).reduce((sum, line) => add(sum, sub(line.debit, line.credit)), 0n);
    const rvLines = await entryOf("RV", postedReceipt.code);
    compare("RV entry 1101 Dr", d(RECEIPT), net(rvLines, "1101"));
    compare("RV entry 1103 Cr", neg(d(RECEIPT)), net(rvLines, "1103"));
    expect(rvLines.find((line) => line.account.code === "1103").customerId).toBe(customer.id);
    const pvLines = await entryOf("PV", postedPayment.code);
    compare("PV entry 2101 Dr", d(PAYMENT), net(pvLines, "2101"));
    compare("PV entry 1101 Cr", neg(d(PAYMENT)), net(pvLines, "1101"));
    expect(pvLines.find((line) => line.account.code === "2101").supplierId).toBe(supplier.id);

    // The party balances move by these lines: customer (debit − credit) −123.45, supplier (credit − debit) −67.89.
    const statementEffect = async (path, id, sign) => {
      const statement = await api.get(`${path}/${id}/statement?dateFrom=${day}&dateTo=${day}`);
      const lines = linesOf(statement, id === customer.id ? postedReceipt.id : postedPayment.id);
      return lines.reduce((sum, line) => add(sum, sign === "debit" ? sub(line.debit, line.credit) : sub(line.credit, line.debit)), 0n);
    };
    compare("customer Δ balance by the RV", neg(d(RECEIPT)), await statementEffect("/customer", customer.id, "debit"));
    compare("supplier Δ balance by the PV", neg(d(PAYMENT)), await statementEffect("/supplier", supplier.id, "credit"));
    // 1101 (ASSET: debit − credit) moves by +123.45 − 67.89 = 55.56 through these two vouchers.
    const ledger = await api.get(`/accounts/acc-1101/ledger?dateFrom=${day}&dateTo=${day}`);
    const cashEffect = [...linesOf(ledger, postedReceipt.id), ...linesOf(ledger, postedPayment.id)].reduce(
      (sum, line) => add(sum, sub(line.debit, line.credit)),
      0n,
    );
    compare("1101 Δ balance by RV + PV", sub(RECEIPT, PAYMENT), cashEffect);
    // Every party balance = its statement (both read together: a parallel post makes one attempt fail, not the test).
    for (const [path, id] of [
      ["/customer", customer.id],
      ["/supplier", supplier.id],
    ]) {
      await expect(async () => {
        const [row, statement] = await Promise.all([api.get(`${path}/${id}`), api.get(`${path}/${id}/statement`)]);
        expect(same(row.balance, statement.closingBalance)).toBe(true);
      }).toPass({ intervals: [500, 1000, 2000], timeout: 15_000 });
    }

    // ---- screens: the voucher details + the customer statement row of that day ----
    await page.goto(`/receipt-vouchers/${postedReceipt.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(postedReceipt.code) })).toBeVisible();
    const shownReceipt = await infoValue(page, "المبلغ");
    expect(shownReceipt).toBe(formatMoney(postedReceipt.amount));
    log.rows.find((row) => row[0] === "RV amount")[3] = shownReceipt;
    await page.goto(`/payment-vouchers/${postedPayment.id}`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(postedPayment.code) })).toBeVisible();
    const shownPayment = await infoValue(page, "المبلغ");
    expect(shownPayment).toBe(formatMoney(postedPayment.amount));
    log.rows.find((row) => row[0] === "PV amount")[3] = shownPayment;
    await page.goto(`/customers/${customer.id}/statement?dateFrom=${day}&dateTo=${day}`);
    const statementRow = page.locator("main table:visible tbody tr").filter({ hasText: postedReceipt.code });
    await expect(statementRow).toHaveCount(1);
    await expect(statementRow).toContainText(formatMoney(RECEIPT));
    log.rows.find((row) => row[0] === "customer Δ balance by the RV")[3] = `statement row دائن ${formatMoney(RECEIPT)}`;

    // ---- cancel both: the exact mirror on the same date → every delta 0 ----
    await api.post(`/receipt-vouchers/${postedReceipt.id}/cancel`);
    await api.post(`/payment-vouchers/${postedPayment.id}/cancel`);
    compare("customer Δ after the RV cancel", 0n, await statementEffect("/customer", customer.id, "debit"));
    compare("supplier Δ after the PV cancel", 0n, await statementEffect("/supplier", supplier.id, "credit"));
    const ledgerAfter = await api.get(`/accounts/acc-1101/ledger?dateFrom=${day}&dateTo=${day}`);
    const cashAfter = [...linesOf(ledgerAfter, postedReceipt.id), ...linesOf(ledgerAfter, postedPayment.id)].reduce(
      (sum, line) => add(sum, sub(line.debit, line.credit)),
      0n,
    );
    compare("1101 Δ after both cancels", 0n, cashAfter);
    log.print();
  });
});
