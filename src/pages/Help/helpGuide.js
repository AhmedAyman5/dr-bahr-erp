// Plain helpers of دليل الاستخدام (/help): which entries the user sees, loading their text, the search. No React.
import { NAV_GROUPS } from "../../components/layout/sidebarGroups";
import { HELP_PAGES, loadHelpGroup } from "../../help/registry.js";
import { canOpenPage } from "../../routes/pagePermissions";
import { matchesAllWords } from "../../utils/search";

// The Sidebar groups with the help entries the user may open (the entry's FIRST path), in the Sidebar's order:
//   [{ id: "sales", title: "المبيعات", pages: [{ id: "sales-invoices", group, paths }, ...] }, ...]
// Groups without such an entry are left out.
export function helpGroupsFor(user) {
  const pages = HELP_PAGES.filter((page) => canOpenPage(user, page.paths[0]));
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

// The page link of a card ("افتح الصفحة"): the entry's first path, unless it needs a record id.
export function pageLinkOf(page) {
  const path = page.paths[0];
  return path.includes(":id") ? null : path;
}
