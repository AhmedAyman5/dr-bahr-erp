// The table of the journal entries list: 6 columns + "عرض"; secondary info is stacked under the main value
// (StackedCell). rows = one page of entries (usePaginatedData's items: the header + branch + _count.lines).
// المبلغ = totalDebit (always = totalCredit). An automatic entry's document number links to the document.
import { Link } from "react-router-dom";
import { Eye } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatDay, formatMoney } from "../../../utils/format";
import { JOURNAL_SOURCES, getLabel } from "../../../utils/labels";

const COLUMNS = [
  {
    key: "code",
    label: "رقم القيد",
    render: (row) => (
      <StackedCell
        main={
          <Link to={`/journal-entries/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
            {row.code}
          </Link>
        }
        sub={
          row.isReversal ? (
            <span className="inline-block rounded-full border border-slate-200 bg-slate-100 px-2 text-xs text-slate-700">
              عكسي
            </span>
          ) : null
        }
      />
    ),
  },
  {
    key: "entryDate",
    label: "التاريخ",
    render: (row) => <span className="whitespace-nowrap">{formatDay(row.entryDate)}</span>,
  },
  {
    key: "description",
    label: "البيان",
    // One line (the full text in the tooltip): descriptions can be long ("فاتورة بيع SI-… - <customer>").
    render: (row) => (
      <StackedCell
        main={
          <span className="block max-w-64 truncate" title={row.description}>
            {row.description}
          </span>
        }
        sub={row.branch?.name}
      />
    ),
  },
  {
    key: "source",
    label: "المصدر",
    render: (row) => (
      <StackedCell
        main={<span className="whitespace-nowrap">{getLabel(JOURNAL_SOURCES, row.sourceType)}</span>}
        sub={row.sourceCode ? <SourceDocumentLink movement={row} /> : null}
      />
    ),
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
  {
    key: "amount",
    label: "المبلغ",
    render: (row) => (
      <StackedCell
        main={
          <span dir="ltr" className="whitespace-nowrap font-semibold">
            {formatMoney(row.totalDebit)}
          </span>
        }
        sub={`عدد السطور: ${row._count?.lines ?? 0}`}
      />
    ),
  },
];

function renderActions(row) {
  return (
    <Button variant="ghost" className="px-2" to={`/journal-entries/${row.id}`} title="عرض" aria-label={`عرض ${row.code}`}>
      <Eye size={16} />
    </Button>
  );
}

function EntriesTable({ rows }) {
  return <DataTable columns={COLUMNS} rows={rows} renderActions={renderActions} />;
}

export default EntriesTable;
