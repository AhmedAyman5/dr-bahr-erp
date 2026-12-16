// Sales returns (مرتجعات البيع) — the list. A copy of the purchase returns list: paginated on the server
// (usePaginatedData) with filters; the form and the details are their own pages. Newest returnDate first.
// Posting a return puts its goods back into the warehouse (details page).
//
// Filters (the API has ONLY these, no search): customer, status, حالة البضاعة (Week 8: ?condition=), date range
// (returnDate is a DATE-ONLY column: plain "YYYY-MM-DD", see utils/dates.js), and the invoice: /sales-returns?invoice=<id> (from the invoice's
// details) filters by salesInvoiceId and shows a removable chip "فاتورة SI-…". The first filter change clears the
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
import { DOCUMENT_STATUSES, RETURN_CONDITIONS } from "../../utils/labels";
import { getCustomers, getSalesInvoice, getSalesReturns } from "./salesReturnsApi";
import ReturnsTable from "./components/ReturnsTable";

const NO_FILTERS = { customerId: "", salesInvoiceId: "", status: "", condition: "", dateFrom: "", dateTo: "" };

// The invoice of the ?invoice= filter (for the chip), or null when it was deleted / not found.
async function loadFilterInvoice(invoiceId) {
  if (!invoiceId) return null;
  try {
    return await getSalesInvoice(invoiceId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

function SalesReturns() {
  const [successMessage, , hideSuccessMessage] = useRouteMessage();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: customersData, loading: listsLoading, error: listsError, reload: reloadLists } = useLoadData(getCustomers);
  const customers = customersData ?? [];

  // Starting filters: the invoice from the link when there is one (used only on the first render).
  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getSalesReturns, { ...NO_FILTERS, salesInvoiceId: searchParams.get("invoice") || "" });

  // The chip's invoice code. A failed load just shows "فاتورة" (the filter itself still works).
  const { data: filterInvoice, loading: filterInvoiceLoading } = useLoadData(
    () => loadFilterInvoice(filters.salesInvoiceId),
    [filters.salesInvoiceId],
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

  const customerOptions = toPartyOptions(customers);

  function renderNewButton() {
    return (
      <Button to="/sales-returns/new">
        <Plus size={18} />
        مرتجع بيع جديد
      </Button>
    );
  }

  // "فاتورة SI-2026-000032" + ✕ (removes only the invoice filter).
  function renderInvoiceChip() {
    if (!filters.salesInvoiceId) return null;
    let label = "فاتورة";
    if (!filterInvoiceLoading) label = filterInvoice ? `فاتورة ${filterInvoice.code}` : "فاتورة محذوفة";
    return (
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">مرتجعات الفاتورة:</span>
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-soft py-0.5 ps-3 pe-1 text-primary">
          <bdi>{label}</bdi>
          <button
            type="button"
            onClick={() => changeFilters({ salesInvoiceId: "" })}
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
            label="العميل"
            value={filters.customerId}
            onChange={(customerId) => changeFilters({ customerId })}
            options={customerOptions}
            emptyLabel="كل العملاء"
            placeholder="كل العملاء"
          />
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => changeFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
            placeholder="كل الحالات"
          />
          {/* Week 8 (0.8): ?condition=SOUND | DAMAGED. */}
          <Select
            label="حالة البضاعة"
            value={filters.condition}
            onChange={(event) => changeFilters({ condition: event.target.value })}
            options={RETURN_CONDITIONS}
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

  function renderReturns() {
    if (loading) return <LoadingState message="جارٍ تحميل مرتجعات البيع..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد مرتجعات بيع تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد مرتجعات بيع بعد" action={renderNewButton()} />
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
        title="مرتجعات البيع"
        subtitle="البضاعة الراجعة من العملاء — الترحيل يُعيد الكميات إلى المخزن"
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

export default SalesReturns;
