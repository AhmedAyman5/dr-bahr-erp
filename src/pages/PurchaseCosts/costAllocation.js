// The allocation of a purchase cost (التوزيع على الأصناف) — plain functions, no React, no API, exact (BigInt cents).
// The rule (../backend/doc/week10/landed-cost.txt §1–2, week10flow §9), the SAME as the server's:
//   only the invoice's STOCK lines (a SERVICE line never takes a share), in the invoice-line id order (plain string
//   order); weight = VALUE: stockUnitCost × baseQuantity · QUANTITY: baseQuantity;
//   every line but the last = round half up 2 decimals of total × weight / Σ weights; the LAST takes the rest; a
//   negative rest (rare) takes cents back from the lines before it, one at a time from the end.
// It is a PREVIEW while the user types: after a save the server's "allocations" are shown instead.
//
// Usage:
//   previewAllocation(invoice, "250", "VALUE")
//     → { status: "ok", rows: [{ id, product, baseQuantity, landedCost: "60.00" }, …] }
//     status "noStock" (no stock line) · "noValue" (every weight 0 by VALUE: «بالكمية») · "noCost" (no stockUnitCost:
//     the user has no cost.view) → rows without landedCost (product + quantity only).
//   linesTotalCents(form.lines) → 25000n (the typed amounts; an empty / invalid amount counts 0)
//   centsText(9250n) → "92.50" · onHandPercent("0.75") → "75%" · postedSplit(allocations) → { stock, cogs } (cents)

// "12.5" → 125000n at 4 places; rounded half up when the text has more decimals; not a number → null.
export function toUnits(text, places) {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(String(text ?? "").trim());
  if (!match || (match[1] === "" && !match[2])) return null;
  const fraction = match[2] ?? "";
  const kept = (fraction + "0".repeat(places)).slice(0, places);
  const units = BigInt(`${match[1] || "0"}${kept}`);
  return fraction.length > places && Number(fraction[places]) >= 5 ? units + 1n : units;
}

// a / b rounded half up, both BigInt, a ≥ 0, b > 0.
function divHalfUp(a, b) {
  return a / b + ((a % b) * 2n >= b ? 1n : 0n);
}

export function centsText(cents) {
  const negative = cents < 0n;
  const size = negative ? -cents : cents;
  const text = `${size / 100n}.${String(size % 100n).padStart(2, "0")}`;
  return negative ? `-${text}` : text;
}

const isFilledAmount = (text) => String(text ?? "").trim() !== "";

// The sum of the typed line amounts in cents (the form's «الإجمالي» preview). An invalid amount counts 0 (the form
// shows its own error under it).
export function linesTotalCents(lines) {
  return lines.reduce((sum, line) => {
    if (!isFilledAmount(line.amount)) return sum;
    const cents = toUnits(line.amount, 2);
    return cents === null ? sum : sum + cents;
  }, 0n);
}

// The invoice's stock lines in the invoice-line id order (the server's order).
export function stockLines(invoice) {
  return (invoice?.lines ?? [])
    .filter((line) => line.product?.itemType !== "SERVICE")
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

// total (BigInt cents) over the weights (BigInt, same scale): spreadByWeight + the negative-rest rule of allocate().
export function spreadCents(total, weights) {
  const sum = weights.reduce((a, w) => a + w, 0n);
  const parts = [];
  let given = 0n;
  for (let i = 0; i < weights.length - 1; i += 1) {
    const part = sum === 0n ? 0n : divHalfUp(total * weights[i], sum);
    parts.push(part);
    given += part;
  }
  parts.push(total - given);
  const last = parts.length - 1;
  for (let i = last - 1; i >= 0 && parts[last] < 0n; i -= 1) {
    while (parts[last] < 0n && parts[i] > 0n) {
      parts[i] -= 1n;
      parts[last] += 1n;
    }
  }
  return parts;
}

function weightOf(line, method) {
  const quantity = toUnits(line.baseQuantity, 4) ?? 0n;
  if (method === "QUANTITY") return quantity;
  const unitCost = toUnits(line.stockUnitCost, 4);
  return unitCost === null ? null : quantity * unitCost;
}

// invoice = GET /purchase-invoices/:id (lines with id, product, baseQuantity, stockUnitCost); total = the typed total
// (text or BigInt cents); method = "VALUE" | "QUANTITY".
export function previewAllocation(invoice, total, method) {
  const lines = stockLines(invoice);
  const plainRows = lines.map((line) => ({ id: line.id, product: line.product, baseQuantity: line.baseQuantity }));
  if (lines.length === 0) return { status: "noStock", rows: [] };
  const weights = lines.map((line) => weightOf(line, method));
  if (weights.some((weight) => weight === null)) return { status: "noCost", rows: plainRows };
  if (weights.every((weight) => weight <= 0n)) return { status: "noValue", rows: plainRows };
  const totalCents = typeof total === "bigint" ? total : (toUnits(total, 2) ?? 0n);
  const parts = spreadCents(totalCents, weights);
  return { status: "ok", rows: plainRows.map((row, index) => ({ ...row, landedCost: centsText(parts[index]) })) };
}

// "0.75" → "75%" · "1" → "100%" · "0.333333" → "33.33%" · null → "" (a DRAFT: set on post).
export function onHandPercent(share) {
  if (share === null || share === undefined || share === "") return "";
  return `${Number((Number(share) * 100).toFixed(2))}%`;
}

// The sums of a POSTED document's split, in cents. The answer has no header sums for stockCost / cogsCost, so the
// page adds the rows here for its one totals row + the line under the table (the server's own numbers, summed
// exactly; nothing else is computed). Absent keys (no cost.view) count 0 — the page never shows them then.
export function postedSplit(allocations) {
  return (allocations ?? []).reduce(
    (sums, row) => ({
      stock: sums.stock + (toUnits(row.stockCost, 2) ?? 0n),
      cogs: sums.cogs + (toUnits(row.cogsCost, 2) ?? 0n),
    }),
    { stock: 0n, cogs: 0n },
  );
}
