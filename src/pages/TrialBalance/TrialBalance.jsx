// ميزان المراجعة (/trial-balance): the leaf accounts' debit / credit sums and balances up to a day. Read only; every
// number is the SERVER's (statements.txt section 4). Filters: حتى تاريخ (empty = everything) + "إظهار الحسابات بدون
// حركة" (includeZero). A filter change loads again WITHOUT the full spinner: the last table stays (dimmed) meanwhile.
import { useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import DateInput from "../../components/ui/DateInput";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useLoadData from "../../hooks/useLoadData";
import { formatMoney } from "../../utils/format";
import { getTrialBalance } from "./trialBalanceApi";
import TrialBalanceTable from "./components/TrialBalanceTable";

const TITLE = "ميزان المراجعة";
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
      الميزان غير متوازن — راجع فحص السلامة.{" "}
      <Link
        to="/integrity-check"
        className="rounded font-semibold underline outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        فتح فحص السلامة
      </Link>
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

  const filtersSet = Boolean(filters.dateTo || filters.includeZero || dateInput.invalid);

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
      <PageHeader title={TITLE} subtitle={SUBTITLE} />

      <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4">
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
        {(filtersSet || loading) && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {filtersSet && <ClearFiltersButton onClick={clearFilters} />}
            {loading && <span className="text-sm text-slate-500">جارٍ التحديث...</span>}
          </div>
        )}
      </div>

      <div className={loading ? "opacity-60" : ""}>{renderContent()}</div>
    </div>
  );
}

export default TrialBalance;
