// تقرير المبيعات والأرباح (/reports/sales, reports.sales) and تقرير المشتريات (/reports/purchases,
// reports.purchases): ONE component, the kind from the route (keyed: switching starts fresh), its texts / keys in
// tradeReportKinds.js. Docs: ../backend/doc/week6/reports.txt sections 2) and 3), FRONTEND_WEEK6_READ_FIRST PART 3,
// week6flow 7.1, 8, 11.5, 11.6.
//
// The page: ONE lists loader (branches + categories always; products / customers | suppliers / users only with their
// permission: a list the user may not read is not requested and its filter is hidden), ONE filters state (defaults:
// the kind's groupBy + the CURRENT month), the report loaded at once on every change (dates only when the range is
// valid: useDateRangeFilter) and kept dimmed while the next answer loads. Branch scope: ReportScopeFilters (a scoped
// user sends no branchId). Hidden cost: showCost = canViewCost(user), checked ONCE here (sales only).
import { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PrintHeader from "../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../components/reports/ReportFrame";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import useReport from "../../hooks/useReport";
import useReportExport from "../../hooks/useReportExport";
import useSessionUser from "../../hooks/useSessionUser";
import { isScopedWithoutBranch } from "../../utils/branchScope";
import { monthEndDay } from "../../utils/dates";
import { formatMoney, formatNumber } from "../../utils/format";
import { canViewCost, hasPermission } from "../../utils/permissions";
import { hasReport, isReportReady } from "../../utils/reports";
import TradeReportFilters from "./components/TradeReportFilters";
import TradeReportTable from "./components/TradeReportTable";
import { TRADE_REPORT_KINDS } from "./tradeReportKinds";
import { buildRows, defaultFilters, excelColumns, filtersDiffer, reportLines } from "./tradeReportRows";
import {
  getBranches,
  getCategories,
  getCustomers,
  getProducts,
  getSuppliers,
  getTradeReport,
  getUsers,
} from "./tradeReportsApi";

// access = { products, parties, users }: which optional lists the user may read (null = not asked).
async function loadLists(kindId, access) {
  const getParties = kindId === "sales" ? getCustomers : getSuppliers;
  const [branches, categories, products, parties, users] = await Promise.all([
    getBranches(),
    getCategories(),
    access.products ? getProducts() : null,
    access.parties ? getParties() : null,
    access.users ? getUsers() : null,
  ]);
  return { branches, categories, products, parties, users };
}

function TradeReport({ kind: kindId }) {
  const kind = TRADE_REPORT_KINDS[kindId];
  const user = useSessionUser();
  const showCost = kind.hasCost && canViewCost(user);
  const noBranch = isScopedWithoutBranch(user);
  const canProducts = hasPermission(user, "products.view");
  const canParties = hasPermission(user, kind.party.permission);
  const canUsers = kind.hasUserFilter && hasPermission(user, "users.manage");

  const lists = useLoadData(
    () => loadLists(kind.id, { products: canProducts, parties: canParties, users: canUsers }),
    [kind.id, canProducts, canParties, canUsers],
  );
  const [defaults] = useState(() => defaultFilters(kind));
  const [filters, setFilters] = useState(defaults);
  const dateRange = useDateRangeFilter((dates) => changeFilters(dates), {
    dateFrom: defaults.dateFrom,
    dateTo: defaults.dateTo,
  });
  const report = useReport(
    () => getTradeReport(kind, filters),
    [
      filters.groupBy,
      filters.dateFrom,
      filters.dateTo,
      filters.branchId,
      filters.partyId,
      filters.productId,
      filters.categoryId,
      filters.userId,
    ],
    // A 404 = a filter id that no longer exists: the lists load again (silently).
    { noBranch, onFilterNotFound: lists.refresh },
  );
  const exporter = useReportExport();

  const filtersSet = filtersDiffer(filters, dateRange.dates, defaults);
  // The cost columns: sales + cost.view, and only when the answer has them.
  const costShown = showCost && report.data?.totals?.totalCost !== undefined;

  function changeFilters(changes) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  function clearFilters() {
    setFilters(defaults);
    dateRange.set({ dateFrom: defaults.dateFrom, dateTo: defaults.dateTo });
  }

  // A month row → that month's days.
  function openMonth(month) {
    changeFilters({ groupBy: "day" });
    dateRange.set({ dateFrom: `${month}-01`, dateTo: monthEndDay(month) });
  }

  function exportExcel(lines) {
    exporter.run({
      fileName: kind.fileName,
      title: kind.title,
      lines,
      columns: excelColumns(kind, filters.groupBy, costShown),
      rows: buildRows(report.data),
    });
  }

  function renderSummary() {
    const { rows, totals } = report.data;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span>{formatNumber(rows.length)} صف</span>
        <span className="font-bold text-slate-900">
          {kind.netLabel} <span dir="ltr">{formatMoney(totals[kind.netKey])}</span>
        </span>
        {costShown && totals.grossProfit !== undefined && (
          <span className="font-bold text-slate-900">
            مجمل الربح <span dir="ltr">{formatMoney(totals.grossProfit)}</span> (
            <span dir="ltr">{totals.grossMargin}%</span>)
          </span>
        )}
      </span>
    );
  }

  function renderReport(data) {
    if (data.rows.length === 0) {
      return (
        <EmptyState
          message={kind.emptyText}
          action={filtersSet ? <ClearFiltersButton onClick={clearFilters} /> : undefined}
        />
      );
    }
    return (
      <TradeReportTable
        kind={kind}
        data={data}
        groupBy={data.filters?.groupBy ?? filters.groupBy}
        costShown={costShown}
        onOpenMonth={openMonth}
      />
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    const lines = reportLines(kind, user, lists.data, filters);
    return (
      <>
        <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
          <TradeReportFilters
            kind={kind}
            lists={lists.data}
            filters={filters}
            onChange={changeFilters}
            dateRange={dateRange}
          />
        </FiltersCard>
        <PrintHeader title={kind.title} lines={lines} />
        <ReportBar
          summary={hasReport(report, noBranch) && renderSummary()}
          ready={isReportReady(report, noBranch)}
          exporter={exporter}
          onExport={() => exportExcel(lines)}
        />
        <ReportBody report={report} noBranch={noBranch} loadingText={kind.loadingText}>
          {renderReport}
        </ReportBody>
      </>
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title={kind.title} subtitle={kind.subtitle} />
      </div>
      {renderContent()}
    </div>
  );
}

export default TradeReport;
