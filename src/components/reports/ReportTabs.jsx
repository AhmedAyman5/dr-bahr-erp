// The tab bar of a report page with tabs (تقارير المخزن, تقارير الأسطول; hidden in print): role="tablist" +
// role="tab" (aria-selected), one tab stop (the active tab); ← / → move to the next / previous tab and open it (RTL: ← = the next one, on the left), Home / End.
// Usage: <ReportTabs tabs={[{ id, label }]} activeId={tab.id} onChange={changeTab} />
// label = the tab bar's name for screen readers (default "التقارير"; the attendance page: "الحضور").
// The active tab sits on a surface (prompt 103): the theme primary is ≥ 4.5:1 on surfaces, not on the page gradient.
import { useRef } from "react";

function ReportTabs({ tabs, activeId, onChange, label = "التقارير" }) {
  const buttonsRef = useRef({});
  const activeIndex = tabs.findIndex((tab) => tab.id === activeId);

  function moveTo(index) {
    const tab = tabs[(index + tabs.length) % tabs.length];
    onChange(tab.id);
    buttonsRef.current[tab.id]?.focus();
  }

  function handleKeyDown(event) {
    const moves = { ArrowLeft: activeIndex + 1, ArrowRight: activeIndex - 1, Home: 0, End: tabs.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    moveTo(moves[event.key]);
  }

  return (
    <div role="tablist" aria-label={label} className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            ref={(element) => {
              buttonsRef.current[tab.id] = element;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={handleKeyDown}
            className={`-mb-px rounded-t-lg border-b-2 px-4 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 ${
              active ? "border-primary bg-surface text-primary" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export default ReportTabs;
