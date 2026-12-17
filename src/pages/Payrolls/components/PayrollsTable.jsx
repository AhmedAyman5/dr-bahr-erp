// The table of the payrolls list (مسير الرواتب), 6 columns + عرض, fits 1280 (the money stacked):
//   الرقم (+ الفرع) · الشهر (+ عدد الموظفين) · المستحق (+ التأمينات · السلف) · الصافي · تاريخ الصرف · الحالة.
// Every amount is the server's total (the header of the payroll), never summed here. A DRAFT is edited on its page.
import { Link } from "react-router-dom";
import DocumentRowActions from "../../../components/documents/DocumentRowActions";
import DataTable from "../../../components/ui/DataTable";
import StackedCell from "../../../components/ui/StackedCell";
import StatusBadge from "../../../components/ui/StatusBadge";
import { formatCount, formatDay, formatMoney, formatMonth } from "../../../utils/format";

const BASE_PATH = "/payrolls";

const COLUMNS = [
  {
    key: "code",
    label: "الرقم",
    render: (row) => (
      <StackedCell
        main={
          <Link to={`${BASE_PATH}/${row.id}`} dir="ltr" className="whitespace-nowrap font-medium text-primary hover:underline">
            {row.code}
          </Link>
        }
        sub={row.branch?.name}
      />
    ),
  },
  {
    key: "month",
    label: "الشهر",
    render: (row) => (
      <StackedCell
        main={<span className="whitespace-nowrap">{formatMonth(row.month)}</span>}
        sub={formatCount(row.employeesCount, "موظف", "موظفين")}
      />
    ),
  },
  {
    key: "earnedTotal",
    label: "المستحق",
    render: (row) => (
      <StackedCell
        main={
          <span dir="ltr" className="whitespace-nowrap">
            {formatMoney(row.earnedTotal)}
          </span>
        }
        sub={
          <span className="whitespace-nowrap">
            التأمينات <span dir="ltr">{formatMoney(row.insuranceTotal)}</span> · السلف{" "}
            <span dir="ltr">{formatMoney(row.advanceTotal)}</span>
          </span>
        }
      />
    ),
  },
  {
    key: "netTotal",
    label: "الصافي",
    render: (row) => (
      <span dir="ltr" className={`whitespace-nowrap font-semibold ${Number(row.netTotal) < 0 ? "text-red-700" : ""}`}>
        {formatMoney(row.netTotal)}
      </span>
    ),
  },
  {
    key: "payDate",
    label: "تاريخ الصرف",
    render: (row) =>
      row.payDate ? <span className="whitespace-nowrap">{formatDay(row.payDate)}</span> : <span className="text-slate-400">—</span>,
  },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} /> },
];

function PayrollsTable({ rows }) {
  return (
    <DataTable
      columns={COLUMNS}
      rows={rows}
      renderActions={(row) => <DocumentRowActions basePath={BASE_PATH} row={row} hideEdit />}
    />
  );
}

export default PayrollsTable;
