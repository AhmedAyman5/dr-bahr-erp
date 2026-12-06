// The "سطور القيد" card of a journal entry's details: one row per line (in lineNo order) + a "الإجمالي" row with the
// SERVER's totalDebit / totalCredit. Each line is a debit OR a credit: the other column stays EMPTY (accounting
// convention), never "0.00". The customer / supplier / warehouse of a line shows under its account; the account
// name links to its ledger (كشف حساب).
// errorLineIndex: the row of a failed post ("lines.N" = the N-th saved line = lineNo N + 1), tinted red.
import { Link } from "react-router-dom";
import SectionCard from "../../../components/documents/SectionCard";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatMoney } from "../../../utils/format";

// The last row of the table (not a line): rendered by the same columns, told apart by isTotal.
const TOTAL_ROW_ID = "total";

// "العميل: صيدلية الشفاء" / "المورد: …" / "المخزن: …" (a line has at most one of them), or null.
function getLineParty(line) {
  if (line.customer) return `العميل: ${line.customer.name}`;
  if (line.supplier) return `المورد: ${line.supplier.name}`;
  if (line.warehouse) return `المخزن: ${line.warehouse.name}`;
  return null;
}

// An amount of a line: 0 → empty; the total row is always shown (bold).
function renderAmount(value, isTotal) {
  if (!isTotal && Number(value) === 0) return null;
  return (
    <span dir="ltr" className={`whitespace-nowrap ${isTotal ? "font-bold" : ""}`}>
      {formatMoney(value)}
    </span>
  );
}

const COLUMNS = [
  {
    key: "lineNo",
    label: "م",
    render: (row) => (row.isTotal ? null : <span className="text-slate-500">{row.lineNo}</span>),
  },
  {
    key: "account",
    label: "الحساب",
    render: (row) =>
      row.isTotal ? (
        <span className="font-bold">الإجمالي</span>
      ) : (
        <StackedCell
          main={
            <span className="block max-w-72 whitespace-normal">
              <span dir="ltr">{row.account?.code}</span> —{" "}
              <Link
                to={`/accounts/${row.accountId}/ledger`}
                title="كشف الحساب"
                className="rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {row.account?.name ?? "-"}
              </Link>
            </span>
          }
          sub={getLineParty(row)}
        />
      ),
  },
  {
    key: "description",
    label: "البيان",
    render: (row) =>
      row.isTotal ? null : <span className="block max-w-72 whitespace-normal">{row.description || "-"}</span>,
  },
  { key: "debit", label: "مدين", render: (row) => renderAmount(row.debit, row.isTotal) },
  { key: "credit", label: "دائن", render: (row) => renderAmount(row.credit, row.isTotal) },
];

function EntryLinesCard({ entry, errorLineIndex }) {
  const rows = [
    ...entry.lines,
    { id: TOTAL_ROW_ID, isTotal: true, debit: entry.totalDebit, credit: entry.totalCredit },
  ];

  function getRowClassName(row, index) {
    if (row.isTotal) return "bg-slate-50";
    return index === errorLineIndex ? "bg-red-50" : "";
  }

  return (
    <SectionCard title="سطور القيد">
      <DataTable columns={COLUMNS} rows={rows} rowClassName={getRowClassName} />
    </SectionCard>
  );
}

export default EntryLinesCard;
