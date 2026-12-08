// التقرير اليومي (/reports/daily, reports.daily): one day of one branch (or of the whole company): the sales, the cash
// boxes, the profit, the new credit and the day's documents. Docs: ../backend/doc/week6/reports.txt section 1),
// FRONTEND_WEEK6_READ_FIRST PART 2, week6flow 7.1 + 11.4.
//
// The page: ONE lists loader (GET /branch), the filters { date, branchId } (date starts TODAY and is ALWAYS sent, so
// print / Excel name the day), the report loaded at once on every change and kept dimmed while the next answer loads.
// "اليوم" = a DateInput (a half-typed / impossible date sends nothing: the last answer stays) + اليوم السابق / التالي
// (no day after today). Branch scope: ReportScopeFilters (a scoped user sends no branchId). Hidden cost: showCost =
// canViewCost(user), checked ONCE here; the profit card only when the answer also has the cost keys.
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Button from "../../components/ui/Button";
import DateInput from "../../components/ui/DateInput";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PrintHeader from "../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../components/reports/ReportFrame";
import ReportScopeFilters from "../../components/reports/ReportScopeFilters";
import useLoadData from "../../hooks/useLoadData";
import useReport from "../../hooks/useReport";
import useReportExport from "../../hooks/useReportExport";
import useSessionUser from "../../hooks/useSessionUser";
import { isScopedWithoutBranch } from "../../utils/branchScope";
import { addDaysToDay, todayDay } from "../../utils/dates";
import { formatDay } from "../../utils/format";
import { canViewCost } from "../../utils/permissions";
import { hasReport, isReportReady } from "../../utils/reports";
import CashAccounts from "./components/CashAccounts";
import DailyTables from "./components/DailyTables";
import SalesCards from "./components/SalesCards";
import { TITLE, excelSections, isProfitShown, reportLines } from "./dailyReportRows";
import { getBranches, getDailyReport } from "./dailyReportApi";

const SUBTITLE = "يوم واحد: المبيعات، الخزن، الربح، الآجل والمستندات — الفواتير المُرحّلة بس، بالعملة الأساسية";
const NO_NEXT_DAY = "مفيش أيام بعد النهارده";

function DailyReport() {
  const user = useSessionUser();
  const showCost = canViewCost(user);
  const noBranch = isScopedWithoutBranch(user);
  const today = todayDay();

  const lists = useLoadData(getBranches, []);
  // filters = what the report is asked for; inputDay = what the DateInput holds ("" while half typed).
  const [filters, setFilters] = useState(() => ({ date: today, branchId: "" }));
  const [inputDay, setInputDay] = useState(today);
  const report = useReport(() => getDailyReport(filters), [filters.date, filters.branchId], {
    noBranch,
    // A 404 = the chosen branch no longer exists: the list loads again (silently).
    onFilterNotFound: lists.refresh,
  });
  const exporter = useReportExport();

  const profitShown = isProfitShown(showCost, report.data?.profit);
  const filtersSet = inputDay !== today || Boolean(filters.branchId);

  function changeFilters(changes) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  // A full, real day is asked at once; a half-typed / impossible one only waits (the last answer stays).
  function changeDay(value, { invalid }) {
    setInputDay(value);
    if (value && !invalid) changeFilters({ date: value });
  }

  function goToDay(day) {
    setInputDay(day);
    changeFilters({ date: day });
  }

  function clearFilters() {
    setInputDay(today);
    setFilters({ date: today, branchId: "" });
  }

  function exportExcel(lines) {
    exporter.run({ fileName: TITLE, title: TITLE, lines, sections: excelSections(report.data, profitShown) });
  }

  function renderSummary() {
    const { date, branch } = report.data;
    return (
      <span className="font-semibold text-slate-900">
        {formatDay(date)} · {branch?.name ?? "كل الفروع"}
      </span>
    );
  }

  function renderReport(data) {
    return (
      <>
        <SalesCards sales={data.sales} profit={data.profit} profitShown={profitShown} />
        <CashAccounts cash={data.cash} />
        <DailyTables newCredit={data.newCredit} documents={data.documents} />
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    const lines = reportLines(user, lists.data, filters);
    const atToday = filters.date >= today;
    return (
      <>
        <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
          <DateInput label="اليوم" required value={inputDay} onChange={changeDay} />
          <div className="flex flex-wrap gap-2 sm:self-end lg:col-span-2">
            <Button variant="ghost" onClick={() => goToDay(addDaysToDay(filters.date, -1))}>
              <ChevronRight size={16} />
              اليوم السابق
            </Button>
            <Button
              variant="ghost"
              onClick={() => goToDay(addDaysToDay(filters.date, 1))}
              disabled={atToday}
              title={atToday ? NO_NEXT_DAY : undefined}
            >
              اليوم التالي
              <ChevronLeft size={16} />
            </Button>
          </div>
          <ReportScopeFilters branches={lists.data} warehouses={[]} value={filters} onChange={changeFilters} />
        </FiltersCard>
        <PrintHeader title={TITLE} lines={lines} />
        <ReportBar
          summary={hasReport(report, noBranch) && renderSummary()}
          ready={isReportReady(report, noBranch)}
          exporter={exporter}
          onExport={() => exportExcel(lines)}
        />
        <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل التقرير اليومي...">
          {renderReport}
        </ReportBody>
      </>
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title={TITLE} subtitle={SUBTITLE} />
      </div>
      {renderContent()}
    </div>
  );
}

export default DailyReport;
