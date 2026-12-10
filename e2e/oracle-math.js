// The MONEY ORACLE's arithmetic (prompt 73): exact decimals on BigInt, never JS floats, never app code.
//
// A value is a BigInt in units of 10^-8 (8 decimals: every product of two 4-decimal numbers is exact). The docs'
// rounding is HALF UP (doc/week2/00-overview.txt "Totals are computed by the server", week2flow §9, week4flow §9 "m2"):
//   d("12.5")            → the value of a decimal string / number
//   add(a, b, …) · sub(a, b) · mul(a, b) (exact) · div(a, b, places) (half up, places decimals)
//   r2(a) / r4(a)         → rounded half up to 2 / 4 decimals
//   s2(a) / s4(a)         → "12.50" / "12.5000": compare with an API string through same(api, oracle)
//   same(apiString, value) → the API string means exactly this value (trailing zeros ignored)
const SCALE = 10n ** 8n;

// "12.345" / 12.345 / -0.5 → BigInt units of 10^-8 (exact for up to 8 decimals; more → an error, never a guess).
export function d(value) {
  if (typeof value === "bigint") return value;
  const text = String(value).trim();
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new Error(`oracle: not a decimal "${text}"`);
  const [, minus, whole, fraction = ""] = match;
  if (fraction.length > 8) throw new Error(`oracle: more than 8 decimals in "${text}"`);
  const units = BigInt(whole) * SCALE + BigInt(fraction.padEnd(8, "0"));
  return minus ? -units : units;
}

export const add = (...values) => values.reduce((sum, value) => sum + d(value), 0n);
export const sub = (a, b) => d(a) - d(b);
export const neg = (a) => -d(a);

// a ÷ b as an exact fraction, rounded half up (away from zero on .5) to `places` decimals.
function roundFraction(numerator, denominator, places) {
  if (denominator === 0n) throw new Error("oracle: division by zero");
  if (denominator < 0n) {
    numerator = -numerator;
    denominator = -denominator;
  }
  const step = 10n ** BigInt(8 - places); // units of 10^-8 in one unit of the last kept decimal
  const negative = numerator < 0n;
  const absolute = negative ? -numerator : numerator;
  const divisor = denominator * step;
  let quotient = absolute / divisor;
  const remainder = absolute % divisor;
  if (remainder * 2n >= divisor) quotient += 1n;
  const result = quotient * step;
  return negative ? -result : result;
}

// a × b, exact (8 decimals are enough for 4-decimal × 4-decimal); more digits are rounded half up at 8.
export function mul(a, b) {
  return roundFraction(d(a) * d(b), SCALE, 8);
}

// a ÷ b rounded half up to `places` decimals (default 8).
export function div(a, b, places = 8) {
  return roundFraction(d(a) * SCALE, d(b), places);
}

// (a × b) ÷ c in ONE rounding (a rational formula, e.g. subTotal × invoiceDiscount ÷ invoiceSubTotal).
export function mulDiv(a, b, c, places) {
  return roundFraction(d(a) * d(b), d(c), places);
}

export const r2 = (a) => roundFraction(d(a), 1n, 2);
export const r4 = (a) => roundFraction(d(a), 1n, 4);

function fixed(a, places) {
  const value = roundFraction(d(a), 1n, places);
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / SCALE;
  const fraction = String(absolute % SCALE).padStart(8, "0").slice(0, places);
  return `${negative ? "-" : ""}${whole}${places ? `.${fraction}` : ""}`;
}

export const s2 = (a) => fixed(a, 2);
export const s4 = (a) => fixed(a, 4);
export const max = (a, b) => (d(a) > d(b) ? d(a) : d(b));

// The API answers "12.5" / "12.50" / "12.5000": equal when the value is the same.
export function same(apiValue, oracleValue) {
  return apiValue !== null && apiValue !== undefined && d(apiValue) === d(oracleValue);
}

// A value for the log: a BigInt → its shortest decimal ("12.5", "-3"), anything else as is.
function show(value) {
  if (typeof value !== "bigint") return String(value);
  const text = s4(value);
  return text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;
}

// The running log of every compared number (oracle / API / screen), printed by the spec and copied to
// e2e/WEEK7_TEST_LOG.md: rows of [label, oracle, api, screen].
export function createLedgerLog(title) {
  const rows = [];
  return {
    rows,
    // Records one compared number. screen is optional (a value with no screen).
    add(label, oracle, api, screen = "") {
      rows.push([label, show(oracle), show(api), screen]);
    },
    print() {
      console.log(`\n[oracle] ${title}\n| number | oracle | API | screen |\n|---|---|---|---|`);
      for (const [label, oracle, api, screen] of rows) console.log(`| ${label} | ${oracle} | ${api} | ${screen} |`);
    },
  };
}
