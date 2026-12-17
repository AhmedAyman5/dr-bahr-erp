// Employees (الموظفين) — list page, same structure as pages/Inventories.
// Every employee belongs to a branch; the API returns only branchId, so the branch
// names come from the branches list (loaded together with the employees).
// Week 5: add / edit / delete need employees.manage (محاسب has employees.view only: the list + السجل).
// SMALL_EDITS_AFTER_WEEK7 edit 2: GET /employees has each one's "balance" (1107, the server's string): the last
// column «الرصيد» (BalanceCell: مدين «عليه» / دائن «له», 0.00 without a badge), like the customers / suppliers lists.
// Week 11: the row action «بيانات المرتب» (payroll.view) opens components/EmployeeSalaryModal: the salary has its own
// endpoint and permission (the محاسب role has the payroll keys, not employees.manage, so it is not a part of تعديل).
import { useState } from "react";
import { Banknote, Pencil, Plus, Trash2 } from "lucide-react";
import AuditLogButton from "../../components/documents/AuditLogButton";
import BalanceCell from "../../components/ui/BalanceCell";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageLink from "../../components/ui/PageLink";
import SearchInput from "../../components/ui/SearchInput";
import Select from "../../components/ui/Select";
import StackedCell from "../../components/ui/StackedCell";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { canOpenPage } from "../../routes/pagePermissions";
import { formatDay } from "../../utils/format";
import { hasPermission } from "../../utils/permissions";
import { deleteEmployee, getBranches, getEmployees } from "./employeesApi";
import { getDeleteErrorMessage, matchesSearch } from "./employeeRules";
import EmployeeFormModal from "./components/EmployeeFormModal";
import EmployeeSalaryModal from "./components/EmployeeSalaryModal";

// The employees and the branches (for their names, the filter and the form), loaded together.
async function loadPageData() {
  const [employees, branches] = await Promise.all([getEmployees(), getBranches()]);
  return { employees, branches };
}

function Employees() {
  // List (+ branches for names, filter and form): loaded on mount.
  // reload() = retry (shows LoadingState), refresh() = silent (after add / edit / delete).
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(loadPageData);
  const employees = data?.employees ?? [];
  const branches = data?.branches ?? [];
  const user = useSessionUser();
  const canManage = hasPermission(user, "employees.manage");
  const canSeeSalary = hasPermission(user, "payroll.view");
  const hasRowActions = canManage || canSeeSalary || canOpenPage(user, "/audit-logs");
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState(""); // "" = all branches

  // Messages after an action (the success message hides by itself)
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  // Add / edit form: employeeToEdit = null → add mode
  const [formOpen, setFormOpen] = useState(false);
  const [employeeToEdit, setEmployeeToEdit] = useState(null);

  // Week 11: «بيانات المرتب» (null = closed)
  const [salaryEmployee, setSalaryEmployee] = useState(null);

  // Delete
  const [employeeToDelete, setEmployeeToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function openAdd() {
    setEmployeeToEdit(null);
    setFormOpen(true);
  }

  function openEdit(employee) {
    setEmployeeToEdit(employee);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEmployeeToEdit(null);
  }

  function handleSaved(message) {
    closeForm();
    showSuccess(message);
    refresh();
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteEmployee(employeeToDelete.id);
      showSuccess("تم حذف الموظف بنجاح");
    } catch (err) {
      hideSuccessMessage();
      setActionError(getDeleteErrorMessage(err));
    } finally {
      setDeleting(false);
      setEmployeeToDelete(null);
    }
    refresh();
  }

  // Branch name by id; undefined when the branch is not in the list (deleted).
  function findBranchName(branchId) {
    return branches.find((branch) => branch.id === branchId)?.name;
  }

  const columns = [
    { key: "code", label: "الكود" },
    // The job title is stacked under the name (StackedCell) so the table fits without scrolling.
    { key: "fullName", label: "الاسم", render: (row) => <StackedCell main={row.fullName} sub={row.jobTitle} /> },
    {
      key: "branchId",
      label: "الفرع",
      render: (row) => findBranchName(row.branchId) ?? <span className="text-slate-400">فرع محذوف</span>,
    },
    {
      key: "nationalId",
      label: "الرقم القومي",
      render: (row) => (row.nationalId ? <span dir="ltr">{row.nationalId}</span> : "-"),
    },
    { key: "hireDate", label: "تاريخ التعيين", render: (row) => formatDay(row.hireDate) },
    // Keep it LAST (e2e uses column indexes).
    { key: "balance", label: "الرصيد", render: (row) => <BalanceCell value={row.balance} party="employee" /> },
  ];

  const noBranches = canManage && !loading && !error && branches.length === 0;
  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }));

  // Branch filter and search work together.
  const filteredEmployees = employees.filter(
    (employee) => (!branchFilter || employee.branchId === branchFilter) && matchesSearch(employee, search),
  );

  // The same add button in the header and in the empty state.
  function renderAddButton() {
    if (!canManage) return null;
    return (
      <Button onClick={openAdd} disabled={noBranches} title={noBranches ? "أضف فرعاً أولاً" : undefined}>
        <Plus size={18} />
        إضافة موظف
      </Button>
    );
  }

  // تعديل · بيانات المرتب · السجل · حذف
  function renderRowActions(employee) {
    return (
      <>
        {canManage && (
          <Button
            variant="ghost"
            size="icon"
            title="تعديل"
            aria-label={`تعديل ${employee.fullName}`}
            onClick={() => openEdit(employee)}
          >
            <Pencil size={16} />
          </Button>
        )}
        {canSeeSalary && (
          <Button
            variant="ghost"
            size="icon"
            title="بيانات المرتب"
            aria-label={`بيانات مرتب ${employee.fullName}`}
            onClick={() => setSalaryEmployee(employee)}
          >
            <Banknote size={16} />
          </Button>
        )}
        <AuditLogButton entityType="Employee" record={employee} icon label={`السجل — ${employee.fullName}`} />
        {canManage && (
          <Button
            variant="danger-ghost"
            size="icon"
            title="حذف"
            aria-label={`حذف ${employee.fullName}`}
            onClick={() => setEmployeeToDelete(employee)}
          >
            <Trash2 size={16} />
          </Button>
        )}
      </>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل الموظفين..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (employees.length === 0) {
      return <EmptyState message="لا يوجد موظفين بعد" action={renderAddButton()} />;
    }

    return (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <Select
            aria-label="تصفية حسب الفرع"
            value={branchFilter}
            onChange={(event) => setBranchFilter(event.target.value)}
            options={branchOptions}
            placeholder="كل الفروع"
            className="w-full max-w-56"
          />
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="ابحث بالاسم أو الكود أو الرقم القومي أو الوظيفة"
          />
          <span className="text-sm text-slate-500">عدد الموظفين: {filteredEmployees.length}</span>
        </div>

        {filteredEmployees.length === 0 ? (
          <EmptyState message="لا توجد نتائج مطابقة" />
        ) : (
          <DataTable
            columns={columns}
            rows={filteredEmployees}
            renderActions={hasRowActions ? renderRowActions : undefined}
          />
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader title="الموظفين" subtitle="بيانات الموظفين وتوزيعهم على الفروع" action={renderAddButton()} />

      {noBranches && (
        <Alert type="warning" className="mb-4">
          لإضافة موظف يجب إضافة فرع أولاً.{" "}
          <PageLink to="/branches" className="font-medium text-primary underline hover:text-primary-hover" fallback={null}>
            إضافة فرع
          </PageLink>
        </Alert>
      )}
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

      {formOpen && (
        <EmployeeFormModal
          employee={employeeToEdit}
          branches={branches}
          defaultBranchId={branchFilter}
          onClose={closeForm}
          onSaved={handleSaved}
        />
      )}

      {salaryEmployee && (
        <EmployeeSalaryModal
          employee={salaryEmployee}
          onClose={() => setSalaryEmployee(null)}
          onSaved={(message) => {
            setSalaryEmployee(null);
            showSuccess(message);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(employeeToDelete)}
        title="حذف الموظف"
        message={`هل أنت متأكد من حذف الموظف "${employeeToDelete?.fullName}"؟`}
        confirmLabel="حذف الموظف"
        onConfirm={handleDelete}
        onCancel={() => setEmployeeToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default Employees;
