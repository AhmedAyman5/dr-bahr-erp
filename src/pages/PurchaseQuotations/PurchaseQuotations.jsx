// Purchase quotations (عروض أسعار الشراء) — the list. The reference DOCUMENT list page:
// paginated on the server (usePaginatedData) with filters; the form and the details are their own pages.
// A quotation never touches stock or money. Newest quotationDate first.
//
// Filters: search (code / supplier name / notes, waits 400 ms after typing), supplier, branch, status, date range
// (quotationDate is a DATE-ONLY column: plain "YYYY-MM-DD", see utils/dates.js). A success message from another
// view (e.g. after a delete) arrives through the router state (hooks/useRouteMessage).
import { useState } from "react";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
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
import { toPartyOptions } from "../../utils/documents";
import { QUOTATION_STATUSES } from "../../utils/labels";
import { isBranchScoped } from "../../utils/permissions";
import { getBranches, getPurchaseQuotations, getSuppliers } from "./purchaseQuotationsApi";
import QuotationsTable from "./components/QuotationsTable";

const NO_FILTERS = { search: "", supplierId: "", branchId: "", status: "", dateFrom: "", dateTo: "" };

// The lists of the supplier / branch filters, loaded together.
async function loadFilterLists() {
  const [suppliers, branches] = await Promise.all([getSuppliers(), getBranches()]);
  return { suppliers, branches };
}

function PurchaseQuotations() {
  // Branch scope (Week 5): a scoped user sees only his branch (the server filters): no branch filter, his warehouses.
  const user = useSessionUser();
  const branchScoped = isBranchScoped(user);
  const [successMessage, , hideSuccessMessage] = useRouteMessage();

  const { data: lists, loading: listsLoading, error: listsError, reload: reloadLists } = useLoadData(loadFilterLists);
  const suppliers = lists?.suppliers ?? [];
  const branches = lists?.branches ?? [];

  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getPurchaseQuotations, NO_FILTERS);

  // The search box shows what is typed at once; the filter follows 400 ms after the last key.
  const [searchText, setSearchText] = useState("");
  const applySearch = useDebouncedCallback((text) => setFilters({ search: text.trim() }), 400);

  // Date range (like حركات المخزون): sent only when both dates are valid and من ≤ إلى (hooks/useDateRangeFilter).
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

  const supplierOptions = toPartyOptions(suppliers);
  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }));

  function renderNewButton() {
    return (
      <Button to="/purchase-quotations/new">
        <Plus size={18} />
        عرض سعر شراء جديد
      </Button>
    );
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
            <SearchInput
              value={searchText}
              onChange={changeSearch}
              placeholder="بحث برقم العرض أو اسم المورد أو الملاحظات"
            />
          </div>
          <SearchSelect
            label="المورد"
            value={filters.supplierId}
            onChange={(supplierId) => setFilters({ supplierId })}
            options={supplierOptions}
            emptyLabel="كل الموردين"
            placeholder="كل الموردين"
          />
          {!branchScoped && (
            <Select
              label="الفرع"
              value={filters.branchId}
              onChange={(event) => setFilters({ branchId: event.target.value })}
              options={branchOptions}
              placeholder="كل الفروع"
            />
          )}
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
            options={QUOTATION_STATUSES}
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

  function renderQuotations() {
    if (loading) return <LoadingState message="جارٍ تحميل عروض الأسعار..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد عروض أسعار تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد عروض أسعار بعد" action={renderNewButton()} />
      );
    }
    return (
      <>
        <QuotationsTable rows={items} />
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
        {renderQuotations()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="عروض أسعار الشراء"
        subtitle="عروض الأسعار التي نرسلها للموردين ونسجل فيها أسعارهم — لا تؤثر على المخزون أو الحسابات"
        action={renderNewButton()}
      />
      {successMessage && (
        <Alert type="success" className="mb-4" onClose={hideSuccessMessage}>
          {successMessage}
        </Alert>
      )}
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}
      {renderContent()}
    </div>
  );
}

export default PurchaseQuotations;
