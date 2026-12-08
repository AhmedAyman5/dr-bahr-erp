// الميزانية (/reports/balance-sheet, reports.accounts): what the company owns and owes at a date, from the journal
// entries. Docs: ../backend/doc/week6/accounting-reports.txt section 2), FRONTEND_WEEK6_READ_FIRST PART 5.2, week6flow
// 7.1 + 11.8.
//
// NOT branch-scoped (decision 7). Filters: "في تاريخ" (starts TODAY and is ALWAYS sent; a half-typed / impossible date
// sends nothing: the last answer stays) + includeZero. Two columns on screen (الأصول | الخصوم + حقوق الملكية), one in
// print. Every amount is the server's (the totals, the two profit rows, totalLiabilitiesAndEquity); balanced false =
// a bug on the server → a red alert + a link to فحص السلامة. An account name → its ledger up to asOf.
import { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import DateInput from "../../components/ui/DateInput";
import PageLink from "../../components/ui/PageLink";
import PrintHeader from "../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../components/reports/ReportFrame";
import useReport from "../../hooks/useReport";
import useReportExport from "../../hooks/useReportExport";
import { todayDay } from "../../utils/dates";
import { formatDay, formatMoney } from "../../utils/format";
import { hasReport, isReportReady } from "../../utils/reports";
import { AccountSection, ResultRow, StatementTable } from "./components/AccountSection";
import IncludeZeroCheckbox from "./components/IncludeZeroCheckbox";
import { getBalanceSheet } from "./financialStatementsApi";
import {
  BALANCE_TITLE,
  CURRENT_PROFIT_LABEL,
  EXCEL_COLUMNS,
  RETAINED_LABEL,
  balanceExcelRows,
  balanceLines,
  ledgerPath,
} from "./statementRows";

const SUBTITLE = "الأصول = الخصوم + حقوق الملكية في تاريخ، من القيود المُرحّلة، بالعملة الأساسية";

function Money({ value }) {
  return <span dir="ltr">{formatMoney(value)}</span>;
}

function BalancedAlert({ data }) {
  if (data.balanced) {
    return (
      <Alert type="success" className="mt-4">
        الميزانية متوازنة ✓ — الأصول <Money value={data.assets.total} /> = الخصوم وحقوق الملكية{" "}
        <Money value={data.totalLiabilitiesAndEquity} />
      </Alert>
    );
  }
  return (
    <Alert type="error" className="mt-4">
      الميزانية مش متوازنة: كلّم الدعم الفني.{" "}
      <PageLink
        to="/integrity-check"
        className="rounded font-semibold underline outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        fallback={null}
      >
        فتح فحص السلامة
      </PageLink>
    </Alert>
  );
}

function BalanceSheet() {
  const today = todayDay();
  // filters = what the report is asked for; inputDay = what the DateInput holds ("" while half typed).
  const [filters, setFilters] = useState(() => ({ asOf: today, includeZero: false }));
  const [inputDay, setInputDay] = useState(today);
  // A new key gives a fresh DateInput: "مسح الفلاتر" also clears a half-typed date.
  const [dateKey, setDateKey] = useState(0);
  const report = useReport(() => getBalanceSheet(filters), [filters.asOf, filters.includeZero], {
    noBranch: false,
    onFilterNotFound: () => {},
  });
  const exporter = useReportExport();

  const filtersSet = inputDay !== today || filters.includeZero;

  function changeFilters(changes) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  function changeDay(value, { invalid }) {
    setInputDay(value);
    if (value && !invalid) changeFilters({ asOf: value });
  }

  function clearFilters() {
    setInputDay(today);
    setDateKey((key) => key + 1);
    setFilters({ asOf: today, includeZero: false });
  }

  function exportExcel(lines) {
    exporter.run({
      fileName: BALANCE_TITLE,
      title: BALANCE_TITLE,
      lines,
      columns: EXCEL_COLUMNS,
      rows: balanceExcelRows(report.data),
    });
  }

  function renderReport(data) {
    const linkFor = (account) => ledgerPath(account.accountId, { dateTo: data.asOf });
    const { equity } = data;
    return (
      <>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 print:grid-cols-1">
          <StatementTable label="الأصول">
            <AccountSection title="الأصول" section={data.assets} totalLabel="إجمالي الأصول" linkFor={linkFor} />
          </StatementTable>
          <StatementTable label="الخصوم وحقوق الملكية">
            <AccountSection title="الخصوم" section={data.liabilities} totalLabel="إجمالي الخصوم" linkFor={linkFor} />
            <AccountSection
              title="حقوق الملكية"
              section={equity}
              totalLabel="إجمالي حقوق الملكية"
              linkFor={linkFor}
              extraRows={[
                { label: RETAINED_LABEL, amount: equity.retainedEarnings },
                { label: CURRENT_PROFIT_LABEL, amount: equity.currentYearProfit },
              ]}
            />
            <ResultRow label="إجمالي الخصوم وحقوق الملكية" amount={data.totalLiabilitiesAndEquity} />
          </StatementTable>
        </div>
        <BalancedAlert data={data} />
      </>
    );
  }

  const lines = balanceLines(filters);
  return (
    <div>
      <div className="print:hidden">
        <PageHeader title={BALANCE_TITLE} subtitle={SUBTITLE} />
      </div>
      <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
        <DateInput key={dateKey} label="في تاريخ" required value={inputDay} onChange={changeDay} />
        <IncludeZeroCheckbox checked={filters.includeZero} onChange={(includeZero) => changeFilters({ includeZero })} />
      </FiltersCard>
      <PrintHeader title={BALANCE_TITLE} lines={lines} />
      <ReportBar
        summary={
          hasReport(report, false) && (
            <span className="font-semibold text-slate-900">في {formatDay(report.data.asOf)}</span>
          )
        }
        ready={isReportReady(report, false)}
        exporter={exporter}
        onExport={() => exportExcel(lines)}
      />
      <ReportBody report={report} noBranch={false} loadingText="جارٍ تحميل الميزانية...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default BalanceSheet;
