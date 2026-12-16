// Purchase returns (مرتجعات الشراء) — the list. Same pattern as the invoices list: paginated on the server
// (usePaginatedData) with filters; the form and the details are their own pages. Newest returnDate first.
// Posting a return takes its goods out of the warehouse (details page).
//
// Filters (the API has ONLY these, no search): supplier, status, date range (returnDate is a DATE-ONLY column:
// plain "YYYY-MM-DD", see utils/dates.js), and the invoice: /purchase-returns?invoice=<id> (from the invoice's
// details) filters by purchaseInvoiceId and shows a removable chip "فاتورة PI-…". The first filter change clears the
// query string; "مسح الفلاتر" drops the invoice filter too.
import { useSearchParams } from "react-router-dom";
import { Plus, X } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import DateRangeInputs from "../../components/ui/DateRangeInputs";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Pagination from "../../components/ui/Pagination";
import SearchSelect from "../../components/ui/SearchSelect";
import Select from "../../components/ui/Select";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import { toPartyOptions } from "../../utils/documents";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES } from "../../utils/labels";
import { getPurchaseInvoice, getPurchaseReturns, getSuppliers } from "./purchaseReturnsApi";
import ReturnsTable from "./components/ReturnsTable";

const NO_FILTERS = { supplierId: "", purchaseInvoiceId: "", status: "", dateFrom: "", dateTo: "" };

// The invoice of the ?invoice= filter (for the chip), or null when it was deleted / not found.
async function loadFilterInvoice(invoiceId) {
  if (!invoiceId) return null;
  try {
    return await getPurchaseInvoice(invoiceId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

function PurchaseReturns() {
  const [successMessage, , hideSuccessMessage] = useRouteMessage();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: suppliersData, loading: listsLoading, error: listsError, reload: reloadLists } = useLoadData(getSuppliers);
  const suppliers = suppliersData ?? [];

  // Starting filters: the invoice from the link when there is one (used only on the first render).
  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getPurchaseReturns, { ...NO_FILTERS, purchaseInvoiceId: searchParams.get("invoice") || "" });

  // The chip's invoice code. A failed load just shows "فاتورة" (the filter itself still works).
  const { data: filterInvoice, loading: filterInvoiceLoading } = useLoadData(
    () => loadFilterInvoice(filters.purchaseInvoiceId),
    [filters.purchaseInvoiceId],
  );

  // Date range (like the invoices): sent only when both dates are valid and من ≤ إلى (hooks/useDateRangeFilter).
  const dateRange = useDateRangeFilter((dates) => changeFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || dateRange.touched;

  function changeFilters(changes) {
    setFilters(changes);
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }

  function clearFilters() {
    dateRange.clear();
    changeFilters(NO_FILTERS);
  }

  const supplierOptions = toPartyOptions(suppliers);

  function renderNewButton() {
    return (
      <Button to="/purchase-returns/new">
        <Plus size={18} />
        مرتجع شراء جديد
      </Button>
    );
  }

  // "فاتورة PI-2026-000032" + ✕ (removes only the invoice filter).
  function renderInvoiceChip() {
    if (!filters.purchaseInvoiceId) return null;
    let label = "فاتورة";
    if (!filterInvoiceLoading) label = filterInvoice ? `فاتورة ${filterInvoice.code}` : "فاتورة محذوفة";
    return (
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">مرتجعات الفاتورة:</span>
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-soft py-0.5 ps-3 pe-1 text-primary">
          <bdi>{label}</bdi>
          <button
            type="button"
            onClick={() => changeFilters({ purchaseInvoiceId: "" })}
            title="إزالة فلتر الفاتورة"
            aria-label="إزالة فلتر الفاتورة"
            className="rounded-full p-0.5 outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <X size={14} />
          </button>
        </span>
      </div>
    );
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        {renderInvoiceChip()}
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SearchSelect
            label="المورد"
            value={filters.supplierId}
            onChange={(supplierId) => changeFilters({ supplierId })}
            options={supplierOptions}
            emptyLabel="كل الموردين"
            placeholder="كل الموردين"
          />
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => changeFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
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

  function renderReturns() {
    if (loading) return <LoadingState message="جارٍ تحميل مرتجعات الشراء..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد مرتجعات شراء تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد مرتجعات شراء بعد" action={renderNewButton()} />
      );
    }
    return (
      <>
        <ReturnsTable rows={items} />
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
        {renderReturns()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="مرتجعات الشراء"
        subtitle="البضاعة المرتجعة للموردين — الترحيل يُخرج الكميات من المخزن"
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

export default PurchaseReturns;
