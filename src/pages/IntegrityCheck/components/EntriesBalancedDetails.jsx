// ENTRIES_BALANCED: "عدد القيود غير المتوازنة: N" + (N > 0) the entries the server listed (at most 50):
// رقم القيد (→ the entry) · إجمالي المدين · إجمالي الدائن (the header) · مدين السطور · دائن السطور (the lines' sums).
import { Link } from "react-router-dom";
import DataTable from "../../../components/ui/DataTable";
import { formatMoney, formatNumber } from "../../../utils/format";
import { DetailRows } from "./DetailRows";

function money(key) {
  return (row) => (
    <span dir="ltr" className="whitespace-nowrap">
      {formatMoney(row[key])}
    </span>
  );
}

const COLUMNS = [
  {
    key: "code",
    label: "رقم القيد",
    render: (row) => (
      <Link
        to={`/journal-entries/${row.id}`}
        dir="ltr"
        className="rounded font-medium whitespace-nowrap text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        {row.code}
      </Link>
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
