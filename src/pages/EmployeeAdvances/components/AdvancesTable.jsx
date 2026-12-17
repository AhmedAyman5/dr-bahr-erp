// The table of the advances list (سلف الموظفين): الرقم (+ الفرع) · التاريخ · الموظف · المبلغ (+ the installment and
// the first month) · الباقي (+ اتخصم; POSTED only: a DRAFT was not paid, a CANCELLED is not owed) · الحالة + actions.
// Actions: عرض · تعديل (DRAFT) · حذف (DRAFT, payroll.create; the page asks first).
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatDay, formatMoney, formatMonth } from "../../../utils/format";
import { DOCUMENT_STATUSES, getLabel } from "../../../utils/labels";
import { hasPermission } from "../../../utils/permissions";

const BASE_PATH = "/employee-advances";

const COLUMNS = [
  {
    key: "code",
    label: "الرقم",
    render: (row) => (
      <StackedCell
        main={
          <Link to={`${BASE_PATH}/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
            {row.code}
          </Link>
        }
        sub={row.branch?.name}
      />
    ),
  },
  {
    key: "advanceDate",
    label: "التاريخ",
    render: (row) => <span className="whitespace-nowrap">{formatDay(row.advanceDate)}</span>,
  },
  {
    key: "employee",
    label: "الموظف",
    render: (row) => <StackedCell main={row.employee?.fullName} sub={<bdi>{row.employee?.code}</bdi>} />,
  },
  {
    key: "amount",
    label: "المبلغ",
    render: (row) => (
      <StackedCell
        main={
          <span dir="ltr" className="whitespace-nowrap font-semibold">
            {formatMoney(row.amount)}
          </span>
        }
        sub={
          <>
            القسط <span dir="ltr">{formatMoney(row.installmentAmount)}</span> من {formatMonth(row.startMonth)}
          </>
        }
      />
    ),
  },
  {
    key: "remaining",
    label: "الباقي",
    render: (row) =>
      row.status === "POSTED" ? (
        <StackedCell
          main={
            <span dir="ltr" className="whitespace-nowrap font-semibold">
              {formatMoney(row.remaining)}
            </span>
          }
          sub={
            <>
              اتخصم <span dir="ltr">{formatMoney(row.deducted)}</span>
            </>
          }
        />
      ) : (
        <span className="text-slate-400">—</span>
      ),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

// onDelete(row) → the page asks (ConfirmDialog) and deletes.
function AdvancesTable({ rows, onDelete }) {
  const canCreate = hasPermission(useSessionUser(), "payroll.create");

  function renderActions(row) {
    const isDraft = row.status === "DRAFT";
    const statusLabel = getLabel(DOCUMENT_STATUSES, row.status);
    return (
      <>
        <DocumentRowActions
          basePath={BASE_PATH}
          row={row}
          canEdit={isDraft}
          blockedTitle={`ماينفعش تعدّل سلفة حالتها «${statusLabel}»`}
        />
        {canCreate &&
          (isDraft ? (
            <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${row.code}`} onClick={() => onDelete(row)}>
              <Trash2 size={16} />
            </Button>
          ) : (
            <span title={`ماينفعش تمسح سلفة حالتها «${statusLabel}»`}>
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

export default AdvancesTable;
