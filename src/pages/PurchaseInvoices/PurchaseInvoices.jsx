// Purchase invoices (فواتير الشراء) — the list. Same pattern as the quotations list (the reference document list):
// paginated on the server (usePaginatedData) with filters; the form and the details are their own pages.
// Newest invoiceDate first. Posting an invoice adds its goods to the warehouse (details page).
//
// Filters: search (code / supplier's invoice number / supplier name / notes, waits 400 ms after typing), supplier,
// branch, warehouse, status, payment type, date range (invoiceDate is a DATE-ONLY column: plain "YYYY-MM-DD", see
// utils/dates.js). A success message from another view (e.g. after a delete) arrives through the router state.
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
import { DOCUMENT_STATUSES, PAYMENT_TYPES } from "../../utils/labels";
import { scopedWarehouses } from "../../utils/branchScope";
import { isBranchScoped } from "../../utils/permissions";
import { getBranches, getInventories, getPurchaseInvoices, getSuppliers } from "./purchaseInvoicesApi";
import InvoicesTable from "./components/InvoicesTable";

const NO_FILTERS = {
  search: "",
  supplierId: "",
  branchId: "",
  warehouseId: "",
  status: "",
  paymentType: "",
  dateFrom: "",
  dateTo: "",
};

// The lists of the supplier / branch / warehouse filters, loaded together.
async function loadFilterLists() {
  const [suppliers, branches, inventories] = await Promise.all([getSuppliers(), getBranches(), getInventories()]);
  return { suppliers, branches, inventories };
}

function PurchaseInvoices() {
  // Branch scope (Week 5): a scoped user sees only his branch (the server filters): no branch filter, his warehouses.
  const user = useSessionUser();
  const branchScoped = isBranchScoped(user);
  const [successMessage, , hideSuccessMessage] = useRouteMessage();

  const { data: lists, loading: listsLoading, error: listsError, reload: reloadLists } = useLoadData(loadFilterLists);
  const suppliers = lists?.suppliers ?? [];
  const branches = lists?.branches ?? [];
  const inventories = lists?.inventories ?? [];

  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getPurchaseInvoices, NO_FILTERS);

  // The search box shows what is typed at once; the filter follows 400 ms after the last key.
  const [searchText, setSearchText] = useState("");
  const applySearch = useDebouncedCallback((text) => setFilters({ search: text.trim() }), 400);

  // Date range (like the quotations): sent only when both dates are valid and من ≤ إلى (hooks/useDateRangeFilter).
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
  // Every warehouse (a scoped user: his branch's), with its branch: "مخزن — فرع".
  const branchNames = new Map(branches.map((branch) => [branch.id, branch.name]));
  const warehouseOptions = scopedWarehouses(user, inventories).map((inventory) => ({
    value: inventory.id,
    label: branchNames.has(inventory.branchId)
      ? `${inventory.name} — ${branchNames.get(inventory.branchId)}`
      : inventory.name,
  }));

  function renderNewButton() {
    return (
      <Button to="/purchase-invoices/new">
        <Plus size={18} />
        فاتورة شراء جديدة
      </Button>
    );
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Two columns wide: the long placeholder stays readable. */}
          <div className="sm:col-span-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
            <SearchInput
              value={searchText}
              onChange={changeSearch}
              placeholder="بحث برقم الفاتورة أو رقم فاتورة المورد أو اسم المورد أو الملاحظات"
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
            label="المخزن"
            value={filters.warehouseId}
            onChange={(event) => setFilters({ warehouseId: event.target.value })}
            options={warehouseOptions}
            placeholder="كل المخازن"
          />
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => setFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
            placeholder="كل الحالات"
          />
          <Select
            label="طريقة الدفع"
            value={filters.paymentType}
            onChange={(event) => setFilters({ paymentType: event.target.value })}
            options={PAYMENT_TYPES}
            placeholder="الكل"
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

  function renderInvoices() {
    if (loading) return <LoadingState message="جارٍ تحميل فواتير الشراء..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد فواتير شراء تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد فواتير شراء بعد" action={renderNewButton()} />
      );
    }
    return (
      <>
        <InvoicesTable rows={items} />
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
        {renderInvoices()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="فواتير الشراء"
        subtitle="البضاعة الواردة من الموردين — الترحيل يضيف الكميات إلى المخزن"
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

export default PurchaseInvoices;
