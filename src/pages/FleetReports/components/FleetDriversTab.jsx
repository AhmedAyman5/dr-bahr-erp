// مديونية السواقين (GET /reports/fleet-drivers): every employee whose balance on 1107 سلف وعهد الموظفين is not 0 at the
// end of «في تاريخ» (+ = عليه: a shortage / an advance, − = له), by name, + «الإجمالي» (data.total). Filters: في تاريخ
// (today to start, ALWAYS sent; a half-typed date sends nothing: the last answer stays) · الفرع (the EMPLOYEE's).
// A name opens his statement (reports.accounts OR reports.fleet); «سداد» (receipt-vouchers.create, only when he owes)
// opens a NEW receipt voucher pre-filled: party «موظف», this employee, the amount he owes. fleet-reports.txt 3.
import { useState } from "react";
import { HandCoins } from "lucide-react";
import BalanceCell from "../../../components/ui/BalanceCell";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import DateInput from "../../../components/ui/DateInput";
import EmptyState from "../../../components/ui/EmptyState";
import PageLink from "../../../components/ui/PageLink";
import PrintHeader from "../../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../../components/reports/ReportFrame";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import useReport from "../../../hooks/useReport";
import useReportExport from "../../../hooks/useReportExport";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { formatCount } from "../../../utils/format";
import { hasReport, isReportReady } from "../../../utils/reports";
import { DRIVERS_EXCEL_COLUMNS, driversLines, getFleetErrorMessage } from "../fleetReportRows";
import { getFleetDrivers } from "../fleetReportsApi";

const TITLE = "تقرير مديونية السواقين";

// /receipt-vouchers/new?employee=<id>&amount=20.68 (VoucherForm reads both).
function paybackPath(row) {
  return `/receipt-vouchers/new?${new URLSearchParams({ employee: row.employee.id, amount: String(Number(row.balance)) })}`;
}

const COLUMNS = [
  {
    key: "employee",
    label: "الموظف",
    render: (row) =>
      row.isTotal ? (
        <span className="font-bold">الإجمالي</span>
      ) : (
        <PageLink to={`/employees/${row.employee.id}/statement`} title="كشف حساب" className="font-medium text-primary hover:underline">
          {row.employee.fullName}
        </PageLink>
      ),
  },
  { key: "branch", label: "الفرع", render: (row) => row.branch?.name ?? "" },
  { key: "balance", label: "الرصيد", render: (row) => <BalanceCell value={row.balance} party="employee" /> },
];

function FleetDriversTab({ lists, filters, defaults, onChange, noBranch, onFilterNotFound }) {
  const user = useSessionUser();
  const report = useReport(() => getFleetDrivers(filters), [filters.asOf, filters.branchId], {
    noBranch,
    onFilterNotFound,
    errorMessage: getFleetErrorMessage,
  });
  const exporter = useReportExport();
  const lines = driversLines(user, lists, filters);
  const filtersSet = Boolean(filters.branchId) || filters.asOf !== defaults.asOf;
  const canPay = canOpenPage(user, "/receipt-vouchers/new");
  // What the DateInput holds ("" while half typed); filters.asOf = the last full day asked.
  const [inputDay, setInputDay] = useState(filters.asOf);

  function changeDay(value, { invalid }) {
    setInputDay(value);
    if (value && !invalid) onChange({ asOf: value });
  }

  function clearFilters() {
    setInputDay(defaults.asOf);
    onChange({ branchId: "", asOf: defaults.asOf });
  }

  function exportExcel() {
    const rows = [
      ...report.data.rows,
      { employee: { fullName: "الإجمالي" }, branch: null, balance: report.data.total, style: "total" },
    ];
    exporter.run({ fileName: "مديونية السواقين", title: TITLE, lines, columns: DRIVERS_EXCEL_COLUMNS, rows });
  }

  function renderSummary() {
    const { rows, total } = report.data;
    return (
      <span className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <span>{formatCount(rows.length, "موظف", "موظفين")}</span>
        <span className="inline-flex items-center gap-2">
          الإجمالي <BalanceCell value={total} party="employee" />
        </span>
      </span>
    );
  }

  function renderActions(row) {
    if (row.isTotal || Number(row.balance) <= 0) return null;
    return (
      <Button variant="secondary" to={paybackPath(row)} title={`سند قبض بالمبلغ اللي على ${row.employee.fullName}`}>
        <HandCoins size={16} />
        سداد
      </Button>
    );
  }

  function renderReport(data) {
    if (data.rows.length === 0) {
      return <EmptyState tone="success" message="مفيش موظف عليه أو ليه فلوس في التاريخ ده ✓" />;
    }
    const rows = [
      ...data.rows.map((row) => ({ ...row, rowId: row.employee.id })),
      { rowId: "total", isTotal: true, balance: data.total, branch: null },
    ];
    return (
      <DataTable
        columns={COLUMNS}
        rows={rows}
        rowKey="rowId"
        actionsLabel="سداد"
        rowClassName={(row) => (row.isTotal ? "bg-slate-50 font-semibold" : "")}
        renderActions={canPay ? renderActions : undefined}
      />
    );
  }

  return (
    <div>
      {/* Week 11 (0.9): an employee's advance (EA) is on 1107 too, so one who drives nothing can be a row. */}
      <p className="mb-3 text-sm text-slate-500 print:hidden">الرصيد فيه سلف الموظفين كمان</p>
      <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
        <DateInput label="في تاريخ" required value={inputDay} onChange={changeDay} />
        <ReportScopeFilters
          branches={lists.branches}
          warehouses={[]}
          value={filters}
          onChange={({ branchId }) => onChange({ branchId })}
        />
      </FiltersCard>
      <PrintHeader title={TITLE} lines={lines} />
      <ReportBar
        summary={hasReport(report, noBranch) && renderSummary()}
        ready={isReportReady(report, noBranch)}
        exporter={exporter}
        onExport={exportExcel}
      />
      <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل مديونية السواقين...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default FleetDriversTab;
