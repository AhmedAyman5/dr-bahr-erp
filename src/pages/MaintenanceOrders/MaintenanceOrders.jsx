// أوامر الصيانة (maintenance orders, MO) — the list. A customer brings back a device we sold; the order follows it
// until it goes back to him. Paginated on the server, newest received date first (maintenance-orders.txt 2).
// Filters: components/MaintenanceFilters. ?product=<id> (the scrap rate report → «أوامر صيانة») = the starting الصنف
// filter; the first change clears the query string.
// Lists (week8flow §8): branches for everyone; customers / products / employees only with customers.view /
// products.view / employees.view or users.manage (else that filter is not shown).
// A RECEIVED row can be deleted here (maintenance.create, with a confirm); the other actions are on the details page.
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
import { getMaintenanceErrorMessage } from "./maintenanceErrors";
import {
  deleteMaintenanceOrder,
  getBranches,
  getCustomers,
  getEmployees,
  getMaintenanceOrders,
  getProducts,
} from "./maintenanceOrdersApi";
import MaintenanceFilters from "./components/MaintenanceFilters";
import MaintenanceTable from "./components/MaintenanceTable";

const NO_FILTERS = {
  search: "",
  status: "",
  underWarranty: "",
  branchId: "",
  customerId: "",
  productId: "",
  technicianId: "",
  dateFrom: "",
  dateTo: "",
};

async function loadLists({ customers, products, employees }) {
  const [branches, customerList, productList, employeeList] = await Promise.all([
    getBranches(),
    customers ? getCustomers() : null,
    products ? getProducts() : null,
    employees ? getEmployees() : null,
  ]);
  return { branches, customers: customerList, products: productList, employees: employeeList };
}

function MaintenanceOrders() {
  const user = useSessionUser();
  const scoped = isBranchScoped(user);
  const canList = {
    customers: hasPermission(user, "customers.view"),
    products: hasPermission(user, "products.view"),
    employees: hasPermission(user, "employees.view") || hasPermission(user, "users.manage"),
  };
  const [searchParams, setSearchParams] = useSearchParams();
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const lists = useLoadData(() => loadLists(canList), [canList.customers, canList.products, canList.employees]);

  const { items, meta, filters, loading, error, refreshError, reload, refresh, setPage, setPageSize, setFilters } =
    usePaginatedData(getMaintenanceOrders, { ...NO_FILTERS, productId: searchParams.get("product") || "" });

  const [searchText, setSearchText] = useState("");
  const applySearch = useDebouncedCallback((text) => changeFilters({ search: text.trim() }), 400);
  // The received date is a DATE-ONLY column: plain days (hooks/useDateRangeFilter).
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
      await deleteMaintenanceOrder(toDelete.id);
      setActionError("");
      showSuccessMessage(`تم حذف الأمر ${toDelete.code}`);
    } catch (err) {
      // e.g. it moved on / was deleted meanwhile (INVALID_STATUS / 404): the refresh below shows the real state.
      hideSuccessMessage();
      setActionError(getMaintenanceErrorMessage(err, { action: "delete" }));
    }
    setDeleting(false);
    setToDelete(null);
    refresh();
  }

  function renderNewButton() {
    return (
      <Button to="/maintenance-orders/new">
        <Plus size={18} />
        استلام جهاز
      </Button>
    );
  }

  function renderOrders() {
    if (loading) return <LoadingState message="جارٍ تحميل أوامر الصيانة..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد أوامر تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد أوامر صيانة بعد" action={renderNewButton()} />
      );
    }
    return (
      <>
        <MaintenanceTable rows={items} onDelete={setToDelete} />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    return (
      <>
        <MaintenanceFilters
          filters={filters}
          lists={lists.data}
          scoped={scoped}
          searchText={searchText}
          onSearch={changeSearch}
          dateRange={dateRange}
          anyFilter={anyFilter}
          onChange={changeFilters}
          onClear={clearFilters}
        />
        {renderOrders()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="أوامر الصيانة"
        subtitle="الأجهزة اللي العملاء رجّعوها للصيانة، من الاستلام لحد التسليم"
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
        title="حذف الأمر"
        message={`هل أنت متأكد من حذف الأمر ${toDelete?.code ?? ""}؟ لن يُعاد استخدام رقمه.`}
        confirmLabel="حذف الأمر"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default MaintenanceOrders;
