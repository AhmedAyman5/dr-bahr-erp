// The table of the quotations list: 6 columns + the row actions (عرض / تعديل); secondary info is stacked under the
// main value (StackedCell). rows = one page of quotations (usePaginatedData's items).
import { Link } from "react-router-dom";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";
import { QUOTATION_STATUSES, getLabel } from "../../../utils/labels";
import { EDITABLE_STATUSES, showsExpired } from "../quotationForm";

const COLUMNS = [
  {
    key: "code",
    label: "رقم العرض",
    render: (row) => (
      <StackedCell
        main={
          <Link to={`/purchase-quotations/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
            {row.code}
          </Link>
        }
        sub={`عدد البنود: ${row._count?.lines ?? 0}`}
      />
    ),
  },
  {
    key: "quotationDate",
    label: "التاريخ",
    render: (row) => (
      <StackedCell
        main={<span className="whitespace-nowrap">{formatDay(row.quotationDate)}</span>}
        // Wraps on two lines instead of widening the column ("صالح حتى" / "26 ديسمبر 2026").
        sub={
          row.validUntil ? (
            <span className="block max-w-24 whitespace-normal">صالح حتى {formatDay(row.validUntil)}</span>
          ) : null
        }
      />
    ),
  },
  {
    key: "supplier",
    label: "المورد",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-36 whitespace-normal">{row.supplier?.name ?? "-"}</span>}
        sub={row.supplier?.code}
      />
    ),
  },
  {
    key: "branch",
    label: "الفرع",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-32 whitespace-normal">{row.branch?.name ?? "-"}</span>}
        sub={row.warehouse?.name ?? "بدون مخزن"}
      />
    ),
  },
  {
    key: "netTotal",
    label: "الصافي",
    render: (row) => (
      <span dir="ltr" className="font-semibold">
        {formatMoney(row.netTotal)}
      </span>
    ),
  },
  {
    key: "status",
    label: "الحالة",
    render: (row) => (
      <div className="flex flex-wrap items-center gap-1">
        <StatusBadge status={row.status} />
        {showsExpired(row) && <StatusBadge expired />}
      </div>
    ),
  },
];

function renderActions(row) {
  return (
    <DocumentRowActions
      basePath="/purchase-quotations"
      row={row}
      canEdit={EDITABLE_STATUSES.includes(row.status)}
      blockedTitle={`لا يمكن تعديل عرض حالته «${getLabel(QUOTATION_STATUSES, row.status)}»`}
    />
  );
}

function QuotationsTable({ rows }) {
  return <DataTable columns={COLUMNS} rows={rows} renderActions={renderActions} />;
}

export default QuotationsTable;
