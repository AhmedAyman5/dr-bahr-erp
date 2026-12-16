// Stock counts (الجرد) — the list. Paginated on the server (usePaginatedData), newest countDate first. "فتح جرد جديد"
// opens a modal (the server makes the sheet); the sheet itself is /stock-counts/:id (counting while DRAFT, the result
// once POSTED). There is no form page and no cancel.
//
// Filters: المخزن, الحالة (DRAFT / POSTED only: a count is never cancelled), date range (countDate is a DATE-ONLY
// column: plain "YYYY-MM-DD", see utils/dates.js). The API has no search. A success message from the sheet (e.g.
// after a delete) arrives through the router state. Week 5: "فتح جرد جديد" needs stock-counts.create.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import Select from "../../components/ui/Select";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { scopedWarehouses } from "../../utils/branchScope";
import { DOCUMENT_STATUSES } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { toWarehouseOptions } from "./countForm";
import { getBranches, getInventories, getStockCounts } from "./stockCountsApi";
import CountsTable from "./components/CountsTable";
import OpenCountModal from "./components/OpenCountModal";

const NO_FILTERS = { warehouseId: "", status: "", dateFrom: "", dateTo: "" };
// A count is DRAFT or POSTED only.
const COUNT_STATUSES = DOCUMENT_STATUSES.filter((status) => status.value !== "CANCELLED");

// Every warehouse "مخزن — فرع" (the filter and the open modal). Branch scope (Week 5): a scoped user's warehouses only
// (the server lists only his counts and refuses another branch's warehouse).
async function loadWarehouseOptions(user) {
  const [inventories, branches] = await Promise.all([getInventories(), getBranches()]);
  return toWarehouseOptions(scopedWarehouses(user, inventories), branches);
}

function StockCounts() {
  const navigate = useNavigate();
  const [successMessage, , hideSuccessMessage] = useRouteMessage();
  const [openModal, setOpenModal] = useState(false);
  const user = useSessionUser();
  const canCount = hasPermission(user, "stock-counts.create");

  const {
    data: warehouseOptions,
    loading: listsLoading,
    error: listsError,
    reload: reloadLists,
    refresh: refreshLists,
  } = useLoadData(() => loadWarehouseOptions(user));

  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getStockCounts, NO_FILTERS);

  // Date range: sent only when both dates are valid and من ≤ إلى (hooks/useDateRangeFilter).
  const dateRange = useDateRangeFilter((dates) => setFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || dateRange.touched;

  function clearFilters() {
    dateRange.clear();
    setFilters(NO_FILTERS);
  }

  function handleOpened(count) {
    navigate(`/stock-counts/${count.id}`, {
      state: { successMessage: `تم فتح الجرد ${count.code} — أدخل الكميات الفعلية ثم احفظ` },
    });
  }

  function renderNewButton() {
    if (!canCount) return null;
    return (
      <Button onClick={() => setOpenModal(true)} disabled={!warehouseOptions}>
        <Plus size={18} />
        فتح جرد جديد
      </Button>
    );
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
            options={COUNT_STATUSES}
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

  function renderCounts() {
    if (loading) return <LoadingState message="جارٍ تحميل الجرد..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا يوجد جرد يطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا يوجد جرد بعد" action={renderNewButton()} />
      );
    }
    return (
      <>
        <CountsTable rows={items} canCount={canCount} />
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
        {renderCounts()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="الجرد"
        subtitle="عدّ البضاعة الفعلية في المخزن وضبط الرصيد عليها — الترحيل نهائي"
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
      {openModal && warehouseOptions && (
        <OpenCountModal
          warehouseOptions={warehouseOptions}
          onClose={() => setOpenModal(false)}
          onOpened={handleOpened}
          onRefreshLists={refreshLists}
        />
      )}
    </div>
  );
}

export default StockCounts;
