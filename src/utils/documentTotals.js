// Live PREVIEW of a document's totals (quotations, invoices, returns) while the user types.
// The server computes the real totals; after saving the page always shows the server's values.
// Same formulas as the backend (Week 9: ../backend/doc/week9/tax-per-line.txt, calcDocumentTotals of
// src/utils/document/document-tax.ts): every LINE has its own tax rate.
//
//   line total    = quantity × price − line discount                 (4 decimals)
//                   line discount = percent of quantity × price, OR a fixed amount
//   subTotal      = round2(sum of the line totals)
//   discountValue = round2(subTotal × discountPercent / 100) in percent mode, round2(the amount) in amount mode,
//                   or the value given (a return: its share of the invoice discount, utils/documentReturns.js)
//   net           = subTotal − discountValue
//   groups        = the distinct line rates, ASCENDING; a group's weight = the sum of its line totals
//   taxableAmount = round2(net × weight / sum of the weights) for every group but the LAST one; the last (highest
//                   rate) takes the rest, so the groups always add up to net. All weights 0 → every group 0.
//   group tax     = round2(taxableAmount × rate / 100);  taxValue = the sum;  netTotal = net + taxValue
//   taxPercent    = the rate when there is ONE group, else null («متعددة»)
// ONE rate on every line = exactly the old one-rate formula (round2(net × rate / 100)).
// Rounding: half up (1.005 → 1.01), like the backend's ROUND_HALF_UP. The groups are computed in exact integers
// (BigInt): line totals in 1/10000, amounts in piasters (1/100), rates in 1/100 of a percent: no float halves.
//
// Usage:
//   const lineTotal = calcLineTotal({ quantity: "10", price: "150", discountType: "percent", discount: "" }); // 1500
//   const totals = calcDocumentTotals(
//     [{ lineTotal: 180, taxPercent: "14" }, { lineTotal: 650, taxPercent: "0" }],
//     { discountType: "percent", discount: "10" },          // or { discountValue: 36 } (a return's share)
//   );
//   // → { subTotal: 830, discountValue: 83, taxValue: 22.68, netTotal: 769.68, taxPercent: null,
//   //     taxes: [{ taxPercent: 0, taxableAmount: 585, taxValue: 0 }, { taxPercent: 14, taxableAmount: 162, taxValue: 22.68 }] }

// Text from an input → a number, or null when it is not a plain number ("" counts as 0 only where noted).
export function toNumber(text) {
  const value = String(text ?? "").trim();
  if (!/^\d+(\.\d+)?$/.test(value)) return null;
  return Number(value);
}

// Empty → 0 (an empty discount / rate means none).
function toNumberOrZero(text) {
  return String(text ?? "").trim() === "" ? 0 : toNumber(text);
}

// Half-up rounding without float surprises: 1.005 → 1.01 (plain Math.round(1.005 * 100) gives 1.00).
// toPrecision(15) first drops the binary noise of a float (1.0000499999999999 → 1.00005), then the number is
// shifted with an exponent STRING ("1.005e2" = 100.5 exactly) and rounded.
export function roundHalfUp(value, places) {
  if (!Number.isFinite(value)) return NaN;
  const sign = value < 0 ? -1 : 1;
  const clean = Number(Math.abs(value).toPrecision(15));
  const text = String(clean);
  // Very small / big numbers are written with an exponent already ("1e-7"): toFixed is enough there.
  if (text.includes("e")) return sign * Number(clean.toFixed(places));
  const shifted = Math.round(Number(`${text}e${places}`));
  return sign * Number(`${shifted}e-${places}`);
}

// One line → its total (4 decimals), or null when the quantity / price / discount is not a valid number.
// line = { quantity, price, discountType: "percent" | "amount", discount } (texts from the inputs).
export function calcLineTotal(line) {
  const quantity = toNumber(line.quantity);
  const price = toNumber(line.price);
  const discount = toNumberOrZero(line.discount);
  if (quantity === null || price === null || discount === null) return null;

  const gross = quantity * price;
  const lineDiscount = line.discountType === "amount" ? discount : (gross * discount) / 100;
  return roundHalfUp(gross - lineDiscount, 4);
}

// A number → an exact BigInt of its smallest unit, rounded half up first: (180.5, 4) → 1805000n, (14, 2) → 1400n.
function toUnits(value, places) {
  return BigInt(roundHalfUp(value, places).toFixed(places).replace(".", ""));
}

// a / b rounded half up (away from zero), both BigInt, b > 0.
function divHalfUp(a, b) {
  const negative = a < 0n;
  const size = negative ? -a : a;
  const quotient = size / b + ((size % b) * 2n >= b ? 1n : 0n);
  return negative ? -quotient : quotient;
}

function fromCents(cents) {
  return Number(cents) / 100;
}

// A line's rate (typed text "14", an API string "12.5" or a number) → a number; empty / invalid / outside 0 – 100 → 0
// (the form shows its own error under that cell).
function rateNumber(rate) {
  const value = typeof rate === "number" ? rate : toNumberOrZero(rate);
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : 0;
}

// The header discount in piasters. header = { discountType, discount } (texts; invalid → 0) or { discountValue }.
function discountCents(header, subTotal) {
  if (typeof header.discountValue === "number") return toUnits(header.discountValue, 2);
  const input = toNumberOrZero(header.discount) ?? 0;
  if (header.discountType === "amount") return toUnits(input, 2);
  return divHalfUp(subTotal * toUnits(input, 2), 10000n);
}

// The totals of a document from its lines. lines = [{ lineTotal: number | null, taxPercent }]: a line whose total
// can't be computed yet (null) is left out. header = { discountType: "percent" | "amount", discount } (the typed
// texts) or { discountValue: number } (a fixed amount already known: a return's share of the invoice discount).
// → { subTotal, discountValue, taxValue, netTotal, taxPercent (one rate) | null, taxes: [{ taxPercent,
//     taxableAmount, taxValue }] (one row per rate, ascending; [] without lines) } — all numbers.
export function calcDocumentTotals(lines, header = {}) {
  const rows = lines
    .filter((line) => typeof line.lineTotal === "number" && Number.isFinite(line.lineTotal))
    .map((line) => ({ weight: toUnits(line.lineTotal, 4), rate: toUnits(rateNumber(line.taxPercent), 2) }));

  const sumWeights = rows.reduce((sum, row) => sum + row.weight, 0n);
  const subTotal = divHalfUp(sumWeights, 100n);
  const discount = discountCents(header, subTotal);
  const net = subTotal - discount;

  const weights = new Map();
  for (const row of rows) weights.set(row.rate, (weights.get(row.rate) ?? 0n) + row.weight);
  const rates = [...weights.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  let left = net;
  let taxTotal = 0n;
  const taxes = rates.map((rate, index) => {
    let part = 0n;
    if (sumWeights !== 0n) part = index === rates.length - 1 ? left : divHalfUp(net * weights.get(rate), sumWeights);
    left -= part;
    const tax = divHalfUp(part * rate, 10000n);
    taxTotal += tax;
    return { taxPercent: Number(rate) / 100, taxableAmount: fromCents(part), taxValue: fromCents(tax) };
  });

  return {
    subTotal: fromCents(subTotal),
    discountValue: fromCents(discount),
    taxValue: fromCents(taxTotal),
    netTotal: fromCents(net + taxTotal),
    taxPercent: rates.length === 1 ? Number(rates[0]) / 100 : null,
    taxes,
  };
}
