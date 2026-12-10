// Chart of accounts (دليل الحسابات): the tree of accounts with balances; add / rename / mark as cash / delete.
// Docs: ../backend/doc/week4/accounts.txt + week4flow.txt §11.1. The tree helpers: accountTree.js.
// Expand / collapse: a Set of COLLAPSED group ids (empty = everything open, also for groups added later).
// Week 5: add / edit / delete need accounts.manage (without it: the tree, كشف حساب and السجل only).
import { useState } from "react";
import { ChevronsDownUp, ChevronsUpDown, Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import SearchInput from "../../components/ui/SearchInput";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { VEHICLE_CUSTODY_LOCKED, accountLabel, isVehicleCustody } from "../../utils/accounts";
import { getErrorMessage } from "../../utils/errors";
import { hasPermission } from "../../utils/permissions";
import {
  ACCOUNT_NOT_FOUND,
  getBranchCashNames,
  getGroupIds,
  getPathIds,
  getSearchOpenIds,
  getVisibleRows,
} from "./accountTree";
import { deleteAccount, getAccountsTree, getBranches } from "./accountsApi";
import AccountFormModal from "./components/AccountFormModal";
import AccountsTreeTable from "./components/AccountsTreeTable";

// DELETE 400 BAD_REQUEST field "id": every case the server refuses (the tree can't show "has entries").
const DELETE_BLOCKED =
  "لا يمكن حذف هذا الحساب: حساب نظام، أو تحته حسابات فرعية، أو عليه قيود، أو مستخدم كخزنة فرع، أو عهدة عربية";

async function loadPageData() {
  const [tree, branches] = await Promise.all([getAccountsTree(), getBranches()]);
  return { tree, branches };
}

// A vehicle's custody (Week 7) is told apart by the account itself (never by the message).
function getDeleteErrorMessage(err, account) {
  const { code, field } = err?.response?.data ?? {};
  if (err?.response?.status === 404) return ACCOUNT_NOT_FOUND;
  if (code === "BAD_REQUEST" && field === "id") return isVehicleCustody(account) ? VEHICLE_CUSTODY_LOCKED : DELETE_BLOCKED;
  return getErrorMessage(err);
}

function ChartOfAccounts() {
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(loadPageData);
  const canManage = hasPermission(useSessionUser(), "accounts.manage");
  const tree = data?.tree ?? [];
  const branchCashNames = getBranchCashNames(data?.branches ?? []);

  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState(() => new Set());

  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  // The modal: null = closed, else { account (edit) | null, parent (add from a row) | null }.
  const [form, setForm] = useState(null);

  const [accountToDelete, setAccountToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Typing opens the ancestors of every match and the branch of a matched group (the toggles still work afterwards).
  function handleSearch(text) {
    setSearch(text);
    const openIds = getSearchOpenIds(tree, text);
    if (openIds.size > 0) setCollapsed((old) => new Set([...old].filter((id) => !openIds.has(id))));
  }

  function toggle(id) {
    setCollapsed((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function showActionError(message) {
    hideSuccessMessage();
    setActionError(message);
  }

  function handleSaved(message, parentId) {
    setForm(null);
    showSuccess(message);
    // After an add: the parent (and its ancestors) open, so the new account shows.
    if (parentId) {
      const pathIds = getPathIds(tree, parentId);
      setCollapsed((old) => new Set([...old].filter((id) => !pathIds.includes(id))));
    }
    refresh();
  }

  function handleNotFound(message) {
    setForm(null);
    showActionError(message);
    refresh();
  }

  async function handleDelete() {
    const account = accountToDelete;
    setDeleting(true);
    try {
      await deleteAccount(account.id);
      showSuccess(`تم حذف الحساب ${accountLabel(account)}`);
    } catch (err) {
      showActionError(getDeleteErrorMessage(err, account));
    } finally {
      setDeleting(false);
      setAccountToDelete(null);
    }
    refresh();
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل دليل الحسابات..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;

    const rows = getVisibleRows(tree, collapsed, search);
    return (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={handleSearch} placeholder="ابحث بالكود أو الاسم" className="me-2" />
          <Button variant="ghost" onClick={() => setCollapsed(new Set())}>
            <ChevronsUpDown size={16} />
            توسيع الكل
          </Button>
          <Button variant="ghost" onClick={() => setCollapsed(new Set(getGroupIds(tree)))}>
            <ChevronsDownUp size={16} />
            طي الكل
          </Button>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            message="لا توجد حسابات مطابقة للبحث"
            action={<ClearFiltersButton onClick={() => setSearch("")} />}
          />
        ) : (
          <AccountsTreeTable
            rows={rows}
            branchCashNames={branchCashNames}
            onToggle={toggle}
            canManage={canManage}
            onAddChild={(parent) => setForm({ account: null, parent })}
            onEdit={(account) => setForm({ account, parent: null })}
            onDelete={setAccountToDelete}
          />
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="دليل الحسابات"
        subtitle="شجرة الحسابات: الحسابات الرئيسية تجمع ما تحتها، والقيود تُسجَّل على الحسابات الفرعية فقط"
        action={
          canManage && (
            <Button onClick={() => setForm({ account: null, parent: null })}>
              <Plus size={18} />
              إضافة حساب
            </Button>
          )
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

      {form && (
        <AccountFormModal
          account={form.account}
          parent={form.parent}
          branchCashNames={branchCashNames}
          onClose={() => setForm(null)}
          onSaved={handleSaved}
          onNotFound={handleNotFound}
          onRefreshLists={refresh}
        />
      )}

      <ConfirmDialog
        open={Boolean(accountToDelete)}
        title="حذف الحساب"
        message={`هل أنت متأكد من حذف الحساب ${accountToDelete ? accountLabel(accountToDelete) : ""}؟ لن يُعاد استخدام كوده.`}
        confirmLabel="حذف الحساب"
        onConfirm={handleDelete}
        onCancel={() => setAccountToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default ChartOfAccounts;
