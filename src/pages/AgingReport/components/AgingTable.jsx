// The table of أعمار الديون (dense, 8 columns, fits 1280 with the sidebar open; a long name wraps): العميل / المورد (name → its statement up
// to asOf, code under it) · الرصيد · the 4 age buckets · مدفوع مقدم · أقدم مستند ("من N يوم" under it) + the
// "الإجمالي" row (data.totals). An empty bucket / advance shows an empty cell; 61–90 is amber and أكتر من 90 red
// when ≠ 0. Rows in the server's order; nothing is summed here.
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import { formatCount } from "../../../utils/format";
import { BUCKETS, buildRows, statementPath } from "../agingReportRows";

// The color of a bucket that is not 0 (a warning, never "good / bad" for 0–30 / 31–60).
const BUCKET_TONES = { d61_90: "text-amber-700", over90: "font-semibold text-red-700" };

function isTotal(row) {
  return row.style === "total";
}

function BucketCell({ row, bucketKey }) {
  const tone = Number(row[bucketKey]) !== 0 ? (BUCKET_TONES[bucketKey] ?? "") : "";
  return (
    <span className={tone}>
      <AmountCell value={row[bucketKey]} blankZero total={isTotal(row)} />
    </span>
  );
}

function OldestCell({ row }) {
  if (isTotal(row)) return null;
  if (!row.oldestDocument) return "-";
  return (
    <StackedCell
      main={<span dir="ltr">{row.oldestDocument}</span>}
      sub={row.oldestDays !== null ? `من ${formatCount(row.oldestDays, "يوم", "أيام")}` : null}
    />
  );
}

function getColumns(typeConfig, asOf) {
  return [
    {
      key: "party",
      label: typeConfig.partyLabel,
      render: (row) =>
        isTotal(row) ? (
          "الإجمالي"
        ) : (
          <StackedCell
            main={
              <span className="block max-w-56 whitespace-normal">
                <PageLink to={statementPath(typeConfig, row.partyId, asOf)}>{row.name}</PageLink>
              </span>
            }
            sub={<span dir="ltr">{row.code}</span>}
          />
        ),
    },
    {
      key: "balance",
      label: "الرصيد",
      render: (row) => (
        <span className="font-bold">
          <AmountCell value={row.balance} total />
        </span>
      ),
    },
    ...BUCKETS.map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      render: (row) => <BucketCell row={row} bucketKey={bucket.key} />,
    })),
    { key: "advance", label: "مدفوع مقدم", render: (row) => <AmountCell value={row.advance} blankZero total={isTotal(row)} /> },
    { key: "oldest", label: "أقدم مستند", render: (row) => <OldestCell row={row} /> },
  ];
}

function AgingTable({ typeConfig, data }) {
  return (
    <DataTable
      columns={getColumns(typeConfig, data.asOf)}
      rows={buildRows(data)}
      rowKey="partyId"
      dense
      rowClassName={(row) => (isTotal(row) ? "bg-slate-50 font-bold" : "")}
    />
  );
}

export default AgingTable;
