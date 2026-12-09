// Plain helpers of دليل الاستخدام (/help): which entries the user sees, loading their text, the search. No React.
import { NAV_GROUPS } from "../../components/layout/sidebarGroups";
import { HELP_PAGES, loadHelpGroup } from "../../help/registry.js";
import { canOpenAnyPage, canOpenPage } from "../../routes/pagePermissions";
import { matchesAllWords } from "../../utils/search";

// The Sidebar groups with the help entries the user may open (ANY of the entry's paths: one entry may cover two
// screens, e.g. سندات القبض + سندات الصرف), in the Sidebar's order. Each page gets its card link (pageLink):
//   [{ id: "cash", title: "الخزنة", pages: [{ id: "vouchers", group, paths, pageLink: "/payment-vouchers" }] }, ...]
// Groups without such an entry are left out.
export function helpGroupsFor(user) {
  const pages = HELP_PAGES.filter((page) => canOpenAnyPage(user, page.paths)).map((page) => ({
    ...page,
    pageLink: pageLinkOf(page, user),
  }));
  return NAV_GROUPS.map((group) => ({
    id: group.id,
    title: group.title || "الرئيسية",
    pages: pages.filter((page) => page.group === group.id),
  })).filter((group) => group.pages.length > 0);
}

// The text of these groups (one lazy file each, downloaded together) → { entries: { [id]: entry }, glossary }.
export async function loadHelpTexts(groupIds) {
  const loaded = await Promise.all(groupIds.map((id) => loadHelpGroup(id)));
  return {
    entries: Object.assign({}, ...loaded.map((group) => group.entries)),
    glossary: loaded[0]?.glossary ?? {},
  };
}

// The search: every typed word in the title, the one-line summary, the summary or the entry's glossary words.
export function entryMatches(entry, glossary, search) {
  const termWords = entry.terms.map((key) => glossary[key]?.term ?? "").join(" ");
  return matchesAllWords(`${entry.title} ${entry.oneLine} ${entry.summary} ${termWords}`, search);
}

// The page link of a card ("افتح الصفحة"): the first path without a record id (":id") the user may open, or null
// (a statement needs a record: no link).
export function pageLinkOf(page, user) {
  return page.paths.find((path) => !path.includes(":id") && canOpenPage(user, path)) ?? null;
}
