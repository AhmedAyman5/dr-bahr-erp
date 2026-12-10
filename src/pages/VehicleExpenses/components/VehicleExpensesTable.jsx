// The table of the vehicle expenses list (week7flow §11.3): الرقم · التاريخ · العربية · النوع · المبلغ · اتدفع من /
// آجل على · الحالة, + the row actions عرض · تعديل (DRAFT) · حذف (DRAFT, the page asks first; hidden without
// vehicle-expenses.create). rows = one page of expenses (usePaginatedData's items).
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney, formatNumber } from "../../../utils/format";
import { DOCUMENT_STATUSES, VEHICLE_EXPENSE_TYPES, getLabel } from "../../../utils/labels";

// "50 لتر · 50,000 كم" under the type (what was filled).
function typeSub(row) {
  const parts = [];
  if (row.liters !== null) parts.push(`${formatNumber(row.liters)} لتر`);
  if (row.odometer !== null) parts.push(`${formatNumber(row.odometer)} كم`);
  return parts.length ? parts.join(" · ") : undefined;
}

const COLUMNS = [
  {
    key: "code",
    label: "الرقم",
    render: (row) => (
      <Link to={`/vehicle-expenses/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
        {row.code}
      </Link>
    ),
  },
  { key: "expenseDate", label: "التاريخ", render: (row) => <span className="whitespace-nowrap">{formatDay(row.expenseDate)}</span> },
  {
    key: "vehicle",
    label: "العربية",
    render: (row) => <StackedCell main={row.vehicle?.plateNumber ?? "-"} sub={row.vehicle?.name} />,
  },
  {
    key: "type",
    label: "النوع",
    render: (row) => <StackedCell main={getLabel(VEHICLE_EXPENSE_TYPES, row.type)} sub={typeSub(row)} />,
  },
  {
    key: "amount",
    label: "المبلغ",
    render: (row) => (
      <span dir="ltr" className="whitespace-nowrap font-semibold">
        {formatMoney(row.amount)}
      </span>
    ),
  },
  {
    key: "payment",
    label: "اتدفع من / آجل على",
    render: (row) =>
      row.supplier ? (
        <StackedCell main={<span className="block max-w-48 whitespace-normal">{row.supplier.name}</span>} sub="آجل على مورد" />
      ) : (
        <StackedCell main={<span className="block max-w-48 whitespace-normal">{row.cashAccount?.name ?? "-"}</span>} sub="مدفوع" />
      ),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

// onDelete(row) → the page asks (ConfirmDialog) and deletes; null = no delete button (no permission).
function VehicleExpensesTable({ rows, onDelete }) {
  function renderActions(row) {
    const isDraft = row.status === "DRAFT";
    const statusLabel = getLabel(DOCUMENT_STATUSES, row.status);
    return (
      <>
        <DocumentRowActions
          basePath="/vehicle-expenses"
          row={row}
          canEdit={isDraft}
          blockedTitle={`لا يمكن تعديل مصروف حالته «${statusLabel}»`}
        />
        {onDelete &&
          (isDraft ? (
            <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${row.code}`} onClick={() => onDelete(row)}>
              <Trash2 size={16} />
            </Button>
          ) : (
            <span title={`لا يمكن حذف مصروف حالته «${statusLabel}»`}>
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

export default VehicleExpensesTable;
