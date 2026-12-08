// Branches (الفروع) — the reference CRUD list page.
// New list pages copy this structure: list + <page>Api.js + components/<Name>FormModal.jsx.
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import AuditLogButton from "../../components/documents/AuditLogButton";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import SearchInput from "../../components/ui/SearchInput";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import { getErrorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/format";
import { deleteBranch, getBranches, getCashAccounts } from "./branchesApi";
import { branchCashAccountText } from "./cashAccounts";
import BranchFormModal from "./components/BranchFormModal";

// The branches + the cash accounts (for "خزنة الفرع"), loaded together. The cash list failing never blocks
// the page: cashAccounts = null → the column shows "-" for a chosen account, the form shows the field read only.
async function loadPageData() {
  const [branches, cashAccounts] = await Promise.all([getBranches(), getCashAccounts().catch(() => null)]);
  return { branches, cashAccounts };
}

function getColumns(cashAccounts) {
  return [
    { key: "code", label: "الكود" },
    { key: "name", label: "الاسم" },
    { key: "address", label: "العنوان", render: (row) => row.address || "-" },
    { key: "cashAccount", label: "خزنة الفرع", render: (row) => branchCashAccountText(row, cashAccounts) },
    { key: "createdAt", label: "تاريخ الإضافة", render: (row) => formatDate(row.createdAt) },
  ];
}

// Week 5 (FRONTEND_WEEK5_READ_FIRST 0.17): DELETE refused while the branch still has active warehouses, employees or
// users (400 BAD_REQUEST field id: its only meaning on DELETE /branch/:id; the counts in the English message are not read).
const BRANCH_IN_USE = "الفرع ده لسه عليه مخازن أو موظفين أو مستخدمين: انقلهم أو امسحهم الأول";

function getDeleteErrorMessage(err) {
  const { code, field } = err?.response?.data || {};
  return code === "BAD_REQUEST" && field === "id" ? BRANCH_IN_USE : getErrorMessage(err);
}

// Case-insensitive search in name, code and address.
function matchesSearch(branch, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  return [branch.name, branch.code, branch.address].some((value) =>
    (value || "").toLowerCase().includes(text),
  );
}

function Branches() {
  // List: loaded on mount. reload() = retry (shows LoadingState), refresh() = silent (after add / edit / delete).
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(loadPageData);
  const branches = data?.branches ?? [];
  const cashAccounts = data?.cashAccounts ?? null;
  const [search, setSearch] = useState("");

  // Messages after an action (the success message hides by itself)
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  // Add / edit form: branchToEdit = null → add mode
  const [formOpen, setFormOpen] = useState(false);
  const [branchToEdit, setBranchToEdit] = useState(null);

  // Delete
  const [branchToDelete, setBranchToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function openAdd() {
    setBranchToEdit(null);
    setFormOpen(true);
  }

  function openEdit(branch) {
    setBranchToEdit(branch);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setBranchToEdit(null);
  }

  function handleSaved(message) {
    closeForm();
    showSuccess(message);
    refresh();
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteBranch(branchToDelete.id);
      showSuccess("تم حذف الفرع بنجاح");
    } catch (err) {
      hideSuccessMessage();
      setActionError(getDeleteErrorMessage(err));
    } finally {
      setDeleting(false);
      setBranchToDelete(null);
    }
    refresh();
  }

  const filteredBranches = branches.filter((branch) => matchesSearch(branch, search));

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل الفروع..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (branches.length === 0) {
      return (
        <EmptyState
          message="لا توجد فروع بعد"
          action={
            <Button onClick={openAdd}>
              <Plus size={18} />
              إضافة فرع
            </Button>
          }
        />
      );
    }

    return (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <SearchInput value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الكود أو العنوان" />
          <span className="text-sm text-slate-500">عدد الفروع: {filteredBranches.length}</span>
        </div>

        {filteredBranches.length === 0 ? (
          <EmptyState message="لا توجد نتائج مطابقة للبحث" />
        ) : (
          <DataTable
            columns={getColumns(cashAccounts)}
            rows={filteredBranches}
            renderActions={(branch) => (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  title="تعديل"
                  aria-label={`تعديل ${branch.name}`}
                  onClick={() => openEdit(branch)}
                >
                  <Pencil size={16} />
                </Button>
                <AuditLogButton entityType="Branch" record={branch} icon label={`السجل — ${branch.name}`} />
                <Button
                  variant="danger-ghost"
                  size="icon"
                  title="حذف"
                  aria-label={`حذف ${branch.name}`}
                  onClick={() => setBranchToDelete(branch)}
                >
                  <Trash2 size={16} />
                </Button>
              </>
            )}
          />
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="الفروع"
        subtitle="إدارة فروع الشركة"
        action={
          <Button onClick={openAdd}>
            <Plus size={18} />
            إضافة فرع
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

      {formOpen && (
        <BranchFormModal
          branch={branchToEdit}
          cashAccounts={cashAccounts}
          onClose={closeForm}
          onSaved={handleSaved}
          onRefreshLists={refresh}
        />
      )}

      <ConfirmDialog
        open={Boolean(branchToDelete)}
        title="حذف الفرع"
        message={`هل أنت متأكد من حذف الفرع "${branchToDelete?.name}"؟`}
        confirmLabel="حذف الفرع"
        onConfirm={handleDelete}
        onCancel={() => setBranchToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default Branches;
