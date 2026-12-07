// ENTRIES_BALANCED: "عدد القيود غير المتوازنة: N" + (N > 0) the entries the server listed (at most 50):
// رقم القيد (→ the entry) · إجمالي المدين · إجمالي الدائن (the header) · مدين السطور · دائن السطور (the lines' sums).
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import { formatNumber } from "../../../utils/format";
import { DetailRows } from "./DetailRows";

function money(key) {
  return (row) => <AmountCell value={row[key]} />;
}

const COLUMNS = [
  {
    key: "code",
    label: "رقم القيد",
    render: (row) => (
      <PageLink
        to={`/journal-entries/${row.id}`}
        dir="ltr"
        className="rounded font-medium whitespace-nowrap text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        {row.code}
      </PageLink>
    ),
  },
  { key: "totalDebit", label: "إجمالي المدين", render: money("totalDebit") },
  { key: "totalCredit", label: "إجمالي الدائن", render: money("totalCredit") },
  { key: "linesDebit", label: "مدين السطور", render: money("linesDebit") },
  { key: "linesCredit", label: "دائن السطور", render: money("linesCredit") },
];

function EntriesBalancedDetails({ details }) {
  const entries = details.entries ?? [];
  return (
    <div className="space-y-3">
      <DetailRows rows={[{ label: "عدد القيود غير المتوازنة", value: formatNumber(details.unbalanced) }]} />
      {entries.length > 0 && (
        <div className="max-h-96 overflow-y-auto">
          <DataTable columns={COLUMNS} rows={entries} dense />
        </div>
      )}
    </div>
  );
}

export default EntriesBalancedDetails;
