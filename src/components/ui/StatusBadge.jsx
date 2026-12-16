// Status of a Week 2 document (quotation / invoice / return): Arabic label + one fixed color.
// Usage:
//   <StatusBadge status={invoice.status} />          // "POSTED" → "مُرحّل" (green)
//   {quotation.isExpired && <StatusBadge expired />} // "منتهي" (amber): validUntil has passed
//   <StatusBadge status={day.status} labels={VEHICLE_DAY_STATUSES} /> // the same colors, another document's words
//                                                                     // (a vehicle day: DRAFT → "مفتوحة")
//
// Colors (soft background + border; never the solid sky / violet of مدين / دائن). Fixed in EVERY color theme: a
// status keeps its meaning, so the blue is Tailwind's blue, not the theme's primary.
//   DRAFT gray · SENT / ACCEPTED blue · POSTED green · REJECTED / CANCELLED red · CONVERTED purple · منتهي amber
//   Week 8, a maintenance order (labels={MAINTENANCE_STATUSES}): RECEIVED gray (no effect yet) · IN_REPAIR / READY
//   blue (moving forward) · DELIVERED green (final: the parts left the stock) · CANCELLED red
import { DOCUMENT_STATUSES, QUOTATION_STATUSES, getLabel } from "../../utils/labels";

const STATUS_COLORS = {
  DRAFT: "border-slate-200 bg-slate-100 text-slate-700",
  RECEIVED: "border-slate-200 bg-slate-100 text-slate-700",
  IN_REPAIR: "border-blue-200 bg-blue-50 text-blue-600",
  READY: "border-blue-200 bg-blue-50 text-blue-600",
  DELIVERED: "border-green-200 bg-green-50 text-green-700",
  SENT: "border-blue-200 bg-blue-50 text-blue-600",
  ACCEPTED: "border-blue-200 bg-blue-50 text-blue-600",
  POSTED: "border-green-200 bg-green-50 text-green-700",
  REJECTED: "border-red-200 bg-red-50 text-red-700",
  CANCELLED: "border-red-200 bg-red-50 text-red-700",
  CONVERTED: "border-purple-200 bg-purple-50 text-purple-700",
};
const EXPIRED_COLOR = "border-amber-200 bg-amber-50 text-amber-700";
const UNKNOWN_COLOR = "border-slate-200 bg-slate-100 text-slate-700";

// DRAFT is in both lists with the same label, so one lookup covers every status.
const ALL_STATUSES = [...QUOTATION_STATUSES, ...DOCUMENT_STATUSES];

function StatusBadge({ status, expired = false, labels = ALL_STATUSES }) {
  const label = expired ? "منتهي" : getLabel(labels, status);
  const color = expired ? EXPIRED_COLOR : STATUS_COLORS[status] || UNKNOWN_COLOR;

  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}

export default StatusBadge;
