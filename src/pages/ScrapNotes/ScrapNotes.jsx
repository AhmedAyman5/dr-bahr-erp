// أذون الهالك (scrap notes, SW) — the list. Goods that leave a warehouse for good: broken, expired, a factory
// defect, lost… (often from «تالف - <الفرع>», where a damaged sales return lands). Paginated on the server, newest
// first (scrap-notes.txt 2). Filters: components/ScrapNotesFilters (no search: the API has none).
// Lists (week8flow §8): branches + warehouses for everyone (a scoped user: his warehouses, no branch filter); the
// products only with products.view, the suppliers only with suppliers.view (else their filter is not shown).
// A DRAFT row can be deleted here (scrap-notes.create, with a confirm); the other actions are on the details page.
import { useState } from "react";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Pagination from "../../components/ui/Pagination";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { scopedWarehouses } from "../../utils/branchScope";
import { hasPermission, isBranchScoped } from "../../utils/permissions";
import { getScrapErrorMessage } from "./scrapNoteHelpers";
import { deleteScrapNote, getBranches, getInventories, getProducts, getScrapNotes, getSuppliers } from "./scrapNotesApi";
import ScrapNotesFilters from "./components/ScrapNotesFilters";
import ScrapNotesTable from "./components/ScrapNotesTable";

const NO_FILTERS = {
  status: "",
  branchId: "",
  warehouseId: "",
  productId: "",
  reason: "",
  supplierId: "",
  dateFrom: "",
  dateTo: "",
};

async function loadLists(canListProducts, canListSuppliers) {
  const [branches, inventories, products, suppliers] = await Promise.all([
    getBranches(),
    getInventories(),
    canListProducts ? getProducts() : null,
    canListSuppliers ? getSuppliers() : null,
  ]);
  return { branches, inventories, products, suppliers };
}

function ScrapNotes() {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const canListProducts = hasPermission(user, "products.view");
  const canListSuppliers = hasPermission(user, "suppliers.view");
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const {
    data: lists,
    loading: listsLoading,
    error: listsError,
    reload: reloadLists,
  } = useLoadData(() => loadLists(canListProducts, canListSuppliers), [canListProducts, canListSuppliers]);

  const { items, meta, filters, loading, error, refreshError, reload, refresh, setPage, setPageSize, setFilters } =
    usePaginatedData(getScrapNotes, NO_FILTERS);

  // Date range: sent only when both dates are valid and من ≤ إلى (hooks/useDateRangeFilter).
  const dateRange = useDateRangeFilter((dates) => setFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || dateRange.touched;

  function clearFilters() {
    dateRange.clear();
    setFilters(NO_FILTERS);
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteScrapNote(noteToDelete.id);
      setActionError("");
      showSuccessMessage(`تم حذف الإذن ${noteToDelete.code}`);
    } catch (err) {
      // e.g. posted / deleted meanwhile (INVALID_STATUS / 404): the refresh below shows the real state.
      hideSuccessMessage();
      setActionError(getScrapErrorMessage(err, { action: "delete" }));
    }
    setDeleting(false);
    setNoteToDelete(null);
    refresh();
  }

  function renderNotes() {
    if (loading) return <LoadingState message="جارٍ تحميل أذون الهالك..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد أذون تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد أذون هالك بعد" />
      );
    }
    return (
      <>
        <ScrapNotesTable rows={items} onDelete={setNoteToDelete} />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  function renderContent() {
    if (listsLoading) return <LoadingState />;
    if (listsError) return <ErrorState message={listsError} onRetry={reloadLists} />;
    return (
      <>
        <ScrapNotesFilters
          filters={filters}
          lists={{ ...lists, inventories: scopedWarehouses(user, lists.inventories) }}
          scoped={scoped}
          dateRange={dateRange}
          anyFilter={anyFilter}
          onChange={setFilters}
          onClear={clearFilters}
        />
        {renderNotes()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="أذون الهالك"
        subtitle="بضاعة بتخرج من المخزن نهائي: كسر، صلاحية منتهية، عيب صناعة أو فقد"
        action={
          <Button to="/scrap-notes/new">
            <Plus size={18} />
            إذن هالك جديد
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
        open={Boolean(noteToDelete)}
        title="حذف الإذن"
        message={`هل أنت متأكد من حذف الإذن ${noteToDelete?.code ?? ""}؟ لن يُعاد استخدام رقمه.`}
        confirmLabel="حذف الإذن"
        onConfirm={handleDelete}
        onCancel={() => setNoteToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default ScrapNotes;
