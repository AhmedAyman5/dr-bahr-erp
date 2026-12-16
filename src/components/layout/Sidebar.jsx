// Side navigation. The links and their order (by daily use) live in sidebarGroups.js (NAV_GROUPS): to add a page
// link, add one item to the right group. Only the links the user may open are shown; empty groups are hidden.
//
// Desktop (lg and up):
//   - Collapsible groups (SidebarGroup): several may be open at once. The group of the CURRENT page opens by itself
//     whenever the route moves to one of its pages (also from a link inside a page, or another page of the same
//     group); the user may close it while on that page: it stays closed until the route changes again.
//   - A click on a group button toggles it in the set SHOWN as open (saved groups + the auto-opened group of the
//     current page) and saves that whole set per user (services/sidebarState.js): on /sales-invoices, opening
//     "المخزون" saves both. Nothing saved yet → DEFAULT_OPEN_GROUPS ("المبيعات") + the current page's group.
//     Unknown saved ids are ignored.
//   - "ابحث عن صفحة" (sticky at the top of <nav>): typing filters the links by label (matchesAllWords); every group
//     with a match is shown open (the saved state is not changed), "مفيش صفحة بالاسم ده" when nothing matches.
//     Enter → opens the first match and clears the box · Escape → clears it · cleared → the saved state again.
// Tablet (below lg): icons only, no titles, no search and NO collapsing: every allowed icon, a divider between groups.
// At the bottom, outside the scrolling groups: "دليل الاستخدام" (HELP_LINK), always shown, never collapsed or searched.
// The brand on top (prompt 90): the company's logo + name from the settings (useBrand), else AXON; a long name stays on
// one line, cut with "…" (the whole name in the tooltip); tablet: the logo only. A settings save changes it at once.
// Colors (prompt 102): the theme's CHROME tokens (index.css): a dark vertical gradient in the themes, white in «فاتح
// كلاسيك»; the icons in their section color (light shade on dark, solid on light: useTheme().darkChrome).
import { useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useBrand from "../../hooks/useBrand";
import useCompanySettings from "../../hooks/useCompanySettings";
import useSessionUser from "../../hooks/useSessionUser";
import useTheme from "../../hooks/useTheme";
import { getOpenGroups, saveOpenGroups } from "../../services/sidebarState";
import SearchInput from "../ui/SearchInput";
import { SECTION_COLORS } from "../../utils/sectionColors";
import SidebarGroup, { SidebarLink } from "./SidebarGroup";
import { DEFAULT_OPEN_GROUPS, HELP_LINK, HOME_GROUP_ID, groupOfPath, knownGroupIds, visibleGroups } from "./sidebarGroups";

// Tailwind's lg breakpoint (64rem = 1024px): the width where the Sidebar shows its labels.
const DESKTOP_QUERY = "(min-width: 64rem)";

function subscribeToWidth(callback) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function isDesktopNow() {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

// The open group ids when the Sidebar appears: the saved ones (or the default) + the current page's group.
function initialOpenGroups(userId, currentGroup) {
  const saved = userId ? getOpenGroups(userId) : null;
  const ids = saved ? knownGroupIds(saved) : DEFAULT_OPEN_GROUPS;
  return currentGroup && !ids.includes(currentGroup) ? [...ids, currentGroup] : ids;
}

// The links + the search. Rendered with key = the user's id, so another user starts from his own saved groups.
function SidebarNav({ user }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isDesktop = useSyncExternalStore(subscribeToWidth, isDesktopNow);
  const { darkChrome } = useTheme();
  const iconShade = darkChrome ? "light" : "solid";
  // The collapsible group of the current page (the home group never collapses: none).
  const routeGroup = groupOfPath(pathname);
  const currentGroup = routeGroup === HOME_GROUP_ID ? null : routeGroup;

  const [openIds, setOpenIds] = useState(() => initialOpenGroups(user?.id, currentGroup));
  const [lastPathname, setLastPathname] = useState(pathname);
  const [search, setSearch] = useState("");

  // The route moved to another page: open its group (adjusted while rendering, React's "previous value" pattern).
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (currentGroup && !openIds.includes(currentGroup)) setOpenIds([...openIds, currentGroup]);
  }

  const searching = isDesktop && search.trim() !== "";
  const groups = visibleGroups(user, searching ? search : "");

  // openIds = the groups shown open (saved + auto-opened): the whole set is saved.
  function toggleGroup(id) {
    const next = openIds.includes(id) ? openIds.filter((openId) => openId !== id) : [...openIds, id];
    setOpenIds(next);
    if (user?.id) saveOpenGroups(user.id, next);
  }

  function handleSearchKey(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      setSearch("");
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const firstMatch = searching ? groups[0]?.items[0] : null;
      if (!firstMatch) return;
      setSearch("");
      navigate(firstMatch.path);
    }
  }

  return (
    <nav className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {/* -top-3: stuck at the scroll box edge (its p-3 would otherwise push it 12px down, over the first link). */}
        {isDesktop && (
          <div className="sticky -top-3 z-10 -mx-3 -mt-3 mb-2 bg-chrome px-3 pt-3 pb-2">
            <SearchInput
              tone={darkChrome ? "chrome" : "light"}
              value={search}
              onChange={setSearch}
              onKeyDown={handleSearchKey}
              placeholder="ابحث عن صفحة"
              aria-label="ابحث عن صفحة"
            />
          </div>
        )}

        {groups.map((group, index) => (
          <SidebarGroup
            key={group.id}
            group={group}
            index={index}
            isDesktop={isDesktop}
            open={openIds.includes(group.id)}
            searching={searching}
            iconShade={iconShade}
            onToggle={() => toggleGroup(group.id)}
          />
        ))}

        {searching && groups.length === 0 && <p className="px-3 py-2 text-sm text-chrome-muted">مفيش صفحة بالاسم ده</p>}
      </div>

      <div className="shrink-0 border-t border-chrome-border p-3">
        <SidebarLink item={HELP_LINK} iconColor={SECTION_COLORS.home[iconShade]} />
      </div>
    </nav>
  );
}

function Sidebar() {
  const user = useSessionUser();
  useCompanySettings(); // loads the settings once per page load: the brand follows them (services/brand.js)
  const brand = useBrand();

  return (
    <aside className="flex h-full w-20 shrink-0 flex-col border-e border-chrome-border bg-linear-to-b from-chrome to-chrome-end lg:w-64 print:hidden">
      <div className="flex h-16 shrink-0 items-center justify-center gap-3 border-b border-chrome-border px-4 lg:justify-start">
        <img src={brand.logo} alt={brand.name} title={brand.name} className="h-10 w-10 shrink-0 object-contain" />
        <span className="hidden min-w-0 truncate text-lg font-bold text-chrome-strong lg:block" title={brand.name} data-brand-name>
          {brand.name}
        </span>
      </div>

      <SidebarNav key={user?.id ?? "no-user"} user={user} />
    </aside>
  );
}

export default Sidebar;
