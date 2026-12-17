// المكافآت والجزاءات (/employee-adjustments, attendance.view; Week 11, hr.txt C, FRONTEND_WEEK11_READ_FIRST PART 1 C):
// a paginated list (the newest month first) with filters الموظف · الفرع (unscoped) · الشهر · النوع, and ONE modal for
// add + edit (AdjustmentFormModal). Add / edit / delete = attendance.manage (+ the employees list to pick from).
// «بواسطة» shows the username only with users.manage (the list item has the createdBy id only: reported).
import { useState } from "react";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import MonthInput from "../../components/ui/MonthInput";
import PageLink from "../../components/ui/PageLink";
import Pagination from "../../components/ui/Pagination";
import SearchSelect from "../../components/ui/SearchSelect";
import Select from "../../components/ui/Select";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useSessionUser from "../../hooks/useSessionUser";
import { formatMonth } from "../../utils/format";
import { ADJUSTMENT_TYPES, getLabel } from "../../utils/labels";
import { hasPermission, isBranchScoped } from "../../utils/permissions";
import { deleteAdjustment, getAdjustments, getBranches, getEmployees, getUsers } from "./employeeAdjustmentsApi";
import { getSaveError, lockedPayrollPath } from "./adjustmentForm";
import AdjustmentFormModal from "./components/AdjustmentFormModal";
import AdjustmentsTable from "./components/AdjustmentsTable";

const NO_FILTERS = { employeeId: "", branchId: "", month: "", type: "" };

// branches + employees (null without employees.view / users.manage; a scoped user's branch only) + usernames by id
// (null without users.manage).
async function loadLists(canListEmployees, canListUsers, scopedBranchId) {
  const [branches, employees, users] = await Promise.all([
    getBranches(),
    canListEmployees ? getEmployees() : null,
    canListUsers ? getUsers() : null,
  ]);
  const inScope = employees && scopedBranchId !== null ? employees.filter((item) => item.branchId === scopedBranchId) : employees;
  return { branches, employees: inScope, usernames: users && new Map(users.map((item) => [item.id, item.username])) };
}

function EmployeeAdjustments() {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");
  const canListUsers = hasPermission(user, "users.manage");
  const canManage = hasPermission(user, "attendance.manage");
  const scopedBranchId = scoped ? (user.branchId ?? "") : null;

  const lists = useLoadData(
    () => loadLists(canListEmployees, canListUsers, scopedBranchId),
    [canListEmployees, canListUsers, scopedBranchId],
  );
  const { items, meta, filters, loading, error, refreshError, reload, refresh, setPage, setPageSize, setFilters } =
    usePaginatedData(getAdjustments, NO_FILTERS);

  const [formState, setFormState] = useState(null); // { adjustment: null | row }
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionLockPath, setActionLockPath] = useState(""); // a delete refused by the month lock: its payroll
  const [message, showMessage, hideMessage] = useAutoHideMessage();

  const filtersApplied = Object.values(filters).some(Boolean);
  const canAdd = canManage && canListEmployees;

  function handleSaved(text) {
    setFormState(null);
    setActionError("");
    setActionLockPath("");
    showMessage(text);
    refresh();
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteAdjustment(toDelete.id);
      setActionError("");
      setActionLockPath("");
      showMessage(`تم مسح ${getLabel(ADJUSTMENT_TYPES, toDelete.type)} ${toDelete.employee?.fullName ?? ""}`);
    } catch (err) {
      hideMessage();
      const { message: text, locked } = getSaveError(err);
      setActionError(text);
      setActionLockPath(locked ? lockedPayrollPath(toDelete.employee?.branchId, toDelete.month) : "");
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
          <MonthInput
            label="الشهر"
            value={filters.month}
            onChange={(month) => setFilters({ month })}
            placeholder="كل الشهور"
          />
          <Select
            label="النوع"
            value={filters.type}
            onChange={(event) => setFilters({ type: event.target.value })}
            options={ADJUSTMENT_TYPES}
            placeholder="الكل"
          />
        </div>
        {filtersApplied && (
          <div className="mt-4 flex justify-end">
            <ClearFiltersButton onClick={() => setFilters(NO_FILTERS)} />
          </div>
        )}
      </div>
    );
  }

  function renderList() {
    if (loading) return <LoadingState message="جارٍ تحميل المكافآت والجزاءات..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="مفيش مكافآت أو جزاءات تطابق الفلاتر" action={<ClearFiltersButton onClick={() => setFilters(NO_FILTERS)} />} />
      ) : (
        <EmptyState message="لسه مفيش مكافآت أو جزاءات" />
      );
    }
    return (
      <>
        <AdjustmentsTable
          rows={items}
          usernames={lists.data.usernames}
          canManage={canManage && canListEmployees}
          onEdit={(row) => setFormState({ adjustment: row })}
          onDelete={setToDelete}
        />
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
        {renderList()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="المكافآت والجزاءات"
        subtitle="مبلغ أو عدد أيام بيتضاف على مرتب الشهر أو بيتخصم منه"
        action={
          canAdd && (
            <Button onClick={() => setFormState({ adjustment: null })} disabled={!lists.data}>
              <Plus size={18} />
              إضافة مكافأة أو جزاء
            </Button>
          )
        }
      />
      {message && (
        <Alert type="success" className="mb-4" onClose={hideMessage}>
          {message}
        </Alert>
      )}
      {actionError && (
        <Alert type="error" className="mb-4" onClose={() => setActionError("")}>
          {actionError}
          {actionLockPath && (
            <PageLink to={actionLockPath} fallback={null} className="ms-2 font-semibold underline">
              افتح المسير
            </PageLink>
          )}
        </Alert>
      )}
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}
      {renderContent()}

      {formState && (
        <AdjustmentFormModal
          adjustment={formState.adjustment}
          employees={lists.data.employees ?? []}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
          onRefreshLists={lists.refresh}
        />
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        title={`مسح ${getLabel(ADJUSTMENT_TYPES, toDelete?.type)}`}
        message={`هتمسح ${getLabel(ADJUSTMENT_TYPES, toDelete?.type)} ${toDelete?.employee?.fullName ?? ""} عن ${formatMonth(toDelete?.month)}؟`}
        confirmLabel={`مسح ${getLabel(ADJUSTMENT_TYPES, toDelete?.type)}`}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default EmployeeAdjustments;
