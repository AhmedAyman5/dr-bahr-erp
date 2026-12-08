// Plain helpers of the Dashboard (no React, no API): day labels and the drawing numbers of the 30-day chart.
// Every number SHOWN is the server's string (formatMoney); Number(...) here only sizes the bars.
import { dayToText } from "../../utils/dates";
import { formatMoney } from "../../utils/format";

// "2026-11-27" → "27/11" (the chart labels, the month card)
export function shortDay(day) {
  return dayToText(day).slice(0, 5);
}

// The KPI cards' day word: "النهارده" for today, else "يوم 01/12/2026" (a past day chosen in the filter).
export function dayWord(day, today) {
  return day === today ? "النهارده" : `يوم ${dayToText(day)}`;
}

// true when the amount is not zero ("0.00", "0", "-0.00" → false).
export function isNonZero(amount) {
  return Number(amount) !== 0;
}

// The chart's drawing: one entry per point (oldest first, like the answer), its bar height as a share of the
// largest day (0 … 1; a negative day = more returns than sales → no bar, its value still in the tooltip).
//   → { bars: [{ date, netSales, share, label, tooltip }], maxPoint: { date, netSales } | null, allZero }
// label = "DD/MM" on every 5th day counted back from the newest (the newest always has one).
export function chartBars(points) {
  const values = points.map((point) => Number(point.netSales) || 0);
  const max = Math.max(0, ...values);
  const maxIndex = max > 0 ? values.indexOf(max) : -1;
  const lastIndex = points.length - 1;

  const bars = points.map((point, index) => ({
    date: point.date,
    netSales: point.netSales,
    share: max > 0 ? Math.max(0, values[index]) / max : 0,
    label: (lastIndex - index) % 5 === 0 ? shortDay(point.date) : "",
    tooltip: `${dayToText(point.date)}: ${formatMoney(point.netSales)}`,
  }));

  return {
    bars,
    maxPoint: maxIndex >= 0 ? points[maxIndex] : null,
    allZero: values.every((value) => value === 0),
  };
}

// The svg's aria-label: what a screen reader hears instead of 30 bars.
export function chartSummary(points, maxPoint) {
  if (points.length === 0) return "";
  const range = `من ${dayToText(points[0].date)} لـ ${dayToText(points[points.length - 1].date)}`;
  if (!maxPoint) return `مبيعات آخر 30 يوم ${range}`;
  return `مبيعات آخر 30 يوم ${range}، أعلى يوم ${dayToText(maxPoint.date)}: ${formatMoney(maxPoint.netSales)}`;
}
