// سلف الموظفين (employee advances, EA) — the list (/employee-advances, payroll.view). Money paid to an employee from a
// cash box / bank, taken back from his salary in monthly installments by the payroll. Paginated on the server, the
// newest first (hr.txt D2).
// Filters: الموظف (employees.view or users.manage) · الفرع (hidden for a scoped user) · الحالة · من / إلى (advanceDate
// is a DATE-ONLY column: plain "YYYY-MM-DD"). A DRAFT row can be deleted here (payroll.create, with a confirm).
import { useState } from "react";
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
import SearchSelect from "../../components/ui/SearchSelect";
import Select from "../../components/ui/Select";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { DOCUMENT_STATUSES } from "../../utils/labels";
import { hasPermission, isBranchScoped } from "../../utils/permissions";
import { getAdvanceErrorMessage } from "./advanceHelpers";
import { deleteAdvance, getAdvances, getBranches, getEmployees } from "./employeeAdvancesApi";
import AdvancesTable from "./components/AdvancesTable";

const NO_FILTERS = { employeeId: "", branchId: "", status: "", dateFrom: "", dateTo: "" };

// The filter lists: the branches (unscoped only) + the employees (null without the key; a scoped user's branch only).
async function loadLists(scopedBranchId, canListEmployees) {
  const [branches, employees] = await Promise.all([
    scopedBranchId !== null ? [] : getBranches(),
    canListEmployees ? getEmployees() : null,
  ]);
  const inScope = employees && scopedBranchId !== null ? employees.filter((item) => item.branchId === scopedBranchId) : employees;
  return { branches, employees: inScope };
}

function EmployeeAdvances() {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const scopedBranchId = scoped ? (user.branchId ?? "") : null;
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const lists = useLoadData(() => loadLists(scopedBranchId, canListEmployees), [scopedBranchId, canListEmployees]);
  const { items, meta, filters, loading, error, refreshError, reload, refresh, setPage, setPageSize, setFilters } =
    usePaginatedData(getAdvances, NO_FILTERS);
  const dateRange = useDateRangeFilter((dates) => setFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || dateRange.touched;

  function clearFilters() {
    dateRange.clear();
    setFilters(NO_FILTERS);
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteAdvance(toDelete.id);
      setActionError("");
      showSuccessMessage(`تم مسح السلفة ${toDelete.code}`);
    } catch (err) {
      hideSuccessMessage();
      setActionError(getAdvanceErrorMessage(err, "delete"));
    }
    setDeleting(false);
    setToDelete(null);
    refresh();
  }

  function renderFilters() {
    const { branches, employees } = lists.data;
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface p-4 shadow-card">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {employees && (
            <SearchSelect
              label="الموظف"
              value={filters.employeeId}
              onChange={(value) => setFilters({ employeeId: value })}
              options={employees.map((item) => ({ value: item.id, label: item.fullName, sub: item.code }))}
              emptyLabel="كل الموظفين"
              placeholder="ابحث بالاسم أو الكود"
            />
          )}
          {!scoped && (
            <Select
              label="الفرع"
              value={filters.branchId}
              onChange={(event) => setFilters({ branchId: event.target.value })}
              options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
              placeholder="كل الفروع"
            />
          )}
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
            placeholder="كل الحالات"
          />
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

  function renderAdvances() {
    if (loading) return <LoadingState message="جارٍ تحميل السلف..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="مفيش سلف تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لسه مفيش سلف للموظفين" />
      );
    }
    return (
      <>
        <AdvancesTable rows={items} onDelete={setToDelete} />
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
        {renderAdvances()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="سلف الموظفين"
        subtitle="فلوس بتتصرف للموظف من الخزنة أو البنك، وبتتخصم من مرتبه على أقساط كل شهر"
        action={
          <Button to="/employee-advances/new">
            <Plus size={18} />
            سلفة جديدة
          </Button>
        }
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
        title="مسح السلفة"
        message={`هتمسح السلفة ${toDelete?.code ?? ""} بتاعة ${toDelete?.employee?.fullName ?? ""}؟ رقمها مش هيتستخدم تاني.`}
        confirmLabel="مسح السلفة"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default EmployeeAdvances;
