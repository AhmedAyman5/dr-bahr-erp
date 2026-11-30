// Arabic-aware text search (client side): SearchSelect, the chart of accounts tree.
//
// normalizeSearchText: lower case, Western digits, no tashkeel / tatweel, one form per Arabic letter:
//   normalizeSearchText("الأصول المتداولة") → "الاصول المتداوله"
//   normalizeSearchText("فاتورة ١٢")          → "فاتوره 12"
//   normalizeSearchText("مُصْطَفى")            → "مصطفي"
//
// matchesAllWords(text, query): every typed word (split on spaces) must be found in the text, both normalized:
//   matchesAllWords("11 الأصول المتداولة", "اصول متداوله") → true
//   matchesAllWords("1101 الخزنة الرئيسية", "خزنه بنك")     → false
//   matchesAllWords(anything, "")                          → true (no words = no filter)

// For searching: lower case, Western digits, one form per Arabic letter, no diacritics / tatweel.
export function normalizeSearchText(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

export function matchesAllWords(text, query) {
  const normalized = normalizeSearchText(text);
  const words = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  return words.every((word) => normalized.includes(word));
}
