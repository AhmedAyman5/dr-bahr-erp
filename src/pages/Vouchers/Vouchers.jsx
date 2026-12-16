// Receipt / payment vouchers (سندات القبض / سندات الصرف) — the list. ONE component for both screens: the route
// passes type="RECEIPT" | "PAYMENT" (voucherTypes.js: API path, texts). Paginated on the server, newest first.
//
// Filters: search (code / reference / notes, waits 400 ms after typing), status, party type, cash box, date range
// (voucherDate is a DATE-ONLY column: plain "YYYY-MM-DD", see utils/dates.js).
// A DRAFT row can be deleted here (with a confirm); the other actions are on the details page.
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
import { accountLabel } from "../../utils/accounts";
import { getErrorMessage } from "../../utils/errors";
import { DOCUMENT_STATUSES, VOUCHER_PARTY_TYPES } from "../../utils/labels";
import { getVoucherType } from "./voucherTypes";
import { deleteVoucher, getCashAccounts, getVouchers } from "./vouchersApi";
import VouchersTable from "./components/VouchersTable";

const NO_FILTERS = { search: "", status: "", partyType: "", cashAccountId: "", dateFrom: "", dateTo: "" };

function Vouchers({ type }) {
  const config = getVoucherType(type);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [voucherToDelete, setVoucherToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { data: cashData, loading: listsLoading, error: listsError, reload: reloadLists } = useLoadData(getCashAccounts);
  const cashAccounts = cashData ?? [];

  const { items, meta, filters, loading, error, refreshError, reload, refresh, setPage, setPageSize, setFilters } =
    usePaginatedData((params) => getVouchers(config, params), NO_FILTERS);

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
      await deleteVoucher(config, voucherToDelete.id);
      setActionError("");
      showSuccessMessage(`تم حذف ${config.singular} ${voucherToDelete.code}`);
    } catch (err) {
      // e.g. posted / deleted meanwhile (INVALID_STATUS / 404): the refresh below shows the real state.
      hideSuccessMessage();
      setActionError(getErrorMessage(err));
    }
    setDeleting(false);
    setVoucherToDelete(null);
    refresh();
  }

  const cashOptions = cashAccounts.map((account) => ({ value: account.id, label: accountLabel(account) }));

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
            <SearchInput value={searchText} onChange={changeSearch} placeholder="ابحث برقم السند أو رقم الإيصال أو البيان" />
          </div>
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
            placeholder="كل الحالات"
          />
          <Select
            label="نوع الطرف"
            value={filters.partyType}
            onChange={(event) => setFilters({ partyType: event.target.value })}
            options={VOUCHER_PARTY_TYPES}
            placeholder="كل الأطراف"
          />
          <Select
            label="الخزنة / البنك"
            value={filters.cashAccountId}
            onChange={(event) => setFilters({ cashAccountId: event.target.value })}
            options={cashOptions}
            placeholder="كل الخزن والبنوك"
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

  function renderVouchers() {
    if (loading) return <LoadingState message="جارٍ تحميل السندات..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد سندات تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message={`لا توجد ${config.title} بعد`} />
      );
    }
    return (
      <>
        <VouchersTable config={config} rows={items} onDelete={setVoucherToDelete} />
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
        {renderVouchers()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title={config.title}
        subtitle={config.subtitle}
        action={
          <Button to={`${config.basePath}/new`}>
            <Plus size={18} />
            {config.newLabel}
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
        open={Boolean(voucherToDelete)}
        title={`حذف ${config.singular}`}
        message={`هل أنت متأكد من حذف ${config.singular} ${voucherToDelete?.code ?? ""}؟ لن يُعاد استخدام رقمه.`}
        confirmLabel={`حذف ${config.singular}`}
        onConfirm={handleDelete}
        onCancel={() => setVoucherToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default Vouchers;
