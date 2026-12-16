// A card of the Dashboard: a title, an optional note under it, an optional action (a link to the full report) on the
// end side, then the content. A region named by its title (screen readers + tests).
// Prompt 103: the title gets a small IconBadge and the card a light tint, both in the card's MEANING color
// (utils/sectionColors.js: sales, stock, money, warning, success …). Gray text inside = slate-600 (slate-500 is under
// 4.5:1 on a tint in «فاتح كلاسيك»).
// Usage: <DashboardCard title="الخزن والفلوس" icon={Wallet} color="money" action={<Button to="/reports/daily" ...>التقرير اليومي</Button>}>…</DashboardCard>
import CardTitle from "../../../components/ui/CardTitle";
import { tintStyle } from "../../../utils/sectionColors";

function DashboardCard({ title, note, action, icon, color = "primary", className = "", children }) {
  return (
    <section
      aria-label={title}
      className={`rounded-card border shadow-card p-4 ${className}`}
      style={tintStyle(color, 5)}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle icon={icon} color={color}>
            {title}
          </CardTitle>
          {note && <p className="ms-9 text-xs text-slate-600">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default DashboardCard;
