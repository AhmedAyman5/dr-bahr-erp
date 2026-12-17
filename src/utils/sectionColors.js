// The colors of the app's PLACES and MEANINGS, for ICONS only (and the light card tints that go with them). Never a
// status: posted / cancelled / warnings in text keep their own colors (StatusBadge, Alert, amber hints, red errors).
//
// 1) SECTION_COLORS: each part of the app (a Sidebar group, components/layout/sidebarGroups.js) has two shades:
//      light = on the dark Sidebar of the themes · solid = on a light background (the classic Sidebar, a page, a card).
//    They are the same in every theme; only "home" follows the theme (its accent on dark, its primary on light).
// 2) BADGE_COLORS: the gradients of components/ui/IconBadge (from → to, a white icon ≥ 3:1 on both ends), by a
//    section id (the page's place: PageHeader, card titles, empty states) or a MEANING key (the Dashboard's KPIs,
//    a confirm): sales emerald · purchases orange · cash gold · parties blue · stock teal · fleet copper · hr lime ·
//    reports pink · accounting indigo · setup slate · admin cyan · profit gold · money blue · warning amber (warning content
//    only) · danger red · success green · neutral slate · primary / home = the theme's primary.
//
// Usage:
//   const color = SECTION_COLORS.sales.light;              // "#34D399"
//   const section = getSectionForPath("/sales-invoices/5"); // { id: "sales", light, solid } (null: no section)
//   const page = getPageBadge("/sales-invoices/5");         // { color: "sales", icon: ReceiptText } (null: none)
//   <section style={tintStyle("sales")}>…</section>         // a card tinted with the sales color
import { HELP_LINK, isInside, linkOfPath } from "../components/layout/sidebarGroups";

export const SECTION_COLORS = {
  home: { light: "var(--color-accent)", solid: "var(--color-primary)" },
  sales: { light: "#34D399", solid: "#047857" }, // emerald
  purchases: { light: "#FB923C", solid: "#C2410C" }, // orange
  cash: { light: "#FACC15", solid: "#A16207" }, // gold
  parties: { light: "#60A5FA", solid: "#2563EB" }, // blue
  stock: { light: "#2DD4BF", solid: "#0F766E" }, // teal
  fleet: { light: "#E0A47A", solid: "#A0522D" }, // copper
  hr: { light: "#A3E635", solid: "#65A30D" }, // lime (Week 11: الموارد البشرية)
  reports: { light: "#F472B6", solid: "#DB2777" }, // pink
  accounting: { light: "#A5B4FC", solid: "#4F46E5" }, // indigo
  setup: { light: "#CBD5E1", solid: "#475569" }, // slate
  admin: { light: "#67E8F9", solid: "#0E7490" }, // cyan
};

// Plain hex on purpose (never the slate tokens, which the themes override). White on `from` ≥ 3:1, on `to` ≥ 4.5:1.
const PRIMARY = { from: "var(--color-primary)", to: "var(--color-primary-hover)" };
const GOLD = { from: "#B7791F", to: "#8A5A0B" };
const BLUE = { from: "#3B82F6", to: "#1D4ED8" };
const SLATE = { from: "#64748B", to: "#475569" };

export const BADGE_COLORS = {
  // the sections (a Sidebar group id) = the same words as meanings
  home: PRIMARY,
  sales: { from: "#059669", to: "#047857" }, // emerald
  purchases: { from: "#EA580C", to: "#C2410C" }, // orange
  cash: GOLD,
  parties: BLUE,
  stock: { from: "#0D9488", to: "#0F766E" }, // teal
  fleet: { from: "#B8693A", to: "#8B4513" }, // copper
  hr: { from: "#65A30D", to: "#4D7C0F" }, // lime (white 3.1:1 on from, 5:1 on to)
  reports: { from: "#EC4899", to: "#BE185D" }, // pink
  accounting: { from: "#6366F1", to: "#4338CA" }, // indigo
  setup: SLATE,
  admin: { from: "#0891B2", to: "#0E7490" }, // cyan
  // meanings only
  primary: PRIMARY,
  profit: GOLD,
  money: BLUE,
  warning: { from: "#D97706", to: "#B45309" }, // amber
  danger: { from: "#EF4444", to: "#B91C1C" }, // red
  success: { from: "#16A34A", to: "#15803D" }, // green
  neutral: SLATE,
};

// The gradient of a color key (an unknown key → the theme's primary).
export function badgeColors(color) {
  return BADGE_COLORS[color] ?? PRIMARY;
}

// A card / box tinted with a color: `amount` % of the color over the surface + a 1 px border of the color at
// `borderAmount` % (default 25). Screen look: an empty state undoes it in print (the Dashboard is never printed).
//   <section style={tintStyle("profit")} className="rounded-card border …">
export function tintStyle(color, amount = 7, borderAmount = 25) {
  const { to } = badgeColors(color);
  return {
    backgroundColor: `color-mix(in srgb, ${to} ${amount}%, var(--color-surface))`,
    borderColor: `color-mix(in srgb, ${to} ${borderAmount}%, transparent)`,
  };
}

// The section of a page path (the Sidebar group of its link, sub-pages included), or null when no group holds it.
//   getSectionForPath("/accounts/acc-1101/ledger") → { id: "accounting", light: "#A5B4FC", solid: "#4F46E5" }
export function getSectionForPath(pathname) {
  const link = linkOfPath(pathname);
  return link ? { id: link.groupId, ...SECTION_COLORS[link.groupId] } : null;
}

// The big icon of a page (PageHeader) and the default of its cards: the icon of its Sidebar link (a details / form
// page → its list's link) in its section color; "/" = the theme's primary; "/help" = a neutral book. null = no badge.
//   getPageBadge("/customers/5/statement") → { color: "parties", icon: UserRound }
export function getPageBadge(pathname) {
  const link = linkOfPath(pathname);
  if (link) return { color: link.groupId, icon: link.item.icon };
  if (isInside(pathname, HELP_LINK.path)) return { color: "neutral", icon: HELP_LINK.icon };
  return null;
}
