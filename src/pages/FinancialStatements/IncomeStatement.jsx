// قائمة الدخل (/reports/income-statement, reports.accounts): the profit of a period, from the journal entries. Docs:
// ../backend/doc/week6/accounting-reports.txt section 1), FRONTEND_WEEK6_READ_FIRST PART 5.1, week6flow 7.1 + 11.8.
//
// NOT branch-scoped (decision 7): الفرع is a plain FILTER for every user ("كل الفروع"), no ReportScopeFilters. The
// page: ONE lists loader (GET /branch), the filters { dateFrom, dateTo, branchId, includeZero } (start: the CURRENT
// month, every branch, includeZero off), من / إلى + PeriodPresets, the report loaded at once on every change and kept
// dimmed while the next answer loads. Every amount is the server's (the totals, مجمل الربح = grossIncome, صافي الربح);
// an account name → its ledger with the same period (+ branch).
import { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import DateRangeInputs from "../../components/ui/DateRangeInputs";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Select from "../../components/ui/Select";
import PeriodPresets from "../../components/reports/PeriodPresets";
import PrintHeader from "../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../components/reports/ReportFrame";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import useReport from "../../hooks/useReport";
import useReportExport from "../../hooks/useReportExport";
import { formatMoney } from "../../utils/format";
import { hasReport, isReportReady } from "../../utils/reports";
import { AccountSection, ResultRow, StatementTable } from "./components/AccountSection";
import IncludeZeroCheckbox from "./components/IncludeZeroCheckbox";
import { getBranches, getIncomeStatement } from "./financialStatementsApi";
import {
  EXCEL_COLUMNS,
  INCOME_TITLE,
  defaultIncomeFilters,
  incomeExcelRows,
  incomeLines,
  isLoss,
  ledgerPath,
  netProfitLabel,
} from "./statementRows";

const SUBTITLE = "الإيرادات − تكلفة المبيعات − المصروفات في فترة، من القيود المُرحّلة، بالعملة الأساسية";

function IncomeStatement() {
  const lists = useLoadData(getBranches, []);
  const [defaults] = useState(defaultIncomeFilters);
  const [filters, setFilters] = useState(defaults);
  const dateRange = useDateRangeFilter((dates) => changeFilters(dates), {
    dateFrom: defaults.dateFrom,
    dateTo: defaults.dateTo,
  });
  const report = useReport(
    () => getIncomeStatement(filters),
    [filters.dateFrom, filters.dateTo, filters.branchId, filters.includeZero],
    // A 404 = the chosen branch no longer exists: the list loads again (silently).
    { noBranch: false, onFilterNotFound: lists.refresh },
  );
  const exporter = useReportExport();

  const filtersSet = Boolean(
    dateRange.dates.dateFrom !== defaults.dateFrom ||
      dateRange.dates.dateTo !== defaults.dateTo ||
      filters.branchId ||
      filters.includeZero,
  );

  function changeFilters(changes) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  function clearFilters() {
    setFilters(defaults);
    dateRange.set({ dateFrom: defaults.dateFrom, dateTo: defaults.dateTo });
  }

  function exportExcel(lines) {
    exporter.run({
      fileName: INCOME_TITLE,
      title: INCOME_TITLE,
      lines,
      columns: EXCEL_COLUMNS,
      rows: incomeExcelRows(report.data),
    });
  }

  function renderSummary() {
    const { netProfit } = report.data;
    return (
      <span className={`font-bold ${isLoss(netProfit) ? "text-red-700" : "text-green-700"}`}>
        {netProfitLabel(netProfit)} <span dir="ltr">{formatMoney(netProfit)}</span>
      </span>
    );
  }

  function renderReport(data) {
    // The ledger with the period (+ branch) of THIS answer.
    const linkFor = (account) =>
      ledgerPath(account.accountId, { dateFrom: data.dateFrom, dateTo: data.dateTo, branchId: data.branchId });
    return (
      <StatementTable label={INCOME_TITLE}>
        <AccountSection title="الإيرادات" section={data.revenue} totalLabel="إجمالي الإيرادات" linkFor={linkFor} />
        <AccountSection
          title="تكلفة المبيعات"
          section={data.costOfSales}
          totalLabel="إجمالي تكلفة المبيعات"
          linkFor={linkFor}
        />
        <ResultRow label="مجمل الربح" amount={data.grossIncome} />
        <AccountSection
          title="المصروفات"
          section={data.operatingExpenses}
          totalLabel="إجمالي المصروفات"
          linkFor={linkFor}
        />
        <ResultRow
          label={netProfitLabel(data.netProfit)}
          amount={data.netProfit}
          tone={isLoss(data.netProfit) ? "red" : "green"}
          big
        />
      </StatementTable>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    const lines = incomeLines(lists.data, filters);
    return (
      <>
        <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
          <DateRangeInputs range={dateRange} />
          <PeriodPresets range={dateRange} className="sm:col-span-2" />
          <Select
            label="الفرع"
            value={filters.branchId}
            onChange={(event) => changeFilters({ branchId: event.target.value })}
            options={[
              { value: "", label: "كل الفروع" },
              ...lists.data.map((branch) => ({ value: branch.id, label: branch.name })),
            ]}
          />
          <IncludeZeroCheckbox
            checked={filters.includeZero}
            onChange={(includeZero) => changeFilters({ includeZero })}
          />
        </FiltersCard>
        <PrintHeader title={INCOME_TITLE} lines={lines} />
        <ReportBar
          summary={hasReport(report, false) && renderSummary()}
          ready={isReportReady(report, false)}
          exporter={exporter}
          onExport={() => exportExcel(lines)}
        />
        <ReportBody report={report} noBranch={false} loadingText="جارٍ تحميل قائمة الدخل...">
          {renderReport}
        </ReportBody>
      </>
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title={INCOME_TITLE} subtitle={SUBTITLE} />
      </div>
      {renderContent()}
    </div>
  );
}

export default IncomeStatement;
