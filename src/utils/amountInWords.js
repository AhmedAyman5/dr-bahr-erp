// A money amount in Arabic words, for printed documents ("المبلغ بالحروف", a voucher's "فقط … لا غير").
//
// Usage:
//   amountInWords("1539.88", { name: "جنيه مصري" })  → "ألف وخمسمائة وتسعة وثلاثون جنيه مصري و 88/100"
//   amountInWords("974.70", currency)                → "تسعمائة وأربعة وسبعون جنيه مصري و 70/100"
//   amountInWords("1000", null)                      → "ألف"  (no currency name → no unit)
//   amountInWords("0")                               → "صفر"
// The amount is the SERVER's string: it is split as text (no float math). The fraction is the first two decimals
// ("974.7" → 70); 00 is left out. Up to 999,999,999; a bigger or invalid amount → "" (the caller prints nothing).
const ONES = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
const TENS = ["", "عشرة", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const HUNDREDS = ["", "مائة", "مئتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];

// The scales: [one, two, 3–10 (plural), 11–99 (accusative), 100s (genitive after the hundreds)].
const THOUSANDS = { one: "ألف", two: "ألفان", plural: "آلاف", accusative: "ألفًا", genitive: "ألف" };
const MILLIONS = { one: "مليون", two: "مليونان", plural: "ملايين", accusative: "مليونًا", genitive: "مليون" };

const JOIN = " و";

// 1–99: "أحد عشر", "اثنا عشر", "ثلاثة عشر", "واحد وعشرون".
function belowHundred(n) {
  if (n < 10) return ONES[n];
  if (n === 10) return TENS[1];
  if (n === 11) return "أحد عشر";
  if (n === 12) return "اثنا عشر";
  if (n < 20) return `${ONES[n % 10]} عشر`;
  const ones = n % 10;
  return ones ? `${ONES[ones]}${JOIN}${TENS[Math.floor(n / 10)]}` : TENS[Math.floor(n / 10)];
}

// 1–999: "خمسمائة وتسعة وثلاثون".
function belowThousand(n) {
  const parts = [HUNDREDS[Math.floor(n / 100)], n % 100 ? belowHundred(n % 100) : ""];
  return parts.filter(Boolean).join(JOIN);
}

// count (1–999) of a scale: "ألف", "ألفان", "ثلاثة آلاف", "أحد عشر ألفًا", "مائة ألف", "مئتا ألف",
// "مائة وخمسة آلاف". The noun follows the last two digits.
function scaleWords(count, scale) {
  const hundreds = Math.floor(count / 100);
  const rest = count % 100;
  if (rest === 0) {
    // 200 before a noun is "مئتا" (مئتا ألف).
    const head = hundreds === 2 ? "مئتا" : HUNDREDS[hundreds];
    return `${head} ${scale.genitive}`;
  }
  const prefix = hundreds ? `${HUNDREDS[hundreds]}${JOIN}` : "";
  if (rest === 1) return `${prefix}${scale.one}`;
  if (rest === 2) return `${prefix}${scale.two}`;
  if (rest <= 10) return `${prefix}${belowHundred(rest)} ${scale.plural}`;
  return `${prefix}${belowHundred(rest)} ${scale.accusative}`;
}

// A whole number 0–999,999,999 in words.
function integerWords(n) {
  if (n === 0) return "صفر";
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  const parts = [
    millions ? scaleWords(millions, MILLIONS) : "",
    thousands ? scaleWords(thousands, THOUSANDS) : "",
    rest ? belowThousand(rest) : "",
  ];
  return parts.filter(Boolean).join(JOIN);
}

export function amountInWords(amount, currency) {
  const match = /^\s*(-?)(\d+)(?:\.(\d*))?\s*$/.exec(String(amount ?? ""));
  if (!match) return "";
  const [, minus, integerText, fractionText = ""] = match;
  const integer = Number(integerText);
  if (integer > 999_999_999) return "";

  const fraction = `${fractionText}00`.slice(0, 2);
  const unit = currency?.name ? ` ${currency.name}` : "";
  const cents = fraction === "00" ? "" : ` و ${fraction}/100`;
  const sign = minus && (integer > 0 || cents) ? "سالب " : "";
  return `${sign}${integerWords(integer)}${unit}${cents}`;
}
