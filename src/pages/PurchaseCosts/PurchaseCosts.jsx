// مصاريف الشراء — the list (Week 10, week10flow §10 + §11.2): paginated on the server, newest costDate first.
// Filters = the list API: بحث (code / المرجع, 400 ms after typing) · الحالة · فاتورة الشراء · «المدفوع له» (supplierId =
// the PAYEE paid on credit, not the goods' supplier) · الفرع (hidden for a scoped user) · من / إلى (costDate is a
// DATE-ONLY column: plain "YYYY-MM-DD"). ?invoice=<id> (a purchase invoice's «عرض في القائمة») = the starting فاتورة
// الشراء filter; the first change clears the query string.
// A DRAFT row can be deleted here (with a confirm); the other actions are on the details page.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import useDebouncedCallback from "../../hooks/useDebouncedCallback";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { hasPermission, isBranchScoped } from "../../utils/permissions";
import { getCostActionErrorMessage } from "./costForm";
import { deletePurchaseCost, getBranches, getPostedInvoices, getPurchaseCosts, getSuppliers } from "./purchaseCostsApi";
import PurchaseCostsFilters from "./components/PurchaseCostsFilters";
import PurchaseCostsTable from "./components/PurchaseCostsTable";

const NO_FILTERS = { search: "", status: "", purchaseInvoiceId: "", supplierId: "", branchId: "", dateFrom: "", dateTo: "" };

// The filter lists; the invoices only with purchase-invoices.view, the suppliers only with suppliers.view.
async function loadLists(canListInvoices, canListSuppliers) {
  const [branches, invoices, suppliers] = await Promise.all([
    getBranches(),
    canListInvoices ? getPostedInvoices() : null,
    canListSuppliers ? getSuppliers() : null,
  ]);
  return { branches, invoices, suppliers };
}

function PurchaseCosts() {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const canCreate = hasPermission(user, "purchase-costs.create");
  const canListInvoices = hasPermission(user, "purchase-invoices.view");
  const canListSuppliers = hasPermission(user, "suppliers.view");
  const [searchParams, setSearchParams] = useSearchParams();
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const lists = useLoadData(() => loadLists(canListInvoices, canListSuppliers), [canListInvoices, canListSuppliers]);
  const invoiceSuppliers = new Map((lists.data?.invoices ?? []).map((item) => [item.id, item.supplier?.name]));

  const { items, meta, filters, loading, error, refreshError, reload, refresh, setPage, setPageSize, setFilters } =
    usePaginatedData(getPurchaseCosts, { ...NO_FILTERS, purchaseInvoiceId: searchParams.get("invoice") || "" });

  const [searchText, setSearchText] = useState("");
  const applySearch = useDebouncedCallback((text) => changeFilters({ search: text.trim() }), 400);
  const dateRange = useDateRangeFilter((dates) => changeFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || searchText.trim() !== "" || dateRange.touched;

  function changeFilters(changes) {
    setFilters(changes);
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }

  function changeSearch(text) {
    setSearchText(text);
    applySearch(text);
  }

  function clearFilters() {
    applySearch.cancel();
    setSearchText("");
    dateRange.clear();
    changeFilters(NO_FILTERS);
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deletePurchaseCost(toDelete.id);
      setActionError("");
      showSuccessMessage(`تم حذف ${toDelete.code}`);
    } catch (err) {
      hideSuccessMessage();
      setActionError(getCostActionErrorMessage(err, "delete"));
    }
    setDeleting(false);
    setToDelete(null);
    refresh();
  }

  function renderNewButton() {
    return (
      <Button to="/purchase-costs/new">
        <Plus size={18} />
        مصاريف شراء جديدة
      </Button>
    );
  }

  function renderCosts() {
    if (loading) return <LoadingState message="جارٍ تحميل مصاريف الشراء..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد مصاريف شراء تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد مصاريف شراء بعد" action={renderNewButton()} />
      );
    }
    return (
      <>
        <PurchaseCostsTable rows={items} invoiceSuppliers={invoiceSuppliers} onDelete={canCreate ? setToDelete : null} />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    return (
      <>
        <PurchaseCostsFilters
          filters={filters}
          lists={lists.data}
          scoped={scoped}
          searchText={searchText}
          dateRange={dateRange}
          anyFilter={anyFilter}
          onSearch={changeSearch}
          onChange={changeFilters}
          onClear={clearFilters}
        />
        {renderCosts()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="مصاريف الشراء"
        subtitle="الشحن والجمارك والتخليص اللي بتتدفع على فاتورة شراء وبتعلّي تكلفة البضاعة"
        action={renderNewButton()}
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
        open={Boolean(toDelete)}
        title="حذف مصاريف الشراء"
        message={`هل أنت متأكد من حذف ${toDelete?.code ?? ""}؟ لن يُعاد استخدام رقمه.`}
        confirmLabel="حذف المصاريف"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default PurchaseCosts;
