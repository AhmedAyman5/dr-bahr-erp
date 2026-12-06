// The lines of a statement (كشف حساب), on DataTable. EVERY number comes from the server (never summed here):
//   - first row "رصيد أول المدة" (only with a من تاريخ): the balance column = openingBalance;
//   - one row per line, in the server's order: التاريخ · رقم القيد (→ the entry) · المستند (→ the document; MANUAL
//     → "قيد يدوي") · البيان (a GROUP ledger: "حساب <code>" under it) · مدين · دائن (0 → empty, like the entry
//     lines) · الرصيد after the line (BalanceCell without its meaning line);
//   - last row "الإجمالي": totalDebit · totalCredit · closingBalance.
// Usage: <StatementTable config={config} statement={statement} showOpening={Boolean(dateFrom)} />
import { Link } from "react-router-dom";
import BalanceCell from "../../../components/ui/BalanceCell";
import DataTable from "../../../components/ui/DataTable";
import SourceDocumentLink from "../../../components/ui/SourceDocumentLink";
import StackedCell from "../../../components/ui/StackedCell";
import { formatDay, formatMoney } from "../../../utils/format";
import { getBalanceProps } from "../statementKinds";

// مدين / دائن of a row (key = "debit" | "credit"): 0 → empty; the total row always shows it (bold); the opening row
// has none.
function renderAmount(row, key) {
  if (row.rowType === "opening") return null;
  const value = row[key];
  const isTotal = row.rowType === "total";
  if (!isTotal && Number(value) === 0) return null;
  return (
    <span dir="ltr" className={`whitespace-nowrap ${isTotal ? "font-bold" : ""}`}>
      {formatMoney(value)}
    </span>
  );
}

function renderDocument(row) {
  if (row.sourceType === "MANUAL") return <span className="text-slate-500">قيد يدوي</span>;
  return <SourceDocumentLink movement={row} />;
}

function getColumns(balanceProps, isGroup) {
  return [
    {
      key: "date",
      label: "التاريخ",
      render: (row) =>
        row.rowType === "line" ? <span className="whitespace-nowrap">{formatDay(row.date)}</span> : null,
    },
    {
      key: "entryCode",
      label: "رقم القيد",
      render: (row) =>
        row.rowType === "line" ? (
          <Link
            to={`/journal-entries/${row.entryId}`}
            dir="ltr"
            className="rounded font-medium whitespace-nowrap text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            {row.entryCode}
          </Link>
        ) : null,
    },
    { key: "source", label: "المستند", render: (row) => (row.rowType === "line" ? renderDocument(row) : null) },
    {
      key: "description",
      label: "البيان",
      render: (row) => {
        if (row.rowType === "opening") return <span className="font-semibold">رصيد أول المدة</span>;
        if (row.rowType === "total") return <span className="font-bold">الإجمالي</span>;
        return (
          <StackedCell
            main={<span className="block max-w-56 whitespace-normal">{row.description || "-"}</span>}
            sub={
              isGroup && row.accountCode ? (
                <span>
                  حساب <span dir="ltr">{row.accountCode}</span>
                </span>
              ) : null
            }
          />
        );
      },
    },
    { key: "debit", label: "مدين", render: (row) => renderAmount(row, "debit") },
    { key: "credit", label: "دائن", render: (row) => renderAmount(row, "credit") },
    {
      key: "balance",
      label: "الرصيد",
      render: (row) => <BalanceCell value={row.balance} showMeaning={false} {...balanceProps} />,
    },
  ];
}

// The rows: (opening) + the lines + total. rowId = a unique key (statement lines have no id of their own).
function getRows(statement, showOpening) {
  const rows = [];
  if (showOpening) rows.push({ rowId: "opening", rowType: "opening", balance: statement.openingBalance });
  statement.lines.forEach((line, index) => rows.push({ ...line, rowId: `line-${index}`, rowType: "line" }));
  rows.push({
    rowId: "total",
    rowType: "total",
    debit: statement.totalDebit,
    credit: statement.totalCredit,
    balance: statement.closingBalance,
  });
  return rows;
}

function getRowClassName(row) {
  return row.rowType === "line" ? "" : "bg-slate-50";
}

function StatementTable({ config, statement, showOpening }) {
  const record = statement[config.recordKey];
  const columns = getColumns(getBalanceProps(config, record), Boolean(record.isGroup));

  const rows = getRows(statement, showOpening);
  // dense: 7 columns of money + a balance badge still fit 1280px (sidebar open).
  return <DataTable columns={columns} rows={rows} rowKey="rowId" rowClassName={getRowClassName} dense />;
}

export default StatementTable;
