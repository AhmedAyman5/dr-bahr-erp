// The table of the maintenance orders list: الرقم · تاريخ الاستلام · العميل · الجهاز (+ the serial number) · الضمان ·
// الحالة (+ the technician) · عندنا من (open orders only: the list items carry no daysOpen, so it is today − the
// received date, like the server's) + the row actions.
// Actions: عرض · تعديل (open orders) · حذف (RECEIVED only, maintenance.create; the page asks first).
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatCount, formatDay } from "../../../utils/format";
import { MAINTENANCE_STATUSES, getLabel } from "../../../utils/labels";
import { hasPermission } from "../../../utils/permissions";
import { OPEN_STATUSES, listDaysOpen } from "../maintenanceHelpers";
import WarrantyBadge from "./WarrantyBadge";

const BASE_PATH = "/maintenance-orders";

const COLUMNS = [
  {
    key: "code",
    label: "الرقم",
    render: (row) => (
      <Link to={`${BASE_PATH}/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
        {row.code}
      </Link>
    ),
  },
  {
    key: "receivedDate",
    label: "تاريخ الاستلام",
    render: (row) => <span className="whitespace-nowrap">{formatDay(row.receivedDate)}</span>,
  },
  {
    key: "customer",
    label: "العميل",
    render: (row) => <span className="block max-w-48 whitespace-normal">{row.customer?.name ?? "-"}</span>,
  },
  {
    key: "product",
    label: "الجهاز",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-48 whitespace-normal">{row.product?.name ?? "-"}</span>}
        sub={row.serialNumber ? <span dir="ltr">{row.serialNumber}</span> : null}
      />
    ),
  },
  { key: "warranty", label: "الضمان", render: (row) => <WarrantyBadge underWarranty={row.underWarranty} /> },
  {
    key: "status",
    label: "الحالة",
    render: (row) => (
      <StackedCell
        main={<StatusBadge status={row.status} labels={MAINTENANCE_STATUSES} />}
        sub={row.technician ? `الفني: ${row.technician.fullName}` : null}
      />
    ),
  },
  {
    key: "daysOpen",
    label: "عندنا من",
    render: (row) => {
      const days = listDaysOpen(row);
      return days === null ? <span className="text-slate-400">—</span> : formatCount(days, "يوم", "أيام");
    },
  },
];

// onDelete(row) → the page asks (ConfirmDialog) and deletes.
function MaintenanceTable({ rows, onDelete }) {
  const canCreate = hasPermission(useSessionUser(), "maintenance.create");

  function renderActions(row) {
    const statusLabel = getLabel(MAINTENANCE_STATUSES, row.status);
    const deletable = row.status === "RECEIVED";
    return (
      <>
        <DocumentRowActions
          basePath={BASE_PATH}
          row={row}
          canEdit={OPEN_STATUSES.includes(row.status)}
          blockedTitle={`لا يمكن تعديل أمر حالته «${statusLabel}»`}
        />
        {canCreate &&
          (deletable ? (
            <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${row.code}`} onClick={() => onDelete(row)}>
              <Trash2 size={16} />
            </Button>
          ) : (
            // A disabled button shows no tooltip in every browser: the title sits on a wrapper.
            <span title="الحذف لأمر حالته «تم الاستلام» بس">
              <Button variant="danger-ghost" size="icon" disabled aria-label={`حذف ${row.code}`}>
                <Trash2 size={16} />
              </Button>
            </span>
          ))}
      </>
    );
  }

  return <DataTable columns={COLUMNS} rows={rows} renderActions={renderActions} />;
}

export default MaintenanceTable;
