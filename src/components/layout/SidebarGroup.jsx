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
import { ChevronDown } from "lucide-react";
import { NavLink } from "react-router-dom";

// One link (also the Sidebar's fixed "دليل الاستخدام" at the bottom): icon + label (tablet: the icon, title = label).
export function SidebarLink({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      title={item.label}
      className={({ isActive }) =>
        `flex items-center justify-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/40 lg:justify-start ${
          isActive ? "bg-primary-soft text-primary" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        }`
      }
    >
      <Icon size={20} className="shrink-0" />
      <span className="hidden lg:inline">{item.label}</span>
    </NavLink>
  );
}

function SidebarGroup({ group, index, isDesktop, open, searching, onToggle }) {
  const listId = `sidebar-group-${group.id}`;
  const collapsible = isDesktop && !searching && Boolean(group.title);
  const showLinks = !collapsible || open;

  return (
    <div className={index > 0 ? (isDesktop ? "mt-1" : "mt-3") : ""}>
      {!isDesktop && index > 0 && <hr className="mb-3 border-slate-200" />}

      {collapsible && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={listId}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-start transition-colors outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <span className="flex-1 text-xs font-semibold text-slate-500">{group.title}</span>
          <span className="text-xs text-slate-400">{group.items.length}</span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      )}
      {isDesktop && searching && group.title && (
        <p className="mb-1 px-3 pt-1 text-xs font-semibold text-slate-500">{group.title}</p>
      )}

      {showLinks && (
        <div id={listId} className={`space-y-1 ${collapsible ? "mt-1 mb-2" : ""}`}>
          {group.items.map((item) => (
            <SidebarLink key={item.path} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

export default SidebarGroup;
