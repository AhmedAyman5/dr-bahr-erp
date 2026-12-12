// تقارير الهالك والصيانة (/reports/service, reports.service): two reports, one tab each (the تقارير الأسطول pattern) —
// نسبة الهالك (?tab=scrap, default) · تقرير الصيانة (?tab=maintenance).
// Docs: ../backend/doc/week8/service-reports.txt, FRONTEND_WEEK8_READ_FIRST PART 4, week8flow W8-19 / W8-20.
//
// The page: ONE lists loader (branches + categories; products / suppliers / employees only with products.view /
// suppliers.view / employees.view or users.manage: not asked + filter hidden otherwise), ONE filters state kept when
// switching tabs, the tab in the URL (replace). Each tab loads its own report (useReport), print header, print and
// Excel. Branch scope: ReportScopeFilters. Hidden cost: a cost column / card only when the server sent totalCost.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import ReportTabs from "../../components/reports/ReportTabs";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { isScopedWithoutBranch } from "../../utils/branchScope";
import { hasPermission } from "../../utils/permissions";
import { getDefaultFilters } from "./serviceReportRows";
import { getBranches, getCategories, getEmployees, getProducts, getSuppliers } from "./serviceReportsApi";
import MaintenanceReportTab from "./components/MaintenanceReportTab";
import ScrapRateTab from "./components/ScrapRateTab";

const SUBTITLE = "أنهي صنف بيبوظ أكتر وبضاعة مين، والصيانة ماشية إزاي وبتكلفنا كام";
const TABS = [
  { id: "scrap", label: "نسبة الهالك", Component: ScrapRateTab },
  { id: "maintenance", label: "تقرير الصيانة", Component: MaintenanceReportTab },
];

async function loadLists({ canProducts, canSuppliers, canEmployees }) {
  const [branches, categories, products, suppliers, employees] = await Promise.all([
    getBranches(),
    getCategories(),
    canProducts ? getProducts() : null,
    canSuppliers ? getSuppliers() : null,
    canEmployees ? getEmployees() : null,
  ]);
  return { branches, categories, products, suppliers, employees };
}

function ServiceReports() {
  const user = useSessionUser();
  const canProducts = hasPermission(user, "products.view");
  const canSuppliers = hasPermission(user, "suppliers.view");
  const canEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.find((item) => item.id === searchParams.get("tab")) ?? TABS[0];

  const lists = useLoadData(
    () => loadLists({ canProducts, canSuppliers, canEmployees }),
    [canProducts, canSuppliers, canEmployees],
  );
  const [defaults] = useState(getDefaultFilters);
  const [filters, setFilters] = useState(defaults);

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
        key={tab.id}
        lists={lists.data}
        filters={filters}
        defaults={defaults}
        onChange={changeFilters}
        noBranch={isScopedWithoutBranch(user)}
        // A 404 = a filter id that no longer exists: the lists load again (silently).
        onFilterNotFound={lists.refresh}
      />
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title="تقارير الهالك والصيانة" subtitle={SUBTITLE} />
        <ReportTabs tabs={TABS} activeId={tab.id} onChange={changeTab} />
      </div>
      {renderContent()}
    </div>
  );
}

export default ServiceReports;
