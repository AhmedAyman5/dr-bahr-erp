// The table of the vehicles list (week7flow §11.2): رقم اللوحة (→ the details page, the code under it) · الاسم (brand /
// model / year under it) · الفرع · السواق · الحالة · العداد الحالي, + the row actions عرض · السجل.
import { Link } from "react-router-dom";
import { Eye } from "lucide-react";
import AuditLogButton from "../../../components/documents/AuditLogButton";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatNumber } from "../../../utils/format";
import VehicleStatusBadge from "./VehicleStatusBadge";

// "Hyundai · 2022" (the parts that are set), or undefined (one line).
function vehicleSub(vehicle) {
  const parts = [vehicle.brand, vehicle.model, vehicle.year].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

const COLUMNS = [
  {
    key: "plateNumber",
    label: "رقم اللوحة",
    render: (row) => (
      <StackedCell
        main={
          <Link to={`/vehicles/${row.id}`} className="whitespace-nowrap font-medium text-primary hover:underline">
            {row.plateNumber}
          </Link>
        }
        sub={<span dir="ltr">{row.code}</span>}
      />
    ),
  },
  { key: "name", label: "الاسم", render: (row) => <StackedCell main={row.name} sub={vehicleSub(row)} /> },
  { key: "branch", label: "الفرع", render: (row) => row.branch?.name ?? "-" },
  {
    key: "driver",
    label: "السواق",
    render: (row) => (row.driver ? row.driver.fullName : <span className="text-slate-400">بدون سواق</span>),
  },
  { key: "status", label: "الحالة", render: (row) => <VehicleStatusBadge status={row.status} /> },
  {
    key: "currentOdometer",
    label: "العداد الحالي",
    render: (row) => (
      <span className="whitespace-nowrap">
        <bdi>{formatNumber(row.currentOdometer)}</bdi> كم
      </span>
    ),
  },
];

function VehiclesTable({ rows }) {
  function renderActions(row) {
    return (
      <>
        <Button variant="ghost" size="icon" to={`/vehicles/${row.id}`} title="عرض" aria-label={`عرض ${row.plateNumber}`}>
          <Eye size={16} />
        </Button>
        <AuditLogButton entityType="Vehicle" record={row} icon label={`السجل — ${row.plateNumber}`} />
      </>
    );
  }

  return <DataTable columns={COLUMNS} rows={rows} renderActions={renderActions} />;
}

export default VehiclesTable;
