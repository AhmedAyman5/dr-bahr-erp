// The table of the cash transfers list (تحويل النقدية): الرقم · التاريخ · من · إلى · المبلغ · رسوم بنكية · الحالة +
// the row actions. rows = one page of transfers (usePaginatedData's items).
// Actions: عرض · تعديل (DRAFT only) · حذف (DRAFT only, cash-transfers.create; the page asks first).
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatDay, formatMoney } from "../../../utils/format";
import { DOCUMENT_STATUSES, getLabel } from "../../../utils/labels";
import { hasPermission } from "../../../utils/permissions";

const BASE_PATH = "/cash-transfers";

// "الخزنة الرئيسية" + its code under it (ltr).
function AccountCell({ account }) {
  if (!account) return "-";
  return (
    <StackedCell
      main={<span className="block max-w-48 whitespace-normal">{account.name}</span>}
      sub={<span dir="ltr">{account.code}</span>}
    />
  );
}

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
    key: "transferDate",
    label: "التاريخ",
    render: (row) => <span className="whitespace-nowrap">{formatDay(row.transferDate)}</span>,
  },
  { key: "from", label: "من", render: (row) => <AccountCell account={row.fromAccount} /> },
  { key: "to", label: "إلى", render: (row) => <AccountCell account={row.toAccount} /> },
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
    key: "feeAmount",
    label: "رسوم بنكية",
    // 0 = no fee: an empty cell (only a real fee catches the eye).
    render: (row) =>
      Number(row.feeAmount) > 0 ? (
        <span dir="ltr" className="whitespace-nowrap">
          {formatMoney(row.feeAmount)}
        </span>
      ) : (
        <span className="text-slate-400">—</span>
      ),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

// onDelete(row) → the page asks (ConfirmDialog) and deletes.
function CashTransfersTable({ rows, onDelete }) {
  const canCreate = hasPermission(useSessionUser(), "cash-transfers.create");

  function renderActions(row) {
    const isDraft = row.status === "DRAFT";
    const statusLabel = getLabel(DOCUMENT_STATUSES, row.status);
    return (
      <>
        <DocumentRowActions
          basePath={BASE_PATH}
          row={row}
          canEdit={isDraft}
          blockedTitle={`لا يمكن تعديل تحويل حالته «${statusLabel}»`}
        />
        {canCreate &&
          (isDraft ? (
            <Button variant="danger-ghost" size="icon" title="حذف" aria-label={`حذف ${row.code}`} onClick={() => onDelete(row)}>
              <Trash2 size={16} />
            </Button>
          ) : (
            // A disabled button shows no tooltip in every browser: the title sits on a wrapper.
            <span title={`لا يمكن حذف تحويل حالته «${statusLabel}»`}>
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

export default CashTransfersTable;
