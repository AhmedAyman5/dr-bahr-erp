// A white card of the Dashboard: a title, an optional note under it, an optional action (a link to the full report)
// on the end side, then the content. A region named by its title (screen readers + tests).
// Usage: <DashboardCard title="الخزن والفلوس" action={<Button to="/reports/daily" ...>التقرير اليومي</Button>}>…</DashboardCard>
function DashboardCard({ title, note, action, className = "", children }) {
  return (
    <section aria-label={title} className={`rounded-card border border-surface-border bg-surface shadow-card p-4 ${className}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {note && <p className="text-xs text-slate-500">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default DashboardCard;
