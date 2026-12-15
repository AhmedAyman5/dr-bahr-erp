// Week 10 (Prompt 100), Node only: the live allocation PREVIEW of مصاريف الشراء (src/pages/PurchaseCosts/costAllocation.js)
// against the doc's worked examples (../backend/doc/week10/week10flow.txt PART 5 + purchase-costs.txt): the invoice
// PI-2026-000002 = 12 paste × 20 (240) + 2 electric × 380 (760).
//   LC-1 150 by value → 36.00 / 114.00 · by quantity → 128.57 / 21.43 · LC-2 250 by value → 60.00 / 190.00;
//   posted LC-2: 75 % / 25 % still in the warehouse → 45.00 + 47.50 = 92.50 on stock, 15.00 + 142.50 = 157.50 to 5101.
import { test, expect } from "@playwright/test";
import {
  centsText,
  linesTotalCents,
  onHandPercent,
  postedSplit,
  previewAllocation,
  spreadCents,
} from "../src/pages/PurchaseCosts/costAllocation.js";

// The invoice as GET /purchase-invoices/:id answers it (only what the preview reads). Ids out of order on purpose:
// the server allocates by line id, the last line takes the rest.
const INVOICE = {
  lines: [
    { id: "pil-b", baseQuantity: "2", stockUnitCost: "380", product: { id: "p-e", name: "فرشة كهربائية", itemType: "STOCK" } },
    { id: "pil-a", baseQuantity: "12", stockUnitCost: "20", product: { id: "p-p", name: "معجون نعناع", itemType: "STOCK" } },
    { id: "pil-c", baseQuantity: "1", stockUnitCost: "50", product: { id: "p-s", name: "تركيب", itemType: "SERVICE" } },
  ],
};

const amounts = (preview) => preview.rows.map((row) => [row.id, row.landedCost]);

test("by value: 150 → 36.00 / 114.00, 250 → 60.00 / 190.00 (SERVICE lines left out, id order)", () => {
  const lc1 = previewAllocation(INVOICE, 15000n, "VALUE");
  expect(lc1.status).toBe("ok");
  expect(amounts(lc1)).toEqual([
    ["pil-a", "36.00"],
    ["pil-b", "114.00"],
  ]);
  expect(amounts(previewAllocation(INVOICE, 25000n, "VALUE"))).toEqual([
    ["pil-a", "60.00"],
    ["pil-b", "190.00"],
  ]);
});

test("by quantity: 150 → 128.57 / 21.43 (the last line takes the rest)", () => {
  expect(amounts(previewAllocation(INVOICE, 15000n, "QUANTITY"))).toEqual([
    ["pil-a", "128.57"],
    ["pil-b", "21.43"],
  ]);
});

test("the total of the typed lines in cents (empty / invalid rows count 0) and the hints", () => {
  expect(linesTotalCents([{ amount: "150" }, { amount: "100.5" }, { amount: "" }, { amount: "abc" }])).toBe(25050n);
  // Free goods (no cost) by value → the "use by quantity" hint; no stock line → nothing to spread on.
  const free = { lines: INVOICE.lines.map((line) => ({ ...line, stockUnitCost: "0" })) };
  expect(previewAllocation(free, 15000n, "VALUE").status).toBe("noValue");
  expect(previewAllocation(free, 15000n, "QUANTITY").status).toBe("ok");
  expect(previewAllocation({ lines: [INVOICE.lines[2]] }, 15000n, "VALUE").status).toBe("noStock");
  // A rest that would go negative is fixed one cent at a time (the server's rule).
  expect(spreadCents(3n, [1n, 1n, 0n])).toEqual([2n, 1n, 0n]);
});

test("posted: 75 % / 25 % still in the warehouse → 92.50 on stock, 157.50 to the cost of sales", () => {
  const allocations = [
    { landedCost: "60.00", onHandShare: "0.75", stockCost: "45.00", cogsCost: "15.00" },
    { landedCost: "190.00", onHandShare: "0.25", stockCost: "47.50", cogsCost: "142.50" },
  ];
  expect(allocations.map((row) => onHandPercent(row.onHandShare))).toEqual(["75%", "25%"]);
  expect(onHandPercent("0.333333")).toBe("33.33%");
  expect(onHandPercent(null)).toBe("");
  const split = postedSplit(allocations);
  expect([centsText(split.stock), centsText(split.cogs)]).toEqual(["92.50", "157.50"]);
});
