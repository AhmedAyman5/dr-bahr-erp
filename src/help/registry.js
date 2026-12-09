// The help registry ("?" next to a page title + دليل الاستخدام /help). SMALL on purpose: it is in the main bundle,
// so it holds only ids, Sidebar groups and paths — never text. The text of each group is its own lazy file
// (content/<group>.js, loaded the first time a "?" of that group is clicked) + the shared glossary (terms.js).
// How to write the text: STYLE_GUIDE.md. Coverage: e2e/help-content.spec.js lists the pages still without an entry.
//
// A new entry = one line here (id, the Sidebar group id of components/layout/sidebarGroups.js, its path patterns)
// + the same id in content/<group>.js (+ a loader below for a new group).
// Paths use the patterns of routes/pagePermissions.js (":id" = any part); the LONGEST pattern wins (utils/pathMatch).
// The FIRST path is the page itself: /help links to it ("افتح الصفحة") and shows the entry only when the user may
// open it.
import { longestMatch } from "../utils/pathMatch.js";

export const HELP_PAGES = [
  {
    id: "sales-invoices",
    group: "sales",
    paths: ["/sales-invoices", "/sales-invoices/new", "/sales-invoices/:id", "/sales-invoices/:id/edit"],
  },
  {
    id: "sales-quotations",
    group: "sales",
    paths: ["/sales-quotations", "/sales-quotations/new", "/sales-quotations/:id", "/sales-quotations/:id/edit"],
  },
  {
    id: "sales-returns",
    group: "sales",
    paths: ["/sales-returns", "/sales-returns/new", "/sales-returns/:id", "/sales-returns/:id/edit"],
  },
];

// One lazy file per group (Vite makes each import() its own chunk).
const GROUP_LOADERS = {
  sales: () => import("./content/sales.js"),
};

// [pattern, entry] pairs for longestMatch.
const RULES = HELP_PAGES.flatMap((page) => page.paths.map((path) => [path, page]));

// The help entry of a page, or null: getHelpPage("/sales-invoices/x1/edit") → { id: "sales-invoices", group, paths }.
// The home page "/" and pages without an entry → null.
export function getHelpPage(pathname) {
  const match = longestMatch(RULES, pathname);
  return match.found ? match.value : null;
}

// The id only: getHelpId("/sales-returns/new") → "sales-returns" (null = no entry).
export function getHelpId(pathname) {
  return getHelpPage(pathname)?.id ?? null;
}

// The groups that have at least one entry, without repeats.
export function helpGroups() {
  return [...new Set(HELP_PAGES.map((page) => page.group))];
}

// → { entries: { [id]: entry }, glossary } of one group (the first call downloads its file).
export async function loadHelpGroup(group) {
  const module = await GROUP_LOADERS[group]();
  return { entries: module.default, glossary: module.GLOSSARY };
}
