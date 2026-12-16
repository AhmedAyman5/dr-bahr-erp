// مصروفات العربيات — the list (Week 7, week7flow §10 + §11.3): paginated on the server, newest expenseDate first.
// Filters = the list API: بحث (code / رقم الإيصال / notes, 400 ms after typing) · العربية · نوع المصروف · الحالة ·
// الفرع (hidden for a scoped user: the server already sends his branch's only) · من / إلى (expenseDate is a DATE-ONLY
// column: plain "YYYY-MM-DD"). ?vehicle=<id> (a vehicle's details → «كل مصروفات العربية») = the starting العربية
// filter; the first change clears the query string.
// A DRAFT row can be deleted here (with a confirm); the other actions are on the details page.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DateRangeInputs from "../../components/ui/DateRangeInputs";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Pagination from "../../components/ui/Pagination";
import SearchInput from "../../components/ui/SearchInput";
import SearchSelect from "../../components/ui/SearchSelect";
import Select from "../../components/ui/Select";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useDebouncedCallback from "../../hooks/useDebouncedCallback";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { DOCUMENT_STATUSES, VEHICLE_EXPENSE_TYPES } from "../../utils/labels";
import { hasPermission, isBranchScoped } from "../../utils/permissions";
import { getExpenseErrorMessage, vehicleOptions } from "./expenseForm";
import { deleteVehicleExpense, getBranches, getVehicleExpenses, getVehicles } from "./vehicleExpensesApi";
import VehicleExpensesTable from "./components/VehicleExpensesTable";

const NO_FILTERS = { search: "", vehicleId: "", type: "", status: "", branchId: "", dateFrom: "", dateTo: "" };

// The filter lists; the vehicles only with vehicles.view (a custom role without it: no العربية filter).
async function loadLists(canListVehicles) {
  const [vehicles, branches] = await Promise.all([canListVehicles ? getVehicles() : null, getBranches()]);
  return { vehicles, branches };
}

function VehicleExpenses() {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const canCreate = hasPermission(user, "vehicle-expenses.create");
  const [searchParams, setSearchParams] = useSearchParams();
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canListVehicles = hasPermission(user, "vehicles.view");
  const lists = useLoadData(() => loadLists(canListVehicles), [canListVehicles]);
  const vehicles = lists.data?.vehicles ?? null;
  const branches = lists.data?.branches ?? [];

  const { items, meta, filters, loading, error, refreshError, reload, refresh, setPage, setPageSize, setFilters } =
    usePaginatedData(getVehicleExpenses, { ...NO_FILTERS, vehicleId: searchParams.get("vehicle") || "" });

  const [searchText, setSearchText] = useState("");
  const applySearch = useDebouncedCallback((text) => changeFilters({ search: text.trim() }), 400);
  const dateRange = useDateRangeFilter((dates) => changeFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || searchText.trim() !== "" || dateRange.touched;

  function changeFilters(changes) {
    setFilters(changes);
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }

  function changeSearch(text) {
    setSearchText(text);
    applySearch(text);
  }

  function clearFilters() {
    applySearch.cancel();
    setSearchText("");
    dateRange.clear();
    changeFilters(NO_FILTERS);
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteVehicleExpense(toDelete.id);
      setActionError("");
      showSuccessMessage(`تم حذف المصروف ${toDelete.code}`);
    } catch (err) {
      hideSuccessMessage();
      setActionError(getExpenseErrorMessage(err));
    }
    setDeleting(false);
    setToDelete(null);
    refresh();
  }

  function renderNewButton() {
    return (
      <Button to="/vehicle-expenses/new">
        <Plus size={18} />
        مصروف جديد
      </Button>
    );
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
            <SearchInput value={searchText} onChange={changeSearch} placeholder="ابحث برقم المصروف أو رقم الإيصال أو الملاحظات" />
          </div>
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
            label="نوع المصروف"
            value={filters.type}
            onChange={(event) => changeFilters({ type: event.target.value })}
            options={VEHICLE_EXPENSE_TYPES}
            placeholder="كل الأنواع"
          />
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => changeFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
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

  function renderExpenses() {
    if (loading) return <LoadingState message="جارٍ تحميل المصروفات..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد مصروفات تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد مصروفات عربيات بعد" action={renderNewButton()} />
      );
    }
    return (
      <>
        <VehicleExpensesTable rows={items} onDelete={canCreate ? setToDelete : null} />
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
        {renderExpenses()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="مصروفات العربيات"
        subtitle="بنزين وصيانة ورخص وكارتة ومخالفات العربيات"
        action={renderNewButton()}
      />
      {successMessage && (
        <Alert type="success" className="mb-4" onClose={hideSuccessMessage}>
          {successMessage}
        </Alert>
      )}
      {actionError && (
        <Alert type="error" className="mb-4" onClose={() => setActionError("")}>
          {actionError}
        </Alert>
      )}
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}
      {renderContent()}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="حذف المصروف"
        message={`هل أنت متأكد من حذف المصروف ${toDelete?.code ?? ""}؟ لن يُعاد استخدام رقمه.`}
        confirmLabel="حذف المصروف"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default VehicleExpenses;
