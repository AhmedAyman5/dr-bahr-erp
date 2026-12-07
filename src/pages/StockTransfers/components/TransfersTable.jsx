// The table of the stock transfers list: 7 columns + the row actions (عرض / تعديل); the branch is stacked under each
// warehouse (StackedCell) and long names wrap (max-w-*) so the table fits 1280×720.
// rows = one page of transfers (usePaginatedData's items); defaultSymbol = the default currency's symbol (the value).
// Without cost.view (canViewCost) the server leaves totalCost out: no "قيمة التحويل" column (6 columns).
import { Link } from "react-router-dom";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatDay, formatMoney, formatNumber } from "../../../utils/format";
import { DOCUMENT_STATUSES, getLabel } from "../../../utils/labels";
import { canViewCost } from "../../../utils/permissions";
import { isOtherBranchTransfer } from "../transferActions";
import { EDITABLE_STATUSES } from "../transferForm";

function renderWarehouse(warehouse) {
  return (
    <StackedCell
      main={<span className="block max-w-32 whitespace-normal">{warehouse?.name ?? "-"}</span>}
      sub={<span className="block max-w-32 whitespace-normal">{warehouse?.branch?.name ?? "-"}</span>}
    />
  );
}

function TransfersTable({ rows, defaultSymbol }) {
  const user = useSessionUser();

  function renderActions(row) {
    return (
      <DocumentRowActions
        basePath="/stock-transfers"
        row={row}
        canEdit={EDITABLE_STATUSES.includes(row.status)}
        blockedTitle={`لا يمكن تعديل تحويل حالته «${getLabel(DOCUMENT_STATUSES, row.status)}»`}
        // A transfer of another branch (scoped user): read only.
        hideEdit={isOtherBranchTransfer(user, row)}
      />
    );
  }

  const allColumns = [
    {
      key: "code",
      label: "رقم التحويل",
      render: (row) => (
        <Link to={`/stock-transfers/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
          {row.code}
        </Link>
      ),
    },
    {
      key: "transferDate",
      label: "التاريخ",
      render: (row) => <span className="whitespace-nowrap">{formatDay(row.transferDate)}</span>,
    },
    { key: "from", label: "من مخزن", render: (row) => renderWarehouse(row.fromWarehouse) },
    { key: "to", label: "إلى مخزن", render: (row) => renderWarehouse(row.toWarehouse) },
    { key: "lines", label: "البنود", render: (row) => formatNumber(row._count?.lines ?? 0) },
    {
      key: "totalCost",
      label: "قيمة التحويل",
      // Set by the server on post: a DRAFT has none yet.
      render: (row) =>
        row.status === "DRAFT" ? (
          "—"
        ) : (
          <span className="whitespace-nowrap font-semibold">
            <span dir="ltr">{formatMoney(row.totalCost)}</span> {defaultSymbol}
          </span>
        ),
    },
    { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
  ];
  const columns = canViewCost(user) ? allColumns : allColumns.filter((column) => column.key !== "totalCost");
  return <DataTable columns={columns} rows={rows} renderActions={renderActions} />;
}

export default TransfersTable;
