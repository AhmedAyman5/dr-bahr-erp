// يوميات العربيات — the list (Week 7, week7flow §10 + §11.4): paginated on the server, newest dayDate first.
// Filters = the list API: العربية (vehicles.view) · الحالة (مفتوحة / مقفولة / ملغية) · الفرع (hidden for a scoped user:
// the server already sends his branch's only) · من / إلى (dayDate is a DATE-ONLY column: plain "YYYY-MM-DD").
// ?vehicle=<id> (a vehicle's page → «كل يوميات العربية») = the starting العربية filter; the first change clears it.
// «فتح يومية» (vehicle-days.create + vehicles.view: the ACTIVE vans list) = DayFormModal → the new day's page.
// Everything else (deliveries, close, cancel, delete) is on the day's page.
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import DateRangeInputs from "../../components/ui/DateRangeInputs";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Pagination from "../../components/ui/Pagination";
import SearchSelect from "../../components/ui/SearchSelect";
import Select from "../../components/ui/Select";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { VEHICLE_DAY_STATUSES } from "../../utils/labels";
import { hasPermission, isBranchScoped } from "../../utils/permissions";
import { vehicleOptions } from "./dayForm";
import { getBranches, getVehicleDays, getVehicles } from "./vehicleDaysApi";
import DayFormModal from "./components/DayFormModal";
import VehicleDaysTable from "./components/VehicleDaysTable";

const NO_FILTERS = { vehicleId: "", status: "", branchId: "", dateFrom: "", dateTo: "" };

// The filter lists; the vehicles only with vehicles.view (a custom role without it: no العربية filter).
async function loadLists(canListVehicles) {
  const [vehicles, branches] = await Promise.all([canListVehicles ? getVehicles() : null, getBranches()]);
  return { vehicles, branches };
}

function VehicleDays() {
  const user = useSessionUser();
  const navigate = useNavigate();
  const scoped = isBranchScoped(user);
  const canListVehicles = hasPermission(user, "vehicles.view");
  const canOpen = hasPermission(user, "vehicle-days.create") && canListVehicles;
  const [successMessage, , hideSuccessMessage] = useRouteMessage();
  const [openModal, setOpenModal] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const lists = useLoadData(() => loadLists(canListVehicles), [canListVehicles]);
  const vehicles = lists.data?.vehicles ?? null;
  const branches = lists.data?.branches ?? [];

  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getVehicleDays, { ...NO_FILTERS, vehicleId: searchParams.get("vehicle") || "" });
  const dateRange = useDateRangeFilter((dates) => changeFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || dateRange.touched;

  function changeFilters(changes) {
    setFilters(changes);
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }

  function clearFilters() {
    dateRange.clear();
    changeFilters(NO_FILTERS);
  }

  function handleOpened(day) {
    navigate(`/vehicle-days/${day.id}`, {
      state: { successMessage: `تم فتح اليومية ${day.code} للعربية ${day.vehicle?.plateNumber ?? ""}` },
    });
  }

  function renderOpenButton() {
    if (!canOpen) return null;
    return (
      <Button onClick={() => setOpenModal(true)}>
        <Plus size={18} />
        فتح يومية
      </Button>
    );
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {vehicles && (
            <SearchSelect
              label="العربية"
              value={filters.vehicleId}
              onChange={(vehicleId) => changeFilters({ vehicleId })}
              options={vehicleOptions(vehicles)}
              emptyLabel="كل العربيات"
              placeholder="كل العربيات"
              missingLabel="عربية محذوفة"
            />
          )}
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => changeFilters({ status: event.target.value })}
            options={VEHICLE_DAY_STATUSES}
            placeholder="كل الحالات"
          />
          {!scoped && (
            <Select
              label="الفرع"
              value={filters.branchId}
              onChange={(event) => changeFilters({ branchId: event.target.value })}
              options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
              placeholder="كل الفروع"
            />
          )}
          <DateRangeInputs range={dateRange} />
        </div>
        {anyFilter && (
          <div className="mt-4 flex justify-end">
            <ClearFiltersButton onClick={clearFilters} />
          </div>
        )}
      </div>
    );
  }

  function renderDays() {
    if (loading) return <LoadingState message="جارٍ تحميل اليوميات..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد يوميات تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد يوميات عربيات بعد" action={renderOpenButton()} />
      );
    }
    return (
      <>
        <VehicleDaysTable rows={items} />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    return (
      <>
        {renderFilters()}
        {renderDays()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="يوميات العربيات"
        subtitle="يومية لكل عربية في اليوم: العهدة والبيع والبضاعة، وتتقفل آخر اليوم بالتسوية مع السواق"
        action={renderOpenButton()}
      />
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
      {openModal && <DayFormModal day={null} onClose={() => setOpenModal(false)} onSaved={handleOpened} />}
    </div>
  );
}

export default VehicleDays;
