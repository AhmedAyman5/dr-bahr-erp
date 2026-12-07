// The table of the stock counts list: 5 columns + one row action ("متابعة العد" for a DRAFT, "عرض" for a POSTED
// count). The branch is stacked under the warehouse (StackedCell).
// rows = one page of counts (usePaginatedData's items). canCount false (no stock-counts.create): a DRAFT shows "عرض".
import { Link } from "react-router-dom";
import { ClipboardCheck, Eye } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatNumber } from "../../../utils/format";

function renderActions(row, canCount) {
  const draft = row.status === "DRAFT" && canCount;
  return (
    <Button variant={draft ? "secondary" : "ghost"} to={`/stock-counts/${row.id}`} className="whitespace-nowrap">
      {draft ? <ClipboardCheck size={16} /> : <Eye size={16} />}
      {draft ? "متابعة العد" : "عرض"}
    </Button>
  );
}

const COLUMNS = [
  {
    key: "code",
    label: "رقم الجرد",
    render: (row) => (
      <Link to={`/stock-counts/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
        {row.code}
      </Link>
    ),
  },
  {
    key: "countDate",
    label: "التاريخ",
    render: (row) => <span className="whitespace-nowrap">{formatDay(row.countDate)}</span>,
  },
  {
    key: "warehouse",
    label: "المخزن",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-48 whitespace-normal">{row.warehouse?.name ?? "-"}</span>}
        sub={row.warehouse?.branch?.name}
      />
    ),
  },
  { key: "lines", label: "الأصناف", render: (row) => formatNumber(row._count?.lines ?? 0) },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

function CountsTable({ rows, canCount }) {
  return <DataTable columns={COLUMNS} rows={rows} renderActions={(row) => renderActions(row, canCount)} />;
}

export default CountsTable;
