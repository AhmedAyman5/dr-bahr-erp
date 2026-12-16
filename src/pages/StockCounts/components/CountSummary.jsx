// The numbers above the count sheet (plain counts of lines, no money):
//   DRAFT  الأصناف · تم عدّها · المتبقي · بها فرق مبدئي      (what is on the screen now, typed counts included)
//   POSTED الأصناف · بها عجز · بها زيادة · مطابقة · لم تُعد   (the server's final difference)
// summary = getDraftSummary(lines, counts) or getPostedSummary(lines) (countForm.js).
import { formatNumber } from "../../../utils/format";

function SummaryItem({ label, value, className = "text-slate-900" }) {
  return (
    <div className="rounded-card border border-surface-border bg-surface shadow-card px-4 py-2">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`text-lg font-semibold ${className}`}>{formatNumber(value)}</div>
    </div>
  );
}

function CountSummary({ posted, summary }) {
  const items = posted
    ? [
        { key: "total", label: "الأصناف", value: summary.total },
        { key: "short", label: "بها عجز", value: summary.short, className: "text-red-600" },
        { key: "over", label: "بها زيادة", value: summary.over, className: "text-green-700" },
        { key: "equal", label: "مطابقة", value: summary.equal },
        { key: "uncounted", label: "لم تُعد", value: summary.uncounted, className: "text-slate-500" },
      ]
    : [
        { key: "total", label: "الأصناف", value: summary.total },
        { key: "counted", label: "تم عدّها", value: summary.counted },
        { key: "remaining", label: "المتبقي", value: summary.remaining, className: "text-slate-500" },
        { key: "difference", label: "بها فرق مبدئي", value: summary.withDifference, className: "text-amber-700" },
      ];
  return (
    <div className="mb-4 flex flex-wrap gap-3" aria-label="ملخص الجرد">
      {items.map((item) => (
        <SummaryItem key={item.key} label={item.label} value={item.value} className={item.className} />
      ))}
    </div>
  );
}

export default CountSummary;
