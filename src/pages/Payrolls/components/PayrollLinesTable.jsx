// The lines of a payroll (PART 3 C), read only, one row per employee (the server's order: by name), every number the
// server's: الموظف · الأساسي (+ البدل) · غياب (+ the days) · تأخير (+ minutes) · إضافي (+ minutes) · مكافآت · جزاءات ·
// المستحق · التأمينات · السلف (+ the advance codes) · الصافي. 11 dense columns that fit 1280 (the counts stacked under
// their amounts, an empty cell for a 0 deduction / addition). The last row = «الإجمالي» from the payroll's HEADER
// (earnedTotal / insuranceTotal / advanceTotal / netTotal: never summed here; the other columns have no total).
// A net below 0 → the row red (highlightId = the one a refused post named: a darker red).
// Usage: <PayrollLinesTable payroll={payroll} highlightId={lineId | null} />
import AmountCell from "../../../components/ui/AmountCell";
import DataTable from "../../../components/ui/DataTable";
import PageLink from "../../../components/ui/PageLink";
import StackedCell from "../../../components/ui/StackedCell";
import { formatCount, formatMoney } from "../../../utils/format";
import { daysText, deductedDays, isNegative, minutesText } from "../payrollHelpers";

const TOTAL_ID = "total";
const isTotal = (row) => row.id === TOTAL_ID;

// An amount with its count under it (days / minutes); a 0 amount = an empty cell.
function AmountWithCount({ value, count }) {
  if (Number(value) === 0) return null;
  return <StackedCell main={<AmountCell value={value} />} sub={count} />;
}

const COLUMNS = [
  {
    key: "employee",
    label: "الموظف",
    render: (row) =>
      isTotal(row) ? (
        <StackedCell main="الإجمالي" sub={formatCount(row.employeesCount, "موظف", "موظفين")} />
      ) : (
        <div className="max-w-36 whitespace-normal">
          <StackedCell main={row.employee?.fullName ?? "-"} sub={<bdi>{row.employee?.code}</bdi>} />
          {Number(row.notEmployedDays) > 0 && (
            <p className="mt-0.5 text-xs text-amber-700">
              اتعين في نص الشهر: {daysText(row.notEmployedDays)} قبل التعيين
            </p>
          )}
        </div>
      ),
  },
  {
    key: "basicSalary",
    label: "الأساسي",
    render: (row) =>
      isTotal(row) ? null : (
        <StackedCell
          main={<AmountCell value={row.basicSalary} />}
          sub={
            Number(row.allowance) > 0 && (
              <span className="whitespace-nowrap">
                البدل <span dir="ltr">{formatMoney(row.allowance)}</span>
              </span>
            )
          }
        />
      ),
  },
  {
    key: "absence",
    label: "غياب",
    render: (row) => (isTotal(row) ? null : <AmountWithCount value={row.absenceDeduction} count={daysText(deductedDays(row))} />),
  },
  {
    key: "late",
    label: "تأخير",
    render: (row) => (isTotal(row) ? null : <AmountWithCount value={row.lateDeduction} count={minutesText(row.lateMinutes)} />),
  },
  {
    key: "overtime",
    label: "إضافي",
    render: (row) =>
      isTotal(row) ? null : <AmountWithCount value={row.overtimeAmount} count={minutesText(row.overtimeMinutes)} />,
  },
  { key: "bonuses", label: "مكافآت", render: (row) => (isTotal(row) ? null : <AmountCell value={row.bonuses} blankZero />) },
  { key: "penalties", label: "جزاءات", render: (row) => (isTotal(row) ? null : <AmountCell value={row.penalties} blankZero />) },
  {
    key: "earned",
    label: "المستحق",
    render: (row) => (
      <span className="font-semibold">
        <AmountCell value={row.earned} total={isTotal(row)} />
      </span>
    ),
  },
  {
    key: "insurance",
    label: "التأمينات",
    render: (row) => <AmountCell value={row.insuranceDeduction} blankZero total={isTotal(row)} />,
  },
  {
    key: "advances",
    label: "السلف",
    render: (row) =>
      isTotal(row) ? (
        <AmountCell value={row.advanceDeduction} total />
      ) : Number(row.advanceDeduction) === 0 ? null : (
        <StackedCell
          main={<AmountCell value={row.advanceDeduction} />}
          sub={(row.advanceDeductions ?? []).map((item) => (
            <PageLink key={item.advanceId} to={`/employee-advances/${item.advanceId}`} dir="ltr" className="block hover:underline">
              {item.advance?.code}
            </PageLink>
          ))}
        />
      ),
  },
  {
    key: "net",
    label: "الصافي",
    render: (row) => (
      <span className={`font-bold ${Number(row.netSalary) < 0 ? "text-red-700" : ""}`}>
        <AmountCell value={row.netSalary} total={isTotal(row)} />
      </span>
    ),
  },
];

// The header's totals as one more row (the same keys as a line).
function totalRow(payroll) {
  return {
    id: TOTAL_ID,
    employeesCount: payroll.employeesCount,
    earned: payroll.earnedTotal,
    insuranceDeduction: payroll.insuranceTotal,
    advanceDeduction: payroll.advanceTotal,
    netSalary: payroll.netTotal,
  };
}

function PayrollLinesTable({ payroll, highlightId = null }) {
  function rowClassName(row) {
    if (isTotal(row)) return "bg-slate-50 font-bold align-top";
    if (row.id === highlightId) return "bg-red-100 align-top";
    if (isNegative(row)) return "bg-red-50 align-top";
    return "align-top";
  }

  return <DataTable columns={COLUMNS} rows={[...payroll.lines, totalRow(payroll)]} dense rowClassName={rowClassName} />;
}

export default PayrollLinesTable;
