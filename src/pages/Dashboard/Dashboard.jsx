// لوحة المتابعة (on the home page "/", dashboard.view): loaded LAZILY by pages/Home (its own chunk). Docs:
// ../backend/doc/week6/dashboard.txt, FRONTEND_WEEK6_READ_FIRST PART 6.2 + 7.3, week6flow 11.3 + 11.10.
//
// The page: ONE lists loader (GET /branch), the filters { date, branchId } (date starts TODAY and is ALWAYS sent), the
// answer loaded at once on every change and kept dimmed while the next one loads (hooks/useReport + ReportFrame's
// FiltersCard / ReportBody). "اليوم" = a DateInput (a half-typed / impossible date sends nothing: the last answer
// stays). Branch scope: ReportScopeFilters (a scoped user sends no branchId; without a branch nothing is asked).
// No print / Excel here: every card links to its full report.
// EVERY BLOCK HAS ITS OWN PERMISSION: a block the user may not see is ABSENT from the answer → only the blocks present
// are drawn (never a placeholder, never a "0"). The red backup bar: BackupWarning, ONLY for backup.manage.
import { useState } from "react";
import DateInput from "../../components/ui/DateInput";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import { FiltersCard, ReportBody } from "../../components/reports/ReportFrame";
import ReportScopeFilters from "../../components/reports/ReportScopeFilters";
import useLoadData from "../../hooks/useLoadData";
import useReport from "../../hooks/useReport";
import useSessionUser from "../../hooks/useSessionUser";
import { isScopedWithoutBranch } from "../../utils/branchScope";
import { todayDay } from "../../utils/dates";
import { formatDay } from "../../utils/format";
import { hasPermission } from "../../utils/permissions";
import BackupWarning from "./components/BackupWarning";
import KpiCards from "./components/KpiCards";
import LowStockCard from "./components/LowStockCard";
import MoneyCard from "./components/MoneyCard";
import SalesChart from "./components/SalesChart";
import TopProducts from "./components/TopProducts";
import { getBranches, getDashboard } from "./dashboardApi";

function Dashboard() {
  const user = useSessionUser();
  const noBranch = isScopedWithoutBranch(user);
  const today = todayDay();

  const lists = useLoadData(getBranches, []);
  // filters = what is asked for; inputDay = what the DateInput holds ("" while half typed).
  const [filters, setFilters] = useState(() => ({ date: today, branchId: "" }));
  const [inputDay, setInputDay] = useState(today);
  const report = useReport(() => getDashboard(filters), [filters.date, filters.branchId], {
    noBranch,
    // A 404 = the chosen branch no longer exists: the list loads again (silently).
    onFilterNotFound: lists.refresh,
  });

  const filtersSet = inputDay !== today || Boolean(filters.branchId);

  function changeFilters(changes) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  // A full, real day is asked at once; a half-typed / impossible one only waits (the last answer stays).
  function changeDay(value, { invalid }) {
    setInputDay(value);
    if (value && !invalid) changeFilters({ date: value });
  }

  function clearFilters() {
    setInputDay(today);
    setFilters({ date: today, branchId: "" });
  }

  function renderDashboard(data) {
    return (
      <>
        <p className="mb-3 text-sm font-semibold text-slate-900">
          {formatDay(data.date)} · {data.branch?.name ?? "كل الفروع"}
        </p>
        <KpiCards data={data} today={today} />
        <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
          <SalesChart points={data.salesChart} />
          <TopProducts products={data.topProducts} />
        </div>
        {(data.money || data.lowStock) && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.money && <MoneyCard money={data.money} />}
            {data.lowStock && <LowStockCard lowStock={data.lowStock} />}
          </div>
        )}
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    return (
      <>
        <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
          <DateInput label="اليوم" required value={inputDay} onChange={changeDay} />
          <ReportScopeFilters branches={lists.data} warehouses={[]} value={filters} onChange={changeFilters} />
        </FiltersCard>
        <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل لوحة المتابعة...">
          {renderDashboard}
        </ReportBody>
      </>
    );
  }

  return (
    <div>
      {hasPermission(user, "backup.manage") && <BackupWarning />}
      {renderContent()}
    </div>
  );
}

export default Dashboard;
