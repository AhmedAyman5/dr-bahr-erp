// تقارير المخزن (/reports/stock, reports.stock): three reports on the stock AS IT IS NOW, one tab each —
// قيمة المخزون (?tab=value, default) · حد الطلب (?tab=reorder) · الصلاحية التقديرية (?tab=expiry).
// Docs: ../backend/doc/week6/reports.txt sections 4 - 6, FRONTEND_WEEK6_READ_FIRST PART 4, week6flow 11.7.
//
// The page: ONE lists loader (branches + warehouses + categories, for the filters and the names), ONE filters state
// kept when switching tabs, the tab in the URL (replace). Each tab loads its own report (useLoadData, deps = the
// filters it uses), keeps its last answer dimmed while a filter loads, and has its own print header, print and
// Excel buttons. Branch scope: the shared ReportScopeFilters (a scoped user sends no branchId). Hidden cost:
// showCost = canViewCost(user), checked ONCE here.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import ReportTabs from "../../components/reports/ReportTabs";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { isScopedWithoutBranch } from "../../utils/branchScope";
import { canViewCost } from "../../utils/permissions";
import { NO_FILTERS } from "./reportFilters";
import { getBranches, getCategories, getWarehouses } from "./stockReportsApi";
import ExpiryTab from "./components/ExpiryTab";
import ReorderTab from "./components/ReorderTab";
import StockValueTab from "./components/StockValueTab";

const SUBTITLE = "المخزن زي ما هو دلوقتي: قيمته، اللي محتاج يتطلب، واللي صلاحيته قربت";
const TABS = [
  { id: "value", label: "قيمة المخزون", Component: StockValueTab },
  { id: "reorder", label: "حد الطلب", Component: ReorderTab },
  { id: "expiry", label: "الصلاحية التقديرية", Component: ExpiryTab },
];

async function loadLists() {
  const [branches, warehouses, categories] = await Promise.all([getBranches(), getWarehouses(), getCategories()]);
  return { branches, warehouses, categories };
}

function StockReports() {
  const user = useSessionUser();
  const showCost = canViewCost(user);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.find((item) => item.id === searchParams.get("tab")) ?? TABS[0];

  const lists = useLoadData(loadLists, []);
  const [filters, setFilters] = useState(NO_FILTERS);

  function changeTab(id) {
    setSearchParams({ tab: id }, { replace: true });
  }

  function changeFilters(changes) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    const TabComponent = tab.Component;
    return (
      <TabComponent
        // A new tab starts its own report (its own loading / export state).
        key={tab.id}
        lists={lists.data}
        filters={filters}
        onChange={changeFilters}
        onClear={() => setFilters(NO_FILTERS)}
        showCost={showCost}
        noBranch={isScopedWithoutBranch(user)}
        // A 404 = a filter id that no longer exists (deleted meanwhile): the lists load again (silently).
        onFilterNotFound={lists.refresh}
      />
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title="تقارير المخزن" subtitle={SUBTITLE} />
        <ReportTabs tabs={TABS} activeId={tab.id} onChange={changeTab} />
      </div>
      {renderContent()}
    </div>
  );
}

export default StockReports;
