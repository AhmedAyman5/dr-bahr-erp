// A colored icon tile (prompt 103): a rounded square (or a circle) with a soft gradient of ONE color (lighter → solid),
// a white icon and a soft glow of the same color. Decoration only: aria-hidden (the text next to it says what it is)
// and hidden in print (the printed pages stay neutral).
//
// Usage:
//   <IconBadge icon={ReceiptText} color="sales" size="lg" />          // a section id (a Sidebar group id)
//   <IconBadge icon={Coins} color="profit" size="xl" shape="circle" /> // a meaning key (utils/sectionColors.js)
// size: sm 28 px (icon 16, card titles, modal titles) · md 40 px (icon 20) · lg 48 px (icon 24, the page title)
//       · xl 64 px (icon 30, the Dashboard's KPI cards, empty states). In rem: they follow حجم الخط.
// color: BADGE_COLORS of utils/sectionColors.js (sales, purchases, cash, parties, stock, fleet, reports, accounting,
//        setup, admin, home / primary, profit, money, warning, danger, success, neutral); unknown → the primary.
import { badgeColors } from "../../utils/sectionColors";

const SIZES = {
  sm: { box: "size-7", corner: "rounded-lg", icon: "size-4", glow: "0 0.25rem 0.625rem -0.25rem" },
  md: { box: "size-10", corner: "rounded-xl", icon: "size-5", glow: "0 0.375rem 0.875rem -0.375rem" },
  lg: { box: "size-12", corner: "rounded-xl", icon: "size-6", glow: "0 0.5rem 1rem -0.375rem" },
  xl: { box: "size-16", corner: "rounded-2xl", icon: "size-7.5", glow: "0 0.625rem 1.375rem -0.5rem" },
};

function IconBadge({ icon: Icon, color = "primary", size = "md", shape = "square", className = "" }) {
  const { from, to } = badgeColors(color);
  const { box, corner, icon, glow } = SIZES[size] ?? SIZES.md;
  return (
    <span
      aria-hidden="true"
      data-icon-badge={color}
      className={`inline-flex shrink-0 items-center justify-center text-white print:hidden ${box} ${
        shape === "circle" ? "rounded-full" : corner
      } ${className}`}
      style={{
        backgroundImage: `linear-gradient(135deg, ${from}, ${to})`,
        boxShadow: `${glow} color-mix(in srgb, ${to} 55%, transparent)`,
      }}
    >
      <Icon className={icon} strokeWidth={2} />
    </span>
  );
}

export default IconBadge;
