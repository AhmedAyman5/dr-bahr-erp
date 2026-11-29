// Unit checks of pages/SalesQuotations/salesPrices.js (فئة السعر: the suggested selling price of a line).
// Plain functions: they run in Node, without a browser page.
// The units list has the shape of GET /products/:id/units (../backend/src/product-units/product-units.service.ts
// findByProduct): the primary row first (id null, factor "1", the product's retailPrice), then the units
// (factor, retailPrice or null).
import { test, expect } from "@playwright/test";
import { applyPriceSuggestions, getSuggestedPrice, refillAutoPrices } from "../src/pages/SalesQuotations/salesPrices.js";

const PIECE = "unit-piece";
const CARTON = "unit-carton";

function product(overrides = {}) {
  return {
    id: "p1",
    primaryItemUnitId: PIECE,
    retailPrice: "15",
    wholesalePrice: "12.5",
    bulkWholesalePrice: "11",
    ...overrides,
  };
}

// The loaded units of p1: piece (primary) + carton of 12 with its own retail price (or null).
function units(cartonRetail = "170") {
  return {
    status: "ready",
    units: [
      { id: null, isPrimary: true, itemUnitId: PIECE, factor: "1", retailPrice: "15" },
      { id: "pu1", isPrimary: false, itemUnitId: CARTON, factor: "12", retailPrice: cartonRetail },
    ],
  };
}

function line(key, changes = {}) {
  return { key, productId: "", itemUnitId: "", quantity: "", price: "", priceAuto: false, ...changes };
}

test.describe("getSuggestedPrice", () => {
  test("the primary unit (factor 1): the product's price of each level, no units needed", () => {
    expect(getSuggestedPrice(product(), undefined, PIECE, "retail")).toBe("15");
    expect(getSuggestedPrice(product(), undefined, PIECE, "wholesale")).toBe("12.5");
    expect(getSuggestedPrice(product(), undefined, PIECE, "bulkWholesale")).toBe("11");
  });

  test("a carton (factor 12): its own retail price, the piece's wholesale prices × 12", () => {
    expect(getSuggestedPrice(product(), units(), CARTON, "retail")).toBe("170");
    expect(getSuggestedPrice(product(), units(), CARTON, "wholesale")).toBe("150");
    expect(getSuggestedPrice(product(), units(), CARTON, "bulkWholesale")).toBe("132");
  });

  test("a carton without its own retail price (null): the piece's retail price × 12", () => {
    expect(getSuggestedPrice(product(), units(null), CARTON, "retail")).toBe("180");
  });

  test("a price of 0 suggests nothing", () => {
    expect(getSuggestedPrice(product({ wholesalePrice: "0" }), undefined, PIECE, "wholesale")).toBe("");
  });

  test("the units of the product are not loaded yet: nothing for a carton", () => {
    expect(getSuggestedPrice(product(), undefined, CARTON, "wholesale")).toBe("");
    expect(getSuggestedPrice(product(), { status: "loading", units: [] }, CARTON, "wholesale")).toBe("");
  });

  test("no product / no unit: nothing", () => {
    expect(getSuggestedPrice(undefined, undefined, PIECE, "wholesale")).toBe("");
    expect(getSuggestedPrice(product(), undefined, "", "wholesale")).toBe("");
  });

  test("rounded half up to 4 decimals, without trailing zeros", () => {
    expect(getSuggestedPrice(product({ wholesalePrice: "10.33335" }), undefined, PIECE, "wholesale")).toBe("10.3334");
    expect(getSuggestedPrice(product({ wholesalePrice: "10.5000" }), undefined, PIECE, "wholesale")).toBe("10.5");
  });
});

test.describe("applyPriceSuggestions", () => {
  const context = { products: [product()], unitsByProduct: { p1: units() }, level: "wholesale" };

  test("a product chosen on an empty row: the suggestion, marked auto", () => {
    const old = [line("a")];
    const next = applyPriceSuggestions(old, [line("a", { productId: "p1", itemUnitId: PIECE })], context);
    expect(next[0]).toMatchObject({ price: "12.5", priceAuto: true });
  });

  test("a typed price is kept when the unit changes", () => {
    const old = [line("a", { productId: "p1", itemUnitId: PIECE, price: "13" })];
    const changed = [{ ...old[0], itemUnitId: CARTON }];
    const next = applyPriceSuggestions(old, changed, context);
    expect(next[0]).toMatchObject({ price: "13", priceAuto: false });
  });

  test("an auto price follows the unit", () => {
    const old = [line("a", { productId: "p1", itemUnitId: PIECE, price: "12.5", priceAuto: true })];
    const changed = [{ ...old[0], itemUnitId: CARTON }];
    const next = applyPriceSuggestions(old, changed, context);
    expect(next[0]).toMatchObject({ price: "150", priceAuto: true });
  });

  test("typing over an auto price makes it the user's (no longer auto)", () => {
    const old = [line("a", { productId: "p1", itemUnitId: PIECE, price: "12.5", priceAuto: true })];
    const changed = [{ ...old[0], price: "12" }];
    expect(applyPriceSuggestions(old, changed, context)[0]).toMatchObject({ price: "12", priceAuto: false });
  });

  test("an untouched row stays the same object", () => {
    const old = [line("a", { productId: "p1", itemUnitId: PIECE, price: "12.5", priceAuto: true })];
    const changed = [old[0], line("b")];
    const next = applyPriceSuggestions(old, changed, context);
    expect(next[0]).toBe(old[0]);
    expect(next[1]).toMatchObject({ price: "", priceAuto: false });
  });
});

test.describe("refillAutoPrices", () => {
  test("a new level changes only the auto-filled prices", () => {
    const lines = [
      line("a", { productId: "p1", itemUnitId: PIECE, price: "12.5", priceAuto: true }),
      line("b", { productId: "p1", itemUnitId: CARTON, price: "149", priceAuto: false }),
      line("c", { productId: "p1", itemUnitId: CARTON, price: "150", priceAuto: true }),
    ];
    const context = { products: [product()], unitsByProduct: { p1: units() }, level: "retail" };
    const next = refillAutoPrices(lines, context);
    expect(next[0]).toMatchObject({ price: "15", priceAuto: true });
    expect(next[1]).toBe(lines[1]);
    expect(next[2]).toMatchObject({ price: "170", priceAuto: true });
  });
});
