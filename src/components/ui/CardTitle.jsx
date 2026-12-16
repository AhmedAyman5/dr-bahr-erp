// The title of a card (prompt 103): an <h2> with a small IconBadge before the text, in the CURRENT page's section
// color (utils/sectionColors.js getPageBadge) and, by default, the page's own icon (its Sidebar link's icon).
// Used by SectionCard and the report cards that have a title (the daily report, the VAT report, the invoice sections).
//
// Usage:
//   <CardTitle className="mb-3">المبيعات</CardTitle>                    // the page's icon + color
//   <CardTitle icon={ListOrdered} className="mb-3">البنود</CardTitle>   // its own icon, the page's color
//   <CardTitle icon={Coins} color="profit">مجمل الربح</CardTitle>       // a meaning color (the Dashboard)
// The badge is aria-hidden: the heading's name stays its text. In print the badge is hidden (IconBadge).
import { useLocation } from "react-router-dom";
import { getPageBadge } from "../../utils/sectionColors";
import IconBadge from "./IconBadge";

function CardTitle({ children, icon, color, className = "" }) {
  const { pathname } = useLocation();
  const page = getPageBadge(pathname);
  const Icon = icon ?? page?.icon;
  return (
    <h2 className={`flex items-center gap-2 text-base font-semibold text-slate-900 ${className}`}>
      {Icon && <IconBadge icon={Icon} color={color ?? page?.color ?? "primary"} size="sm" />}
      <span className="min-w-0">{children}</span>
    </h2>
  );
}

export default CardTitle;
