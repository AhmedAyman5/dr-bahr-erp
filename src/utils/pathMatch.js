// Path patterns like "/sales-invoices/:id/edit" (plain, no React). Two users: routes/pagePermissions.js (which
// permission a page needs) and help/registry.js (which help entry a page has).
//
// A pattern covers a path when every part is equal (":id" = any one part) and it also covers its sub-pages:
//   patternMatches(toParts("/products"), toParts("/products/123"))                → true
//   patternMatches(toParts("/sales-invoices/:id/edit"), toParts("/sales-invoices/x1/edit")) → true
// When several patterns cover a path, the LONGEST one wins (longestMatch).

// The path parts, without a query string or a hash ("/journal-entries?sourceType=SI" → ["journal-entries"]).
export function toParts(path) {
  return path.split(/[?#]/)[0].split("/").filter(Boolean);
}

// Does the pattern cover these path parts (the page itself or one of its sub-pages)?
export function patternMatches(patternParts, pathParts) {
  if (patternParts.length > pathParts.length) return false;
  return patternParts.every((part, index) => part === ":id" || part === pathParts[index]);
}

// rules = [[pattern, value], ...] → the value of the longest pattern that covers `pathname`
// ({ found: true, value }), or { found: false } when none does. Two patterns of the same length: the first wins.
//   longestMatch([["/sales-invoices", "view"], ["/sales-invoices/:id/edit", "create"]], "/sales-invoices/x1/edit")
//     → { found: true, value: "create" }
export function longestMatch(rules, pathname) {
  const pathParts = toParts(pathname);
  let best = null;
  for (const [pattern, value] of rules) {
    const patternParts = toParts(pattern);
    if (patternMatches(patternParts, pathParts) && (!best || patternParts.length > best.length)) {
      best = { length: patternParts.length, value };
    }
  }
  return best ? { found: true, value: best.value } : { found: false };
}
