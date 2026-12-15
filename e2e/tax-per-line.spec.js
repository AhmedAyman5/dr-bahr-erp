// Week 9 (tax per line): Node checks of the live totals preview against the 5 worked examples of
// ../backend/doc/week9/tax-per-line.txt (the server's formula: groups by rate ascending, every group but the last =
// round2(net × weight / Σ weights), the last takes the rest, tax = round2(part × rate / 100)), the linked-return
// preview (utils/documentReturns.js getLinkedPreview: the invoice LINE's rate + the discount share), the line rate
// check (utils/documentLines.js) and the rate texts (utils/taxRates.js). Plain functions: no browser page.
import { test, expect } from "@playwright/test";
import { calcDocumentTotals } from "../src/utils/documentTotals.js";
import { getLinkedPreview, invoiceLineRate } from "../src/utils/documentReturns.js";
import { newLine, validateLineTax, validateLines } from "../src/utils/documentLines.js";
import { LINE_TAX_ERROR } from "../src/utils/errorTexts.js";
import { headerRateText, lineRateText, rateInputText, taxesRowRate } from "../src/utils/taxRates.js";

const row = (lineTotal, taxPercent) => ({ lineTotal, taxPercent });
const tax = (taxPercent, taxableAmount, taxValue) => ({ taxPercent, taxableAmount, taxValue });

test.describe("calcDocumentTotals: the 5 worked examples (tax-per-line.txt)", () => {
  test("1. the sales quotation: 14% + 0%, discount 5% → 1,106.56", () => {
    // brush 180 @14 + paste 140 @14 + electric 650 @0 + fee 150 @0
    const totals = calcDocumentTotals([row(180, "14"), row(140, "14"), row(650, "0"), row(150, "0")], {
      discountType: "percent",
      discount: "5",
    });
    expect(totals).toEqual({
      subTotal: 1120,
      discountValue: 56,
      taxValue: 42.56,
      netTotal: 1106.56,
      taxPercent: null,
      taxes: [tax(0, 760, 0), tax(14, 304, 42.56)],
    });
  });

  test("2. the sales return: the invoice's discount share, each line at its invoice line's rate → 693.31", () => {
    // 2 paste = 70 @14 + 1 electric = 650 @0; share = round2(720 × 56 / 1,120) = 36
    const totals = calcDocumentTotals([row(70, "14"), row(650, "0")], { discountValue: 36 });
    expect(totals).toEqual({
      subTotal: 720,
      discountValue: 36,
      taxValue: 9.31,
      netTotal: 693.31,
      taxPercent: null,
      taxes: [tax(0, 617.5, 0), tax(14, 66.5, 9.31)],
    });
  });

  test("3. one rate (an old screen sending 14 on every line): 830 → 946.20, the old number", () => {
    const totals = calcDocumentTotals([row(180, "14"), row(650, "14")], { discountType: "percent", discount: "0" });
    expect(totals.taxPercent).toBe(14);
    expect(totals.taxes).toEqual([tax(14, 830, 116.2)]);
    expect(totals.taxValue).toBe(116.2);
    expect(totals.netTotal).toBe(946.2);
  });

  test("3b. the same 830 with the electric line exempt → 855.20", () => {
    const totals = calcDocumentTotals([row(180, "14"), row(650, "0")], { discountType: "percent", discount: "0" });
    expect(totals.taxes).toEqual([tax(0, 650, 0), tax(14, 180, 25.2)]);
    expect(totals.taxValue).toBe(25.2);
    expect(totals.netTotal).toBe(855.2);
    expect(totals.taxPercent).toBeNull();
  });

  test("4. the purchase invoice: 14% + 0%, no discount → 1,033.60", () => {
    // 12 paste × 20 = 240 @14 + 2 electric × 380 = 760 @0
    const totals = calcDocumentTotals([row(240, "14"), row(760, "0")], { discountType: "percent", discount: "0" });
    expect(totals).toEqual({
      subTotal: 1000,
      discountValue: 0,
      taxValue: 33.6,
      netTotal: 1033.6,
      taxPercent: null,
      taxes: [tax(0, 760, 0), tax(14, 240, 33.6)],
    });
  });

  test("5. a PATCH of only the discount (10%) on brush 14 + electric 0 → 769.68", () => {
    const totals = calcDocumentTotals([row(180, "14"), row(650, "0")], { discountType: "percent", discount: "10" });
    expect(totals).toEqual({
      subTotal: 830,
      discountValue: 83,
      taxValue: 22.68,
      netTotal: 769.68,
      taxPercent: null,
      taxes: [tax(0, 585, 0), tax(14, 162, 22.68)],
    });
  });

  test("three rates: every group but the last is rounded, the last takes the rest", () => {
    // 300 @0 + 200 @5 + 150 @14 = 650, 10% → 65 off, net 585
    const totals = calcDocumentTotals([row(300, "0"), row(200, "5"), row(150, "14")], {
      discountType: "percent",
      discount: "10",
    });
    expect(totals.subTotal).toBe(650);
    expect(totals.discountValue).toBe(65);
    expect(totals.taxes).toEqual([tax(0, 270, 0), tax(5, 180, 9), tax(14, 135, 18.9)]);
    expect(totals.taxValue).toBe(27.9);
    expect(totals.netTotal).toBe(612.9);
  });
});

test.describe("calcDocumentTotals: edge cases", () => {
  test("an amount discount is spread the same way; the parts add up to the net exactly", () => {
    const totals = calcDocumentTotals([row(100, "14"), row(100, "0"), row(100, "5")], {
      discountType: "amount",
      discount: "10",
    });
    // net 290, weights 100 each: 0% = 96.67, 5% = 96.67, 14% (last) = 290 − 193.34 = 96.66
    expect(totals.taxes).toEqual([tax(0, 96.67, 0), tax(5, 96.67, 4.83), tax(14, 96.66, 13.53)]);
    expect(totals.taxes.reduce((sum, item) => sum + item.taxableAmount, 0)).toBeCloseTo(290, 10);
    expect(totals.netTotal).toBe(308.36);
  });

  test("lines with the same rate are ONE group; rates are sorted ascending", () => {
    const totals = calcDocumentTotals([row(50, "14"), row(30, "0"), row(20, "14")], { discountValue: 0 });
    expect(totals.taxes).toEqual([tax(0, 30, 0), tax(14, 70, 9.8)]);
  });

  test("an empty or unpriced line is left out; nothing at all → zeros and no taxes", () => {
    expect(calcDocumentTotals([row(null, "14"), row(100, "14")], { discountValue: 0 }).taxes).toEqual([
      tax(14, 100, 14),
    ]);
    expect(calcDocumentTotals([], { discountType: "percent", discount: "0" })).toEqual({
      subTotal: 0,
      discountValue: 0,
      taxValue: 0,
      netTotal: 0,
      taxPercent: null,
      taxes: [],
    });
  });

  test("a rate the form refuses (empty, text, outside 0 – 100) counts as 0 in the preview: the cell shows the error", () => {
    const totals = calcDocumentTotals([row(100, "101"), row(50, "-1"), row(25, "abc"), row(25, "")], { discountValue: 0 });
    expect(totals.taxes).toEqual([tax(0, 200, 0)]);
    expect(totals.taxPercent).toBe(0);
    expect(totals.netTotal).toBe(200);
  });

  test("a 100% discount: every part is 0, no tax", () => {
    const totals = calcDocumentTotals([row(180, "14"), row(650, "0")], { discountType: "percent", discount: "100" });
    expect(totals.netTotal).toBe(0);
    expect(totals.taxValue).toBe(0);
    expect(totals.taxes).toEqual([tax(0, 0, 0), tax(14, 0, 0)]);
  });

  test("4-decimal line totals and a 12.5% rate are weighed exactly", () => {
    const totals = calcDocumentTotals([row(10.1234, "12.5"), row(0.0001, "0")], { discountValue: 0 });
    expect(totals.subTotal).toBe(10.12);
    expect(totals.taxes).toEqual([tax(0, 0, 0), tax(12.5, 10.12, 1.27)]);
    expect(totals.netTotal).toBe(11.39);
  });
});

test.describe("getLinkedPreview: a return takes each invoice LINE's rate", () => {
  // SI-8 of week9flow: 1,120 / 56 off; the return gives back 2 paste + 1 electric.
  const invoice = {
    subTotal: "1120",
    discountValue: "56",
    taxPercent: null,
    lines: [
      { id: "brush", quantity: "1", lineTotal: "180", taxPercent: "14" },
      { id: "paste", quantity: "4", lineTotal: "140", taxPercent: "14" },
      { id: "electric", quantity: "1", lineTotal: "650", taxPercent: "0" },
      { id: "fee", quantity: "1", lineTotal: "150", taxPercent: "0" },
    ],
  };
  const form = { quantities: { paste: { quantity: "2" }, electric: { quantity: "1" } } };

  test("SR-3: 720 / 36 / 9.31 / 693.31 with taxes 617.50 @0 + 66.50 @14", () => {
    const preview = getLinkedPreview(form, invoice);
    expect(preview.subTotal).toBe(720);
    expect(preview.discountValue).toBe(36);
    expect(preview.taxes).toEqual([tax(0, 617.5, 0), tax(14, 66.5, 9.31)]);
    expect(preview.taxValue).toBe(9.31);
    expect(preview.netTotal).toBe(693.31);
    expect(preview.taxPercent).toBeNull();
    expect(preview.lineTotals).toEqual({ brush: null, paste: 70, electric: 650, fee: null });
  });

  test("returning one rate only shows that rate (a common header rate)", () => {
    const preview = getLinkedPreview({ quantities: { paste: { quantity: "4" } } }, invoice);
    expect(preview.taxPercent).toBe(14);
    expect(preview.taxes).toEqual([tax(14, 133, 18.62)]);
    expect(preview.netTotal).toBe(151.62);
  });

  test("an old invoice line without its own rate falls back to the invoice's header rate", () => {
    expect(invoiceLineRate({ taxPercent: "0" }, { taxPercent: "14" })).toBe("0");
    expect(invoiceLineRate({}, { taxPercent: "14" })).toBe("14");
    expect(invoiceLineRate({}, null)).toBe(0);
  });
});

test.describe("the line rate check (forms with showTax)", () => {
  test("0 to 100 with up to 2 decimals is valid", () => {
    for (const text of ["0", "14", "12.5", "12.55", "100"]) expect(validateLineTax(text), text).toBe("");
  });

  test("empty → required; out of range / 3 decimals / text → the server's wording", () => {
    expect(validateLineTax("")).toBe("نسبة الضريبة مطلوبة");
    for (const text of ["100.5", "-1", "12.555", "abc"]) expect(validateLineTax(text), text).toBe(LINE_TAX_ERROR);
  });

  test("validateLines checks the rate only with requireTax, and only on filled rows", () => {
    const filled = { ...newLine(), productId: "p1", itemUnitId: "u1", quantity: "1", price: "10", taxPercent: "" };
    expect(validateLines([filled])).toEqual({ errors: [{}], filledCount: 1, hasErrors: false });
    expect(validateLines([filled, newLine()], { requireTax: true })).toEqual({
      errors: [{ taxPercent: "نسبة الضريبة مطلوبة" }, {}],
      filledCount: 1,
      hasErrors: true,
    });
    expect(validateLines([{ ...filled, taxPercent: "100.5" }], { requireTax: true }).errors).toEqual([
      { taxPercent: LINE_TAX_ERROR },
    ]);
    expect(validateLines([{ ...filled, taxPercent: "14" }], { requireTax: true }).hasErrors).toBe(false);
  });
});

test.describe("the rate texts", () => {
  test("a line, the header, a taxes row, an input", () => {
    expect(lineRateText("14")).toBe("14");
    expect(lineRateText("0")).toBe("معفي");
    expect(headerRateText("14")).toBe("14%");
    expect(headerRateText(null)).toBe("متعددة");
    expect(taxesRowRate("0")).toBe("معفي (0%)");
    expect(taxesRowRate("12.5")).toBe("12.5%");
    expect(rateInputText("12.50")).toBe("12.5");
    expect(rateInputText(undefined)).toBe("");
  });
});
