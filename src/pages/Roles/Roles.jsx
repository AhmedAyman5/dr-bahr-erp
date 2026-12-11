// Roles (الأدوار والصلاحيات) — a role = a name + a set of the permissions (92 in 11 groups since Week 8, always built
// from GET /permissions); every user has ONE role (Users page).
// Same structure as pages/Branches: the list (GET /roles + GET /permissions in one loader) + RoleFormModal (add + edit).
// The system administrator's role passes everything: "كل الصلاحيات", no edit / delete.
// A saved role applies to its users on their next request; when it is the logged-in user's own role, GET /auth/me
// is read again so the menu follows at once.
// Docs: ../backend/doc/week5/roles.txt, FRONTEND_WEEK5_READ_FIRST.txt PART 3.
import { useState } from "react";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { getMe } from "../../services/authApi";
import { replaceSessionUser } from "../../services/session";
import { ROLE_NOT_FOUND_TEXT, getRoleDeleteError } from "./roleForm";
import { deleteRole, getPermissions, getRoles } from "./rolesApi";
import useRoleEditor from "./useRoleEditor";
import RoleFormModal from "./components/RoleFormModal";
import RolesTable from "./components/RolesTable";

// The roles + the permission groups (the form's checkboxes), loaded together.
async function loadPageData() {
  const [roles, permissionGroups] = await Promise.all([getRoles(), getPermissions()]);
  return { roles, permissionGroups };
}

function Roles() {
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(loadPageData);
  const roles = data?.roles ?? [];
  const permissionGroups = data?.permissionGroups ?? [];
  const sessionUser = useSessionUser();

  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  const [roleToDelete, setRoleToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function showError(message) {
    hideSuccessMessage();
    setActionError(message);
  }

  // Edit: deleted meanwhile → the form closes, the message shows and the list follows.
  const editor = useRoleEditor({
    onNotFound: () => {
      showError(ROLE_NOT_FOUND_TEXT);
      refresh();
    },
  });

  async function handleSaved(savedRole) {
    editor.close();
    showSuccess("تم حفظ الدور");
    refresh();
    // The logged-in user's own role changed: read the session user again (menu + buttons follow).
    if (savedRole.id === sessionUser?.role?.id) {
      try {
        replaceSessionUser(await getMe());
      } catch {
        // The menu follows at the next full page load (GET /auth/me runs then anyway).
      }
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteRole(roleToDelete.id);
      showSuccess("تم حذف الدور");
    } catch (err) {
      showError(getRoleDeleteError(err));
    } finally {
      setDeleting(false);
      setRoleToDelete(null);
    }
    refresh();
  }

  function renderAddButton() {
    return (
      <Button onClick={editor.openAdd}>
        <Plus size={18} />
        إضافة دور
      </Button>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل الأدوار..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (roles.length === 0) return <EmptyState message="لا توجد أدوار بعد" action={renderAddButton()} />;
    return <RolesTable rows={roles} onEdit={editor.openEdit} onDelete={setRoleToDelete} />;
  }

  // Edit: GET /roles/:id first (LoadingState / ErrorState in the modal), then the form.
  function renderForm() {
    const { state } = editor;
    if (!state) return null;
    if (state.loading || state.error) {
      return (
        <Modal open size="xl" title="تعديل الدور" onClose={editor.close} cancelLabel="إلغاء">
          {state.error ? (
            <ErrorState message={state.error} onRetry={editor.retry} />
          ) : (
            <LoadingState message="جارٍ تحميل الدور..." />
          )}
        </Modal>
      );
    }
    return (
      <RoleFormModal role={state.role} groups={permissionGroups} onClose={editor.close} onSaved={handleSaved} />
    );
  }

  return (
    <div>
      <PageHeader
        title="الأدوار والصلاحيات"
        subtitle="كل دور مجموعة صلاحيات، وكل مستخدم له دور واحد"
        action={renderAddButton()}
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
      {renderForm()}

      <ConfirmDialog
        open={Boolean(roleToDelete)}
        title="حذف الدور"
        message={`هل تريد حذف الدور «${roleToDelete?.name}»؟`}
        confirmLabel="حذف الدور"
        onConfirm={handleDelete}
        onCancel={() => setRoleToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default Roles;
