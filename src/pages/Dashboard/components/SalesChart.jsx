// "المبيعات آخر 30 يوم": a plain inline SVG bar chart (no chart library). The answer ALWAYS has 30 points, oldest first.
// - RTL: the bars read like an Arabic line: the OLDEST day on the start (RIGHT) side, the newest (= the chosen day) on
//   the left. The SVG itself is not mirrored by dir="rtl", so x is computed from the right edge.
// - One color (primary blue); the chosen day's bar (the last point) is darker. Heights are scaled to the largest day
//   (drawing only: the numbers SHOWN are the server's strings). A thin baseline, a "DD/MM" label every 5 days.
// - Each day is a <g> with a full-height invisible hit area + its <title> "DD/MM/YYYY: 1,234.00" (the tooltip, also on
//   a day with nothing); the svg has role="img" + an aria-label summary.
// - Every point 0 → the gray "مفيش مبيعات في آخر 30 يوم" instead of the bars.
import { ChartColumn } from "lucide-react";
import { formatMoney } from "../../../utils/format";
import { chartBars, chartSummary, shortDay } from "../dashboardRows";
import DashboardCard from "./DashboardCard";

// The drawing's own units (the viewBox): the svg takes the card's width and keeps this ratio.
const WIDTH = 600;
const HEIGHT = 190;
const TOP = 8; // room above the tallest bar
const BASELINE = 164; // y of the baseline; the day labels sit under it
const GAP = 0.25; // share of a day's slot left empty between bars
const SIDE = 16; // empty room on both sides, so the first / last day label is not cut

function SalesChart({ points }) {
  const { bars, maxPoint, allZero } = chartBars(points);
  const slot = (WIDTH - 2 * SIDE) / bars.length;
  const barWidth = slot * (1 - GAP);
  const lastIndex = bars.length - 1;

  function renderBar(bar, index) {
    // index 0 (the oldest) → the right-most slot.
    const slotX = WIDTH - SIDE - (index + 1) * slot;
    const height = bar.share * (BASELINE - TOP);
    const selected = index === lastIndex;
    return (
      <g key={bar.date}>
        <title>{bar.tooltip}</title>
        <rect x={slotX} y={TOP} width={slot} height={BASELINE - TOP} fill="transparent" />
        {height > 0 && (
          <rect
            x={slotX + (slot - barWidth) / 2}
            y={BASELINE - height}
            width={barWidth}
            height={height}
            rx={2}
            className={selected ? "fill-primary-hover" : "fill-primary"}
          />
        )}
        {bar.label && (
          <text x={slotX + slot / 2} y={BASELINE + 16} textAnchor="middle" fontSize={11} className="fill-slate-600">
            {bar.label}
          </text>
        )}
      </g>
    );
  }

  return (
    <DashboardCard
      title="المبيعات آخر 30 يوم"
      note="صافي المبيعات كل يوم، قبل الضريبة"
      icon={ChartColumn}
      color="sales"
      className="lg:col-span-3"
      action={
        maxPoint && (
          <p className="text-xs text-slate-600">
            أعلى يوم ({shortDay(maxPoint.date)}):{" "}
            <span dir="ltr" className="font-semibold text-slate-900">
              {formatMoney(maxPoint.netSales)}
            </span>
          </p>
        )
      }
    >
      {allZero ? (
        <p className="py-12 text-center text-sm text-slate-600">مفيش مبيعات في آخر 30 يوم</p>
      ) : (
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={chartSummary(points, maxPoint)} className="w-full">
          {/* the largest day's level: a dashed guide line */}
          <line x1={0} x2={WIDTH} y1={TOP} y2={TOP} strokeDasharray="4 4" className="stroke-slate-200" />
          {bars.map(renderBar)}
          <line x1={0} x2={WIDTH} y1={BASELINE} y2={BASELINE} className="stroke-slate-300" />
        </svg>
      )}
    </DashboardCard>
  );
}

export default SalesChart;
