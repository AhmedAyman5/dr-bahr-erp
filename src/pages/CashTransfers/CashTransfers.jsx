// تحويل النقدية (cash transfers, CT) — the list. Money between OUR cash boxes and banks: a deposit (الخزنة → البنك),
// a withdrawal (البنك → الخزنة), bank → bank. Paginated on the server, newest first (cash-transfers.txt 1).
//
// Filters: search (code / reference / notes, 400 ms after typing), status, branch (hidden for a scoped user: the
// server gives him his branch only), «الحساب» (the transfers FROM or TO that account), date range (transferDate is a
// DATE-ONLY column: plain "YYYY-MM-DD"). «الحساب» needs GET /accounts/cash (accounts.view or receipt- /
// payment-vouchers.create): without it the filter is not shown.
// A DRAFT row can be deleted here (cash-transfers.create, with a confirm); the other actions are on the details page.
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
import SearchInput from "../../components/ui/SearchInput";
import Select from "../../components/ui/Select";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useDebouncedCallback from "../../hooks/useDebouncedCallback";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { accountLabel } from "../../utils/accounts";
import { DOCUMENT_STATUSES } from "../../utils/labels";
import { hasAnyPermission, isBranchScoped } from "../../utils/permissions";
import { CASH_LIST_KEYS, getTransferErrorMessage } from "./cashTransferHelpers";
import { deleteCashTransfer, getBranches, getCashAccounts, getCashTransfers } from "./cashTransfersApi";
import CashTransfersTable from "./components/CashTransfersTable";

const NO_FILTERS = { search: "", status: "", branchId: "", accountId: "", dateFrom: "", dateTo: "" };

// The filter lists: the branches (unscoped only) + the cash accounts (custodies included: an old transfer can't
// have one, but a filter on every cash account is harmless).
async function loadLists(scoped, canListCash) {
  const [branches, cashAccounts] = await Promise.all([
    scoped ? [] : getBranches(),
    canListCash ? getCashAccounts() : [],
  ]);
  return { branches, cashAccounts };
}

function CashTransfers() {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const canListCash = hasAnyPermission(user, CASH_LIST_KEYS);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [transferToDelete, setTransferToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const {
    data: lists,
    loading: listsLoading,
    error: listsError,
    reload: reloadLists,
  } = useLoadData(() => loadLists(scoped, canListCash), [scoped, canListCash]);

  const { items, meta, filters, loading, error, refreshError, reload, refresh, setPage, setPageSize, setFilters } =
    usePaginatedData(getCashTransfers, NO_FILTERS);

  // The search box shows what is typed at once; the filter follows 400 ms after the last key.
  const [searchText, setSearchText] = useState("");
  const applySearch = useDebouncedCallback((text) => setFilters({ search: text.trim() }), 400);

  // Date range: sent only when both dates are valid and من ≤ إلى (hooks/useDateRangeFilter).
  const dateRange = useDateRangeFilter((dates) => setFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || searchText.trim() !== "" || dateRange.touched;

  function changeSearch(text) {
    setSearchText(text);
    applySearch(text);
  }

  function clearFilters() {
    applySearch.cancel();
    setSearchText("");
    dateRange.clear();
    setFilters(NO_FILTERS);
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteCashTransfer(transferToDelete.id);
      setActionError("");
      showSuccessMessage(`تم حذف التحويل ${transferToDelete.code}`);
    } catch (err) {
      // e.g. posted / deleted meanwhile (INVALID_STATUS / 404): the refresh below shows the real state.
      hideSuccessMessage();
      setActionError(getTransferErrorMessage(err, { action: "delete" }));
    }
    setDeleting(false);
    setTransferToDelete(null);
    refresh();
  }

  function renderFilters() {
    const branchOptions = lists.branches.map((branch) => ({ value: branch.id, label: branch.name }));
    const accountOptions = lists.cashAccounts.map((account) => ({ value: account.id, label: accountLabel(account) }));
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
            <SearchInput value={searchText} onChange={changeSearch} placeholder="ابحث برقم التحويل أو رقم العملية أو الملاحظات" />
          </div>
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
            placeholder="كل الحالات"
          />
          {!scoped && (
            <Select
              label="الفرع"
              value={filters.branchId}
              onChange={(event) => setFilters({ branchId: event.target.value })}
              options={branchOptions}
              placeholder="كل الفروع"
            />
          )}
          {canListCash && (
            <Select
              label="الحساب"
              value={filters.accountId}
              onChange={(event) => setFilters({ accountId: event.target.value })}
              options={accountOptions}
              placeholder="كل الخزن والبنوك"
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

  function renderTransfers() {
    if (loading) return <LoadingState message="جارٍ تحميل التحويلات..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد تحويلات تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد تحويلات نقدية بعد" />
      );
    }
    return (
      <>
        <CashTransfersTable rows={items} onDelete={setTransferToDelete} />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  function renderContent() {
    if (listsLoading) return <LoadingState />;
    if (listsError) return <ErrorState message={listsError} onRetry={reloadLists} />;
    return (
      <>
        {renderFilters()}
        {renderTransfers()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="تحويل النقدية"
        subtitle="نقل فلوس بين الخزن والبنوك بتاعتنا: إيداع في البنك، سحب منه، أو من بنك لبنك"
        action={
          <Button to="/cash-transfers/new">
            <Plus size={18} />
            تحويل جديد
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
        open={Boolean(transferToDelete)}
        title="حذف التحويل"
        message={`هل أنت متأكد من حذف التحويل ${transferToDelete?.code ?? ""}؟ لن يُعاد استخدام رقمه.`}
        confirmLabel="حذف التحويل"
        onConfirm={handleDelete}
        onCancel={() => setTransferToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default CashTransfers;
