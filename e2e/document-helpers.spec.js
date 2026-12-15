// Unit checks of the plain helpers the document pages share: utils/documents.js (header discount, discount / tax
// checks, dropdown options, default currency, warehouses of a branch), utils/documentLines.js clearChangedLineMarks
// and the line unit helpers, and the small helpers toDay / formatMoney4 / formatCount / isNotFoundError.
// Plain functions: they run in Node, without a browser page. The pages that use them are tested in their own specs.
import { test, expect } from "@playwright/test";
import { toDay } from "../src/utils/dates.js";
import { clearChangedLineMarks, getBaseQuantityText, getUnitOptions, newLine } from "../src/utils/documentLines.js";
import {
  autoWarehouseId,
  discountFromServer,
  getBranchWarehouses,
  getDefaultCurrency,
  toPartyOptions,
  validateDiscount,
  withMissing,
} from "../src/utils/documents.js";
import { isNotFoundError } from "../src/utils/errors.js";
import { formatCount, formatMoney4 } from "../src/utils/format.js";

test.describe("small helpers", () => {
  test("toDay: an API day → YYYY-MM-DD, empty → empty", () => {
    expect(toDay("2026-11-20T00:00:00.000Z")).toBe("2026-11-20");
    expect(toDay("2026-11-20")).toBe("2026-11-20");
    expect(toDay(null)).toBe("");
    expect(toDay("")).toBe("");
  });

  test("formatMoney4: at least 2, at most 4 decimals", () => {
    expect(formatMoney4("15")).toBe("15.00");
    expect(formatMoney4("12.3456")).toBe("12.3456");
    expect(formatMoney4("12.34567")).toBe("12.3457");
    expect(formatMoney4("")).toBe("-");
  });

  test("formatCount: the plural for 3–10, the singular for any other number", () => {
    expect(formatCount(3, "صنف", "أصناف")).toBe("3 أصناف");
    expect(formatCount(10, "صلاحية", "صلاحيات")).toBe("10 صلاحيات");
    expect(formatCount(11, "صنف", "أصناف")).toBe("11 صنف");
    expect(formatCount(38, "صلاحية", "صلاحيات")).toBe("38 صلاحية");
    expect(formatCount(1, "صف", "صفوف")).toBe("1 صف");
    expect(formatCount(2, "صف", "صفوف")).toBe("2 صف");
    expect(formatCount(0, "صف", "صفوف")).toBe("0 صف");
    expect(formatCount(1500, "صنف", "أصناف")).toBe("1,500 صنف");
  });

  test("isNotFoundError: only a 404 answer", () => {
    expect(isNotFoundError({ response: { status: 404 } })).toBe(true);
    expect(isNotFoundError({ response: { status: 409 } })).toBe(false);
    expect(isNotFoundError({})).toBe(false); // no answer (network)
    expect(isNotFoundError(undefined)).toBe(false);
  });
});

test.describe("discountFromServer", () => {
  test("a percent above 0 → percent mode (the server also stores the computed amount)", () => {
    expect(discountFromServer({ discountPercent: "10", discountValue: "150" })).toEqual({
      discountType: "percent",
      discount: "10",
    });
  });

  test("percent 0 and an amount → amount mode", () => {
    expect(discountFromServer({ discountPercent: "0", discountValue: "25.5" })).toEqual({
      discountType: "amount",
      discount: "25.5",
    });
  });

  test("no discount → percent mode with 0", () => {
    expect(discountFromServer({ discountPercent: "0", discountValue: "0" })).toEqual({
      discountType: "percent",
      discount: "0",
    });
  });
});

test.describe("validateDiscount", () => {
  // Week 9: no header tax any more (a rate per line): only the discount is checked here.
  const form = (discountType, discount) => ({ discountType, discount });

  test("valid values → no errors", () => {
    expect(validateDiscount(form("percent", "10"), 1500)).toEqual({});
    expect(validateDiscount(form("amount", "1500"), 1500)).toEqual({});
  });

  test("a percent above 100", () => {
    expect(validateDiscount(form("percent", "101"), 1500)).toEqual({ discount: "النسبة يجب أن تكون بين 0 و 100" });
  });

  test("an old header tax is ignored (no tax error)", () => {
    expect(validateDiscount({ ...form("percent", "10"), tax: "120" }, 1500)).toEqual({});
  });

  test("an amount bigger than the subtotal", () => {
    expect(validateDiscount(form("amount", "1500.01"), 1500)).toEqual({ discount: "قيمة الخصم أكبر من الإجمالي" });
  });

  test("a negative amount is refused by the money check (not compared with the subtotal)", () => {
    const errors = validateDiscount(form("amount", "-5"), 1500);
    expect(errors.discount).toBeTruthy();
    expect(errors.discount).not.toBe("قيمة الخصم أكبر من الإجمالي");
  });
});

test.describe("dropdown options", () => {
  test("toPartyOptions: the name, the code under it and as a search keyword", () => {
    expect(toPartyOptions([{ id: "s1", name: "النيل", code: "SUP-1" }])).toEqual([
      { value: "s1", label: "النيل", sub: "SUP-1", keywords: "SUP-1" },
    ]);
  });

  test("withMissing: a saved choice that is not in the list is added as (محذوف)", () => {
    const options = [{ value: "b1", label: "القاهرة" }];
    expect(withMissing(options, "b1", "القاهرة")).toEqual({ options, missing: false });
    expect(withMissing(options, "", "x")).toEqual({ options, missing: false });
    expect(withMissing(options, "b9", "الإسكندرية")).toEqual({
      options: [...options, { value: "b9", label: "الإسكندرية (محذوف)" }],
      missing: true,
    });
    expect(withMissing(options, "b9", undefined).options[1].label).toBe("محذوف (محذوف)");
  });
});

test.describe("currency and warehouses", () => {
  test("getDefaultCurrency: the one marked isDefault, or null", () => {
    const egp = { id: "c1", isDefault: true };
    expect(getDefaultCurrency([{ id: "c2", isDefault: false }, egp])).toBe(egp);
    expect(getDefaultCurrency([{ id: "c2", isDefault: false }])).toBeNull();
  });

  test("getBranchWarehouses / autoWarehouseId: the only warehouse of a branch is chosen by itself", () => {
    const inventories = [
      { id: "w1", branchId: "b1" },
      { id: "w2", branchId: "b2" },
      { id: "w3", branchId: "b2" },
    ];
    expect(getBranchWarehouses(inventories, "b2").map((item) => item.id)).toEqual(["w2", "w3"]);
    expect(autoWarehouseId(inventories, "b1")).toBe("w1");
    expect(autoWarehouseId(inventories, "b2")).toBe("");
    expect(autoWarehouseId(inventories, "")).toBe("");
  });
});

test.describe("clearChangedLineMarks", () => {
  const a = newLine();
  const b = newLine();
  const errors = [{ quantity: "الكمية مطلوبة" }, { price: "السعر مطلوب" }];

  test("a changed row loses its errors and the highlight; the other row keeps them", () => {
    const changed = { ...b, quantity: "5" };
    expect(clearChangedLineMarks([a, b], [a, changed], errors, 1)).toEqual({
      lineErrors: [{ quantity: "الكمية مطلوبة" }, {}],
      highlightIndex: null,
    });
  });

  test("a change in another row keeps the highlight", () => {
    const changed = { ...a, quantity: "5" };
    expect(clearChangedLineMarks([a, b], [changed, b], errors, 1)).toEqual({
      lineErrors: [{}, { price: "السعر مطلوب" }],
      highlightIndex: 1,
    });
  });

  test("adding or removing a row clears every mark", () => {
    expect(clearChangedLineMarks([a, b], [a, b, newLine()], errors, 0)).toEqual({ lineErrors: [], highlightIndex: null });
    expect(clearChangedLineMarks([a, b], [a], errors, 0)).toEqual({ lineErrors: [], highlightIndex: null });
  });

  test("nothing to clear → the same errors array (no new state)", () => {
    const changed = { ...a, quantity: "5" };
    const noErrors = [];
    const marks = clearChangedLineMarks([a, b], [changed, b], noErrors, null);
    expect(marks.lineErrors).toBe(noErrors);
    expect(marks.highlightIndex).toBeNull();
  });
});

test.describe("line units (LinesTable)", () => {
  const product = { id: "p1", primaryItemUnitId: "u-piece", primaryItemUnit: { name: "قطعة" } };
  const ready = {
    status: "ready",
    units: [
      { itemUnitId: "u-piece", isPrimary: true, factor: "1", itemUnit: { name: "قطعة" } },
      { itemUnitId: "u-box", isPrimary: false, factor: "12", itemUnit: { name: "كرتونة" } },
    ],
  };
  const line = (changes) => ({ ...newLine(), productId: "p1", ...changes });

  test("getUnitOptions: the primary unit first, then 'كرتونة (12 قطعة)'", () => {
    expect(getUnitOptions(line({ itemUnitId: "u-box" }), ready, product)).toEqual({
      options: [
        { value: "u-piece", label: "قطعة" },
        { value: "u-box", label: "كرتونة (12 قطعة)" },
      ],
      unitMissing: false,
    });
  });

  test("getUnitOptions: units not loaded yet → only the primary unit from the product list", () => {
    expect(getUnitOptions(line({ itemUnitId: "u-piece" }), undefined, product)).toEqual({
      options: [{ value: "u-piece", label: "قطعة" }],
      unitMissing: false,
    });
  });

  test("getUnitOptions: a saved unit that is no longer there → '(محذوف)'; still loading → its saved name", () => {
    const saved = line({ itemUnitId: "u-old", savedUnitName: "دستة" });
    expect(getUnitOptions(saved, ready, product)).toEqual({
      options: [...getUnitOptions(line({}), ready, product).options, { value: "u-old", label: "دستة (محذوف)" }],
      unitMissing: true,
    });
    expect(getUnitOptions(saved, { status: "loading", units: [] }, product)).toEqual({
      options: [
        { value: "u-piece", label: "قطعة" },
        { value: "u-old", label: "دستة" },
      ],
      unitMissing: false,
    });
  });

  test("getBaseQuantityText: '= 120 قطعة' only for a factor ≠ 1 and a quantity above 0", () => {
    expect(getBaseQuantityText(line({ itemUnitId: "u-box", quantity: "10" }), ready)).toBe("= 120 قطعة");
    expect(getBaseQuantityText(line({ itemUnitId: "u-piece", quantity: "10" }), ready)).toBe("");
    expect(getBaseQuantityText(line({ itemUnitId: "u-box", quantity: "" }), ready)).toBe("");
    expect(getBaseQuantityText(line({ itemUnitId: "u-box", quantity: "0" }), ready)).toBe("");
    expect(getBaseQuantityText(line({ itemUnitId: "u-box", quantity: "10" }), undefined)).toBe("");
  });
});
