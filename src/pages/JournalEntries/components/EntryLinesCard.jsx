// The "سطور القيد" card of a journal entry's details: one row per line (in lineNo order) + a "الإجمالي" row with the
// SERVER's totalDebit / totalCredit. Each line is a debit OR a credit: the other column stays EMPTY (accounting
// convention), never "0.00". The customer / supplier / warehouse / employee (1107) / vehicle (an expense, Week 7) of
// a line shows under its account; the account name links to its ledger (كشف حساب).
// errorLineIndex: the row of a failed post ("lines.N" = the N-th saved line = lineNo N + 1), tinted red.
import SectionCard from "../../../components/documents/SectionCard";
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";

// The last row of the table (not a line): rendered by the same columns, told apart by isTotal.
const TOTAL_ROW_ID = "total";

// "العميل: صيدلية الشفاء" / "المورد: …" / "المخزن: …" / "الموظف: …" / "العربية: …" (joined when a line has several),
// or null.
function getLineParty(line) {
  const parts = [];
  if (line.customer) parts.push(`العميل: ${line.customer.name}`);
  if (line.supplier) parts.push(`المورد: ${line.supplier.name}`);
  if (line.warehouse) parts.push(`المخزن: ${line.warehouse.name}`);
  if (line.employee) parts.push(`الموظف: ${line.employee.fullName}`);
  if (line.vehicle) parts.push(`العربية: ${line.vehicle.plateNumber}`);
  return parts.length > 0 ? parts.join(" · ") : null;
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
              <PageLink
                to={`/accounts/${row.accountId}/ledger`}
                title="كشف الحساب"
                className="rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {row.account?.name ?? "-"}
              </PageLink>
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
  { key: "debit", label: "مدين", render: (row) => <AmountCell value={row.debit} blankZero total={row.isTotal} /> },
  { key: "credit", label: "دائن", render: (row) => <AmountCell value={row.credit} blankZero total={row.isTotal} /> },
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
