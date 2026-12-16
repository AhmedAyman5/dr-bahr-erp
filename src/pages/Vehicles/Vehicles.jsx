// العربيات — the vehicles list (Week 7, week7flow §11.2). GET /vehicles is a plain array (no pages): the filters work
// on the client, like the Week 1 lists: الفرع (hidden for a scoped user: the server already sends his branch's only)
// · الحالة · السواق (the drivers of the listed vehicles) · بحث (plate / name / code).
// «عربية جديدة» (vehicles.manage) opens VehicleFormModal; a saved vehicle opens its details page (its documents next).
// Edit / delete / documents live on the details page.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import SearchInput from "../../components/ui/SearchInput";
import Select from "../../components/ui/Select";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { scopeFormLists } from "../../utils/branchScope";
import { VEHICLE_STATUSES } from "../../utils/labels";
import { hasPermission, isBranchScoped } from "../../utils/permissions";
import { matchesAllWords } from "../../utils/search";
import { getBranches, getVehicles } from "./vehiclesApi";
import VehicleFormModal from "./components/VehicleFormModal";
import VehiclesTable from "./components/VehiclesTable";

const NO_FILTERS = { branchId: "", status: "", driverId: "", search: "" };

async function loadPageData() {
  const [vehicles, branches] = await Promise.all([getVehicles(), getBranches()]);
  return { vehicles, branches };
}

// The drivers of the listed vehicles (each once, by name): the السواق filter.
function driverOptions(vehicles) {
  const drivers = new Map();
  for (const vehicle of vehicles) if (vehicle.driver) drivers.set(vehicle.driver.id, vehicle.driver.fullName);
  return [...drivers]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "ar"));
}

function matchesFilters(vehicle, filters) {
  if (filters.branchId && vehicle.branchId !== filters.branchId) return false;
  if (filters.status && vehicle.status !== filters.status) return false;
  if (filters.driverId && vehicle.driverId !== filters.driverId) return false;
  return matchesAllWords(`${vehicle.plateNumber} ${vehicle.name} ${vehicle.code}`, filters.search);
}

function Vehicles() {
  const navigate = useNavigate();
  const user = useSessionUser();
  const canManage = hasPermission(user, "vehicles.manage");
  const scoped = isBranchScoped(user);
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(loadPageData);
  const [successMessage, , hideSuccessMessage] = useRouteMessage();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [formOpen, setFormOpen] = useState(false);

  const vehicles = data?.vehicles ?? [];
  const branches = data?.branches ?? [];
  const formBranches = scopeFormLists(user, { branches }).branches;
  const rows = vehicles.filter((vehicle) => matchesFilters(vehicle, filters));
  const anyFilter = Object.values(filters).some(Boolean);

  function changeFilters(changes) {
    setFilters({ ...filters, ...changes });
  }

  function handleSaved(saved) {
    setFormOpen(false);
    navigate(`/vehicles/${saved.id}`, {
      state: { successMessage: `تمت إضافة العربية ${saved.plateNumber} — ضيف مستنداتها (الرخصة والتأمين)` },
    });
  }

  function renderNewButton() {
    if (!canManage) return null;
    return (
      <Button onClick={() => setFormOpen(true)}>
        <Plus size={18} />
        عربية جديدة
      </Button>
    );
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
            <SearchInput
              value={filters.search}
              onChange={(search) => changeFilters({ search })}
              placeholder="ابحث برقم اللوحة أو الاسم أو الكود"
            />
          </div>
          {!scoped && (
            <Select
              label="الفرع"
              value={filters.branchId}
              onChange={(event) => changeFilters({ branchId: event.target.value })}
              options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
              placeholder="كل الفروع"
            />
          )}
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => changeFilters({ status: event.target.value })}
            options={VEHICLE_STATUSES}
            placeholder="كل الحالات"
          />
          <Select
            label="السواق"
            value={filters.driverId}
            onChange={(event) => changeFilters({ driverId: event.target.value })}
            options={driverOptions(vehicles)}
            placeholder="كل السواقين"
          />
        </div>
        {anyFilter && (
          <div className="mt-4 flex justify-end">
            <ClearFiltersButton onClick={() => setFilters(NO_FILTERS)} />
          </div>
        )}
      </div>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل العربيات..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (vehicles.length === 0) return <EmptyState message="لا توجد عربيات بعد" action={renderNewButton()} />;
    return (
      <>
        {renderFilters()}
        {rows.length === 0 ? (
          <EmptyState
            message="لا توجد عربيات تطابق الفلاتر"
            action={<ClearFiltersButton onClick={() => setFilters(NO_FILTERS)} />}
          />
        ) : (
          <VehiclesTable rows={rows} />
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader title="العربيات" subtitle="عربيات التوزيع: لكل عربية مخزن وعهدة وسواق" action={renderNewButton()} />
      {successMessage && (
        <Alert type="success" className="mb-4" onClose={hideSuccessMessage}>
          {successMessage}
        </Alert>
      )}
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}
      {renderContent()}

      {formOpen && (
        <VehicleFormModal
          vehicle={null}
          branches={formBranches}
          allBranches={branches}
          onClose={() => setFormOpen(false)}
          onSaved={handleSaved}
          onRefreshLists={refresh}
        />
      )}
    </div>
  );
}

export default Vehicles;
