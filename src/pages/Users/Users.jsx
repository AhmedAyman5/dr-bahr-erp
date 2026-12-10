// Users (المستخدمين) — the accounts that can log in. Same structure as pages/Branches.
// The API returns only employeeId / branchId, so names come from the employees and branches
// lists (loaded together with the users).
// The logged-in user is marked "(أنت)" and cannot delete their own account. The table: components/UsersTable.
// Week 5: الدور comes from GET /roles (loaded with the lists); the role rules + error texts: userRules.js.
import { useState } from "react";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import SearchInput from "../../components/ui/SearchInput";
import Select from "../../components/ui/Select";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { updateSessionUser } from "../../services/session";
import { deleteUser, getBranches, getEmployees, getRoles, getUsers } from "./usersApi";
import { getUserDeleteError } from "./userRules";
import UserFormModal from "./components/UserFormModal";
import UsersTable from "./components/UsersTable";

// The users, roles, employees and branches (for names, filters and the form), loaded together.
async function loadPageData() {
  const [users, roles, employees, branches] = await Promise.all([
    getUsers(),
    getRoles(),
    getEmployees(),
    getBranches(),
  ]);
  return { users, roles, employees, branches };
}

function Users() {
  // List (+ employees and branches for names, filters and the form): loaded on mount.
  // reload() = retry (shows LoadingState), refresh() = silent (after add / edit / delete).
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(loadPageData);
  const users = data?.users ?? [];
  const roles = data?.roles ?? [];
  const employees = data?.employees ?? [];
  const branches = data?.branches ?? [];
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState(""); // "" = all roles
  const [branchFilter, setBranchFilter] = useState(""); // "" = all branches

  // Messages after an action (the success message hides by itself)
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  // Add / edit form: userToEdit = null → add mode
  const [formOpen, setFormOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState(null);

  // Delete
  const [userToDelete, setUserToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // The logged-in user: their own row, and whether they may manage system administrators.
  const sessionUser = useSessionUser();
  const currentUserId = sessionUser?.id;
  const isSuperAdmin = sessionUser?.role?.isSuperAdmin === true;

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function openAdd() {
    setUserToEdit(null);
    setFormOpen(true);
  }

  function openEdit(user) {
    setUserToEdit(user);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setUserToEdit(null);
  }

  function handleSaved(message, savedUser) {
    // Own account changed → update the stored user, so the Header shows the new username (role = the object).
    if (savedUser?.id === currentUserId) {
      updateSessionUser({ username: savedUser.username, role: savedUser.role });
    }
    closeForm();
    showSuccess(message);
    refresh();
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteUser(userToDelete.id);
      showSuccess("تم حذف المستخدم بنجاح");
    } catch (err) {
      hideSuccessMessage();
      setActionError(getUserDeleteError(err));
    } finally {
      setDeleting(false);
      setUserToDelete(null);
    }
    refresh();
  }

  // Name by id; undefined when the record is not in the list (deleted).
  function findEmployeeName(employeeId) {
    return employees.find((employee) => employee.id === employeeId)?.fullName;
  }
  function findBranchName(branchId) {
    return branches.find((branch) => branch.id === branchId)?.name;
  }

  // Case-insensitive search in username, email and employee name.
  function matchesSearch(user) {
    const text = search.trim().toLowerCase();
    if (!text) return true;
    return [user.username, user.email, findEmployeeName(user.employeeId)].some((value) =>
      (value || "").toLowerCase().includes(text),
    );
  }

  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }));
  const roleOptions = roles.map((role) => ({ value: role.id, label: role.name }));

  // Role filter, branch filter and search work together.
  const filteredUsers = users.filter(
    (user) =>
      (!roleFilter || user.roleId === roleFilter) &&
      (!branchFilter || user.branchId === branchFilter) &&
      matchesSearch(user),
  );

  // The same add button in the header and in the empty state.
  function renderAddButton() {
    return (
      <Button onClick={openAdd}>
        <Plus size={18} />
        إضافة مستخدم
      </Button>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل المستخدمين..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (users.length === 0) {
      return <EmptyState message="لا يوجد مستخدمين بعد" action={renderAddButton()} />;
    }

    return (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <Select
            aria-label="تصفية حسب الدور"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            options={roleOptions}
            placeholder="كل الأدوار"
            className="w-full max-w-48"
          />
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
            placeholder="ابحث باسم المستخدم أو البريد أو اسم الموظف"
          />
          <span className="text-sm text-slate-500">عدد المستخدمين: {filteredUsers.length}</span>
        </div>

        {filteredUsers.length === 0 ? (
          <EmptyState message="لا توجد نتائج مطابقة" />
        ) : (
          <UsersTable
            rows={filteredUsers}
            currentUserId={currentUserId}
            canManageSuperAdmins={isSuperAdmin}
            findEmployeeName={findEmployeeName}
            findBranchName={findBranchName}
            onEdit={openEdit}
            onDelete={setUserToDelete}
          />
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader title="المستخدمين" subtitle="حسابات الدخول على البرنامج وأدوارها" action={renderAddButton()} />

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
        <UserFormModal
          user={userToEdit}
          users={users}
          roles={roles}
          employees={employees}
          branches={branches}
          currentUserId={currentUserId}
          canGiveSuperAdmin={isSuperAdmin}
          onClose={closeForm}
          onSaved={handleSaved}
          onRefreshLists={refresh}
        />
      )}

      <ConfirmDialog
        open={Boolean(userToDelete)}
        title="حذف المستخدم"
        message={`هل أنت متأكد من حذف المستخدم "${userToDelete?.username}"؟ لن يتمكن من الدخول على البرنامج بعد الحذف.`}
        confirmLabel="حذف المستخدم"
        onConfirm={handleDelete}
        onCancel={() => setUserToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default Users;
