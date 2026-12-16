// The color of each part of the app (a Sidebar group, components/layout/sidebarGroups.js), for ICONS only: the
// Sidebar's icons now, the big page icons next. Never a status: posted / cancelled / warnings keep their own colors.
//
// Each section has two shades:
//   light = on the dark Sidebar of the themes · solid = on a light background (the classic Sidebar, a page, a card).
// They are the same in every theme; only "home" follows the theme (its accent on dark, its primary on light).
// Solid shades are one step darker than the first design where it was needed for 3:1 on the page gradient.
//
// Usage:
//   const color = SECTION_COLORS.sales.light;           // "#34D399"
//   const section = getSectionForPath("/sales-invoices/5"); // { id: "sales", light, solid } (null: no section)
import { groupOfPath } from "../components/layout/sidebarGroups";

export const SECTION_COLORS = {
  home: { light: "var(--color-accent)", solid: "var(--color-primary)" },
  sales: { light: "#34D399", solid: "#047857" }, // emerald
  purchases: { light: "#FB923C", solid: "#C2410C" }, // orange
  cash: { light: "#FACC15", solid: "#A16207" }, // gold
  parties: { light: "#60A5FA", solid: "#2563EB" }, // blue
  stock: { light: "#2DD4BF", solid: "#0F766E" }, // teal
  fleet: { light: "#E0A47A", solid: "#A0522D" }, // copper
  reports: { light: "#F472B6", solid: "#DB2777" }, // pink
  accounting: { light: "#A5B4FC", solid: "#4F46E5" }, // indigo
  setup: { light: "#CBD5E1", solid: "#475569" }, // slate
  admin: { light: "#67E8F9", solid: "#0E7490" }, // cyan
};

// The section of a page path (the Sidebar group of its link, sub-pages included), or null when no group holds it.
//   getSectionForPath("/accounts/acc-1101/ledger") → { id: "accounting", light: "#A5B4FC", solid: "#4F46E5" }
export function getSectionForPath(pathname) {
  const id = groupOfPath(pathname);
  return id ? { id, ...SECTION_COLORS[id] } : null;
}
