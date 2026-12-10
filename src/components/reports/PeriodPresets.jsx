// Ready-made periods for a report's من / إلى (pages/FinancialStatements/IncomeStatement, pages/VatReport and
// pages/TradeReports):
// "الشهر ده" (its 1st → today) · "الشهر اللي فات" (its 1st → its last day) · "من أول السنة" (1 January → today).
// A click sets both dates at once (range.set: fresh inputs + the report loads); the button that matches the current
// range looks pressed (aria-pressed). Hidden in print.
// Usage (a grid item of components/reports/ReportFrame FiltersCard, right after <DateRangeInputs range={dateRange} />):
//   <PeriodPresets range={dateRange} className="sm:col-span-2" />     // range = hooks/useDateRangeFilter
import { addDaysToDay, monthStartDay, todayDay } from "../../utils/dates";

function getPresets() {
  const today = todayDay();
  const lastMonthEnd = addDaysToDay(monthStartDay(today), -1);
  return [
    { key: "month", label: "الشهر ده", dates: { dateFrom: monthStartDay(today), dateTo: today } },
    { key: "lastMonth", label: "الشهر اللي فات", dates: { dateFrom: monthStartDay(lastMonthEnd), dateTo: lastMonthEnd } },
    { key: "year", label: "من أول السنة", dates: { dateFrom: `${today.slice(0, 4)}-01-01`, dateTo: today } },
  ];
}

function PeriodPresets({ range, className = "" }) {
  return (
    <div className={`print:hidden sm:self-end ${className}`}>
      <div className="flex flex-wrap gap-2 pb-1.5" role="group" aria-label="فترات جاهزة">
        {getPresets().map((preset) => {
          const pressed =
            range.dates.dateFrom === preset.dates.dateFrom && range.dates.dateTo === preset.dates.dateTo;
          return (
            <button
              key={preset.key}
              type="button"
              aria-pressed={pressed}
              onClick={() => range.set(preset.dates)}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                pressed
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default PeriodPresets;
