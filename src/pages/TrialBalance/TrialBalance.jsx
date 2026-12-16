// ميزان المراجعة (/trial-balance): the leaf accounts' debit / credit sums and balances up to a day. Read only; every
// number is the SERVER's (statements.txt section 4). Filters: حتى تاريخ (empty = everything) + "إظهار الحسابات بدون
// حركة" (includeZero). A filter change loads again WITHOUT the full spinner: the last table stays (dimmed) meanwhile.
// طباعة + تصدير Excel like the other accounting reports (PrintHeader, ReportBar; the rows in trialBalanceRows.js).
import { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import DateInput from "../../components/ui/DateInput";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import FiltersStatusRow from "../../components/ui/FiltersStatusRow";
import LoadingState from "../../components/ui/LoadingState";
import PageLink from "../../components/ui/PageLink";
import PrintCredit from "../../components/print/PrintCredit";
import PrintHeader from "../../components/reports/PrintHeader";
import { ReportBar } from "../../components/reports/ReportFrame";
import useLoadData from "../../hooks/useLoadData";
import useReportExport from "../../hooks/useReportExport";
import { formatMoney } from "../../utils/format";
import { getTrialBalance } from "./trialBalanceApi";
import { EXCEL_COLUMNS, TITLE, excelRows, trialBalanceLines } from "./trialBalanceRows";
import TrialBalanceTable from "./components/TrialBalanceTable";

const SUBTITLE = "أرصدة الحسابات الفرعية: مجموع الأرصدة المدينة يساوي مجموع الأرصدة الدائنة";
const NO_FILTERS = { dateTo: "", includeZero: false };

function BalancedAlert({ trialBalance }) {
  const { totals } = trialBalance;
  if (trialBalance.balanced) {
    return (
      <Alert type="success" className="mb-4">
        الميزان متوازن ✓ — مجموع الأرصدة <span dir="ltr">{formatMoney(totals.balanceDebit)}</span> مدين ={" "}
        <span dir="ltr">{formatMoney(totals.balanceCredit)}</span> دائن
      </Alert>
    );
  }
  return (
    <Alert type="error" className="mb-4">
      الميزان غير متوازن: بلّغ الدعم الفني.{" "}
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

function TrialBalance() {
  const [filters, setFilters] = useState(NO_FILTERS);
  // The typed date (DateInput's value + invalid): while it is half typed / impossible nothing is sent (the last
  // valid filter stays).
  const [dateInput, setDateInput] = useState({ value: "", invalid: false });
  // A new key gives a fresh DateInput: "مسح الفلاتر" also clears a half-typed date.
  const [dateKey, setDateKey] = useState(0);

  const { data, loading, error, reload } = useLoadData(
    () => getTrialBalance(filters),
    [filters.dateTo, filters.includeZero],
  );

  const exporter = useReportExport();
  const filtersSet = Boolean(filters.dateTo || filters.includeZero || dateInput.invalid);
  const lines = trialBalanceLines(filters);

  function exportExcel() {
    exporter.run({ fileName: TITLE, title: TITLE, lines, columns: EXCEL_COLUMNS, rows: excelRows(data) });
  }

  function changeDate(value, { invalid }) {
    setDateInput({ value, invalid });
    if (!invalid) setFilters((current) => ({ ...current, dateTo: value }));
  }

  function clearFilters() {
    setFilters(NO_FILTERS);
    setDateInput({ value: "", invalid: false });
    setDateKey((key) => key + 1);
  }

  if (!data && error) {
    return (
      <div>
        <PageHeader title={TITLE} subtitle={SUBTITLE} />
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }
  if (!data) {
    return (
      <div>
        <PageHeader title={TITLE} subtitle={SUBTITLE} />
        <LoadingState message="جارٍ تحميل ميزان المراجعة..." />
      </div>
    );
  }

  function renderContent() {
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (data.accounts.length === 0) {
      return (
        <EmptyState
          message="لا توجد أرصدة حتى هذا التاريخ"
          action={filtersSet ? <ClearFiltersButton onClick={clearFilters} /> : null}
        />
      );
    }
    return (
      <>
        <BalancedAlert trialBalance={data} />
        <TrialBalanceTable trialBalance={data} />
      </>
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title={TITLE} subtitle={SUBTITLE} />
      </div>

      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4 print:hidden">
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DateInput key={dateKey} label="حتى تاريخ" value={dateInput.value} onChange={changeDate} />
          <label className="flex items-center gap-2 pb-2.5 text-sm font-medium text-slate-700 sm:col-span-1 lg:col-span-2">
            <input
              type="checkbox"
              checked={filters.includeZero}
              onChange={(event) => setFilters((current) => ({ ...current, includeZero: event.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 accent-primary focus-visible:ring-2 focus-visible:ring-primary/40"
            />
            إظهار الحسابات بدون حركة
          </label>
        </div>
        <FiltersStatusRow filtersSet={filtersSet} onClear={clearFilters} loading={loading} />
      </div>

      <PrintHeader title={TITLE} lines={lines} />
      <ReportBar ready={!loading && !error} exporter={exporter} onExport={exportExcel} />
      <div className={loading ? "opacity-60" : ""}>{renderContent()}</div>
      {data && <PrintCredit />}
    </div>
  );
}

export default TrialBalance;
