// One group of the Sidebar (sidebarGroups.js NAV_GROUPS): its header + its links.
//
// Three ways it is drawn (the Sidebar chooses):
//   - desktop (lg and up): the title is a full-width button (title + the count of its visible links + a chevron
//     that turns when open). Closed = its links are NOT rendered. The untitled "الرئيسية" group has no button.
//   - desktop while "ابحث عن صفحة" has text: the title as plain text, the matching links always shown.
//   - tablet (below lg, icons only): no title, a thin divider between groups, every link shown (no collapsing).
//
// Usage:
//   <SidebarGroup group={group} index={index} isDesktop open={isOpen} searching={false} onToggle={() => toggle(group.id)} />
//
// Colors (prompt 102): CSS tokens only (index.css: chrome-fg, chrome-muted, chrome-hover, active …), so the same
// classes draw the dark Sidebar of the themes and the white one of «فاتح كلاسيك». Each group's icons get its SECTION
// color (utils/sectionColors.js): the light shade on a dark Sidebar, the solid one on a light Sidebar (`iconShade`).
// The active link = a filled gradient pill (active → active-end) whose text and icon are active-fg.
import { ChevronDown } from "lucide-react";
import { NavLink } from "react-router-dom";
import { SECTION_COLORS } from "../../utils/sectionColors";

// One link (also the Sidebar's fixed "دليل الاستخدام" at the bottom): icon + label (tablet: the icon, title = label).
// iconColor = the section color of its group (a CSS color); the active link's icon takes the pill's text color.
export function SidebarLink({ item, iconColor }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      title={item.label}
      className={({ isActive }) =>
        `flex items-center justify-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/70 lg:justify-start ${
          isActive
            ? "bg-linear-to-l from-active to-active-end text-active-fg shadow-active ltr:bg-linear-to-r"
            : "text-chrome-fg hover:bg-chrome-hover hover:text-chrome-strong"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={20} className="shrink-0" style={isActive ? undefined : { color: iconColor }} />
          <span className="hidden lg:inline">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

function SidebarGroup({ group, index, isDesktop, open, searching, iconShade, onToggle }) {
  const listId = `sidebar-group-${group.id}`;
  const collapsible = isDesktop && !searching && Boolean(group.title);
  const showLinks = !collapsible || open;

  return (
    <div className={index > 0 ? (isDesktop ? "mt-1" : "mt-3") : ""}>
      {!isDesktop && index > 0 && <hr className="mb-3 border-chrome-border" />}

      {collapsible && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={listId}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-start text-chrome-muted transition-colors outline-none hover:bg-chrome-hover focus-visible:ring-2 focus-visible:ring-accent/70"
        >
          <span className="flex-1 text-xs font-semibold">{group.title}</span>
          <span className="text-xs opacity-80">{group.items.length}</span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`shrink-0 opacity-80 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      )}
      {isDesktop && searching && group.title && (
        <p className="mb-1 px-3 pt-1 text-xs font-semibold text-chrome-muted">{group.title}</p>
      )}

      {showLinks && (
        <div id={listId} className={`space-y-1 ${collapsible ? "mt-1 mb-2" : ""}`}>
          {group.items.map((item) => (
            <SidebarLink key={item.path} item={item} iconColor={SECTION_COLORS[group.id]?.[iconShade]} />
          ))}
        </div>
      )}
    </div>
  );
}

export default SidebarGroup;
