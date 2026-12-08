// Node-only checks of src/utils/amountInWords.js (no page): the "المبلغ بالحروف" of the printed documents.
import { test, expect } from "@playwright/test";
import { amountInWords } from "../src/utils/amountInWords.js";

const EGP = { name: "جنيه مصري" };

test("whole numbers in Arabic words (no currency)", () => {
  const cases = {
    0: "صفر",
    1: "واحد",
    2: "اثنان",
    11: "أحد عشر",
    12: "اثنا عشر",
    20: "عشرون",
    21: "واحد وعشرون",
    100: "مائة",
    200: "مئتان",
    300: "ثلاثمائة",
    1000: "ألف",
    2000: "ألفان",
    3000: "ثلاثة آلاف",
    11000: "أحد عشر ألفًا",
    100000: "مائة ألف",
    1000000: "مليون",
    2000000: "مليونان",
  };
  for (const [amount, words] of Object.entries(cases)) {
    expect(amountInWords(amount, null), amount).toBe(words);
  }
});

test("amounts with a fraction and the currency name", () => {
  expect(amountInWords("1539.88", EGP)).toBe("ألف وخمسمائة وتسعة وثلاثون جنيه مصري و 88/100");
  expect(amountInWords("974.70", EGP)).toBe("تسعمائة وأربعة وسبعون جنيه مصري و 70/100");
  // The server's string without the trailing zero.
  expect(amountInWords("974.7", EGP)).toBe("تسعمائة وأربعة وسبعون جنيه مصري و 70/100");
  expect(amountInWords("1234567.05", EGP)).toBe(
    "مليون ومئتان وأربعة وثلاثون ألفًا وخمسمائة وسبعة وستون جنيه مصري و 05/100",
  );
  // 00 is left out; an unknown currency → no unit.
  expect(amountInWords("1500.00", EGP)).toBe("ألف وخمسمائة جنيه مصري");
  expect(amountInWords("10", { name: "" })).toBe("عشرة");
});

test("more forms: hundreds of thousands, millions, teens", () => {
  expect(amountInWords("13", null)).toBe("ثلاثة عشر");
  expect(amountInWords("200000", null)).toBe("مئتا ألف");
  expect(amountInWords("105000", null)).toBe("مائة وخمسة آلاف");
  expect(amountInWords("10000", null)).toBe("عشرة آلاف");
  expect(amountInWords("3000000", null)).toBe("ثلاثة ملايين");
  expect(amountInWords("999999999", null)).toBe(
    "تسعمائة وتسعة وتسعون مليونًا وتسعمائة وتسعة وتسعون ألفًا وتسعمائة وتسعة وتسعون",
  );
});

test("invalid or too big → empty text", () => {
  expect(amountInWords("abc", EGP)).toBe("");
  expect(amountInWords("", EGP)).toBe("");
  expect(amountInWords(null, EGP)).toBe("");
  expect(amountInWords("1000000000", EGP)).toBe("");
});
