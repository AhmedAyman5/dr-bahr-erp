// تقارير الأسطول (/reports/fleet, reports.fleet): three reports, one tab each (like تقارير المخزن) —
// تكلفة الأسطول (?tab=costs, default) · التنبيهات (?tab=alerts) · مديونية السواقين (?tab=drivers).
// Docs: ../backend/doc/week7/fleet-reports.txt 1 - 3, FRONTEND_WEEK7_READ_FIRST PART 4, week7flow 11.5.
//
// The page: ONE lists loader (branches + the vehicles for the costs' العربية filter, only with vehicles.view), ONE
// filters state kept when switching tabs, the tab in the URL (replace). Each tab loads its own report (useReport:
// filters apply at once, the last answer stays dimmed while the next loads) and has its own print header, print and
// Excel. Branch scope: ReportScopeFilters (a scoped user's الفرع is locked on his branch and no branchId is sent). No
// cost key in these reports (nothing hidden by cost.view).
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
import { getDefaultFilters } from "./fleetReportRows";
import { getBranches, getVehicles } from "./fleetReportsApi";
import FleetAlertsTab from "./components/FleetAlertsTab";
import FleetCostsTab from "./components/FleetCostsTab";
import FleetDriversTab from "./components/FleetDriversTab";

const SUBTITLE = "العربيات صرفت كام ومشيت قد إيه، اللي قرب يخلص، وفلوس الموظفين";
const TABS = [
  { id: "costs", label: "تكلفة الأسطول", Component: FleetCostsTab },
  { id: "alerts", label: "التنبيهات", Component: FleetAlertsTab },
  { id: "drivers", label: "مديونية السواقين", Component: FleetDriversTab },
];

async function loadLists(canListVehicles) {
  const [branches, vehicles] = await Promise.all([getBranches(), canListVehicles ? getVehicles() : null]);
  return { branches, vehicles };
}

function FleetReports() {
  const user = useSessionUser();
  const canListVehicles = hasPermission(user, "vehicles.view");
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.find((item) => item.id === searchParams.get("tab")) ?? TABS[0];

  const lists = useLoadData(() => loadLists(canListVehicles), [canListVehicles]);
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
        // A new tab starts its own report (its own loading / export state).
        key={tab.id}
        lists={lists.data}
        filters={filters}
        defaults={defaults}
        // "مسح الفلاتر" of a tab = onChange(its part of `defaults`).
        onChange={changeFilters}
        noBranch={isScopedWithoutBranch(user)}
        // A 404 = a filter id that no longer exists (deleted meanwhile): the lists load again (silently).
        onFilterNotFound={lists.refresh}
      />
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title="تقارير الأسطول" subtitle={SUBTITLE} />
        <ReportTabs tabs={TABS} activeId={tab.id} onChange={changeTab} />
      </div>
      {renderContent()}
    </div>
  );
}

export default FleetReports;
