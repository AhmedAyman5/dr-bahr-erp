// A vehicle's status (الحالة), soft colors like StatusBadge: شغالة green · في الصيانة amber (a warning: it can't open a
// day) · متوقفة slate (neutral, out of use). Usage: <VehicleStatusBadge status={vehicle.status} />
import { VEHICLE_STATUSES, getLabel } from "../../../utils/labels";

const COLORS = {
  ACTIVE: "border-green-200 bg-green-50 text-green-700",
  MAINTENANCE: "border-amber-200 bg-amber-50 text-amber-700",
  INACTIVE: "border-slate-200 bg-slate-100 text-slate-700",
};

function VehicleStatusBadge({ status }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${COLORS[status] ?? COLORS.INACTIVE}`}
    >
      {getLabel(VEHICLE_STATUSES, status)}
    </span>
  );
}

export default VehicleStatusBadge;
