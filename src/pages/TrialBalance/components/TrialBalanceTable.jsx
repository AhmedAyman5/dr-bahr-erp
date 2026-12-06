// The rows of ميزان المراجعة, on DataTable. EVERY number is the server's (never summed here):
//   الحساب ("<code> — <name>" → its ledger; the type under it) · حركة مدينة · حركة دائنة · رصيد مدين · رصيد دائن
//   (0 → empty) + a last row "الإجمالي" with the server's 4 totals (always shown, bold).
// Usage: <TrialBalanceTable trialBalance={data} />
import { Link } from "react-router-dom";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import { formatMoney } from "../../../utils/format";
import { ACCOUNT_TYPES, getLabel } from "../../../utils/labels";

function renderAmount(row, key) {
  const isTotal = row.rowType === "total";
  if (!isTotal && Number(row[key]) === 0) return null;
  return (
    <span dir="ltr" className={`whitespace-nowrap ${isTotal ? "font-bold" : ""}`}>
      {formatMoney(row[key])}
    </span>
  );
}

function renderAccount(row) {
  if (row.rowType === "total") return <span className="font-bold">الإجمالي</span>;
  return (
    <StackedCell
      main={
        <Link
          to={`/accounts/${row.accountId}/ledger`}
          className="rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <span dir="ltr">{row.code}</span> — {row.name}
        </Link>
      }
      sub={getLabel(ACCOUNT_TYPES, row.type)}
    />
  );
}

const COLUMNS = [
  { key: "account", label: "الحساب", render: renderAccount },
  { key: "debit", label: "حركة مدينة", render: (row) => renderAmount(row, "debit") },
  { key: "credit", label: "حركة دائنة", render: (row) => renderAmount(row, "credit") },
  { key: "balanceDebit", label: "رصيد مدين", render: (row) => renderAmount(row, "balanceDebit") },
  { key: "balanceCredit", label: "رصيد دائن", render: (row) => renderAmount(row, "balanceCredit") },
];

function getRowClassName(row) {
  return row.rowType === "total" ? "bg-slate-50" : "";
}

function TrialBalanceTable({ trialBalance }) {
  const rows = [
    ...trialBalance.accounts.map((account) => ({ ...account, rowId: account.accountId, rowType: "account" })),
    { ...trialBalance.totals, rowId: "total", rowType: "total" },
  ];
  return <DataTable columns={COLUMNS} rows={rows} rowKey="rowId" rowClassName={getRowClassName} />;
}

export default TrialBalanceTable;
