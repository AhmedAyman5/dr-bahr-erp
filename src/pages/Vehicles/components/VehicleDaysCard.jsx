// «يومياتها» of a vehicle's details (Week 7): its 10 newest days (GET /vehicle-days?vehicleId=), each number a link to
// the day; «كل يوميات العربية» → the days list filtered on this vehicle (?vehicle=<id>). Opening a day is on the days
// list (its modal). Rendered by the page only with vehicle-days.view.
import { Link } from "react-router-dom";
import SectionCard from "../../../components/documents/SectionCard";
import DataTable from "../../../components/ui/DataTable";
import ErrorState from "../../../components/ui/ErrorState";
import LoadingState from "../../../components/ui/LoadingState";
import StatusBadge from "../../../components/ui/StatusBadge";
import useLoadData from "../../../hooks/useLoadData";
import { formatCount, formatDay, formatMoney } from "../../../utils/format";
import { VEHICLE_DAY_STATUSES } from "../../../utils/labels";
import { getVehicleDays } from "../vehiclesApi";

// An amount that is null while the day is open → «—».
function Money({ value }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>;
  return (
    <span dir="ltr" className="whitespace-nowrap">
      {formatMoney(value)}
    </span>
  );
}

const COLUMNS = [
  {
    key: "code",
    label: "رقم اليومية",
    render: (row) => (
      <Link to={`/vehicle-days/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
        {row.code}
      </Link>
    ),
  },
  { key: "dayDate", label: "التاريخ", render: (row) => <span className="whitespace-nowrap">{formatDay(row.dayDate)}</span> },
  { key: "driver", label: "السواق", render: (row) => row.driver?.fullName ?? "-" },
  { key: "expectedAmount", label: "المتوقع", render: (row) => <Money value={row.expectedAmount} /> },
  { key: "cashShortage", label: "العجز", render: (row) => <Money value={row.cashShortage} /> },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} labels={VEHICLE_DAY_STATUSES} /> },
];

function VehicleDaysCard({ vehicleId }) {
  const { data, loading, error, reload } = useLoadData(() => getVehicleDays(vehicleId), [vehicleId]);

  function renderBody() {
    if (loading) return <LoadingState message="جارٍ تحميل اليوميات..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (data.items.length === 0) return <p className="text-sm text-slate-500">مفيش يوميات للعربية دي.</p>;
    return (
      <>
        <DataTable columns={COLUMNS} rows={data.items} dense />
        <p className="mt-2 text-sm text-slate-500">
          {data.meta.total > data.items.length
            ? `أحدث ${data.items.length} من ${formatCount(data.meta.total, "يومية", "يوميات")}`
            : formatCount(data.meta.total, "يومية", "يوميات")}
          {" · "}
          <Link to={`/vehicle-days?vehicle=${vehicleId}`} className="font-medium text-primary hover:underline">
            كل يوميات العربية
          </Link>
        </p>
      </>
    );
  }

  return <SectionCard title="يومياتها">{renderBody()}</SectionCard>;
}

export default VehicleDaysCard;
