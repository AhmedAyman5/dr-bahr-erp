// The table of the vehicle days list (week7flow §11.4): الرقم (→ the day) · التاريخ · العربية · السواق · المتوقع ·
// سلّم · العجز (a minus = «زيادة») · الحالة. The amounts are the server's, set when the day is closed: "—" while open.
// No actions column: the number opens the day (everything is done there).
import { Link } from "react-router-dom";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";
import { VEHICLE_DAY_STATUSES } from "../../../utils/labels";
import { toCents } from "../dayForm";

function Money({ value }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>;
  return (
    <span dir="ltr" className="whitespace-nowrap">
      {formatMoney(value)}
    </span>
  );
}

// العجز: > 0 red «عجز», < 0 «زيادة» (the amount without its minus), 0 plain.
function Shortage({ value }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>;
  const cents = toCents(value);
  if (cents === 0) return <Money value={value} />;
  const amount = (
    <span dir="ltr" className={`whitespace-nowrap font-semibold ${cents > 0 ? "text-red-700" : "text-amber-700"}`}>
      {formatMoney(Math.abs(cents) / 100)}
    </span>
  );
  return <StackedCell main={amount} sub={cents > 0 ? "عجز" : "زيادة"} />;
}

const COLUMNS = [
  {
    key: "code",
    label: "الرقم",
    render: (row) => (
      <Link to={`/vehicle-days/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
        {row.code}
      </Link>
    ),
  },
  { key: "dayDate", label: "التاريخ", render: (row) => <span className="whitespace-nowrap">{formatDay(row.dayDate)}</span> },
  {
    key: "vehicle",
    label: "العربية",
    render: (row) => <StackedCell main={row.vehicle?.plateNumber ?? "-"} sub={row.vehicle?.name} />,
  },
  { key: "driver", label: "السواق", render: (row) => row.driver?.fullName ?? "-" },
  { key: "expectedAmount", label: "المتوقع", render: (row) => <Money value={row.expectedAmount} /> },
  { key: "handedAmount", label: "سلّم", render: (row) => <Money value={row.status === "DRAFT" ? null : row.handedAmount} /> },
  { key: "cashShortage", label: "العجز", render: (row) => <Shortage value={row.cashShortage} /> },
  {
    key: "status",
    label: "الحالة",
    render: (row) => <StatusBadge status={row.status} labels={VEHICLE_DAY_STATUSES} />,
  },
];

function VehicleDaysTable({ rows }) {
  return <DataTable columns={COLUMNS} rows={rows} />;
}

export default VehicleDaysTable;
