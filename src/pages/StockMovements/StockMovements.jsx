// Stock Movements (حركات المخزون) — every stock in / out of every product and warehouse, NEWEST first.
// Read only: movements come from documents and from أرصدة المخزون (opening balance, تسوية); they are never
// edited or deleted. Quantities are in the product's PRIMARY unit; quantity 0 = a cost-only change.
//
// The first page built on usePaginatedData + Pagination: the pattern for the Week 2 document lists.
// Starting filters can come from a link: /stock-movements?product=<id>&inventory=<id>. The URL is read once;
// the first filter change clears it, so the address bar never shows a filter that is no longer applied.
// Branch scope (Week 5): a scoped user's warehouse filter lists only his branch's warehouses (the server shows only
// those movements); a warehouse of another branch from the link is dropped once the lists are known ("كل المخازن").
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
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
import useSessionUser from "../../hooks/useSessionUser";
import { inScopeWarehouseId, scopedWarehouses } from "../../utils/branchScope";
import { MOVEMENT_TYPES } from "../../utils/labels";
import { canViewCost } from "../../utils/permissions";
import { getBranches, getInventories, getProducts, getStockMovements } from "./stockMovementsApi";
import MovementsTable from "./components/MovementsTable";

const NO_FILTERS = { productId: "", warehouseId: "", type: "", dateFrom: "", dateTo: "" };

function productLabel(product) {
  return `${product.name} (${product.code})`;
}

// The lists of the filter Selects, loaded together.
async function loadFilterLists() {
  const [products, inventories, branches] = await Promise.all([getProducts(), getInventories(), getBranches()]);
  return { products, inventories, branches };
}

function StockMovements() {
  const user = useSessionUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const linkWarehouseId = searchParams.get("inventory") || "";

  // Starting filters: from the link when there is one (used only on the first render).
  const { items, meta, filters, loading, error, reload, setPage, setPageSize, setFilters } = usePaginatedData(
    getStockMovements,
    { ...NO_FILTERS, productId: searchParams.get("product") || "", warehouseId: linkWarehouseId },
  );

  // The filter lists. A link's warehouse of another branch (scoped user) is dropped as soon as they are known.
  async function loadLists() {
    const loaded = await loadFilterLists();
    if (linkWarehouseId && !inScopeWarehouseId(user, loaded.inventories, linkWarehouseId)) {
      changeFilters({ warehouseId: "" });
    }
    return loaded;
  }
  const { data: lists, loading: listsLoading, error: listsError, reload: reloadLists } = useLoadData(loadLists);
  const products = lists?.products ?? [];
  const inventories = scopedWarehouses(user, lists?.inventories ?? []);
  const branches = lists?.branches ?? [];

  // The date range: nothing is sent while a date is half typed / impossible or the range ends before it starts
  // (the filters keep the last valid range) — hooks/useDateRangeFilter.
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

  // "<warehouse> — <branch>", like أرصدة المخزون.
  function inventoryLabel(inventory) {
    const branchName = branches.find((branch) => branch.id === inventory.branchId)?.name ?? "فرع محذوف";
    return `${inventory.name} — ${branchName}`;
  }

  // Only STOCK products have movements (SERVICE has no stock).
  const productOptions = products
    .filter((product) => product.itemType === "STOCK")
    .map((product) => ({ value: product.id, label: productLabel(product) }));
  const inventoryOptions = inventories.map((inventory) => ({ value: inventory.id, label: inventoryLabel(inventory) }));

  // A product / warehouse from a link that is not in the lists (deleted): keep it visible as the chosen filter,
  // with its name from the loaded movements when there are some.
  const productDeleted = Boolean(filters.productId) && !productOptions.some((o) => o.value === filters.productId);
  if (productDeleted) {
    const product = items.find((movement) => movement.productId === filters.productId)?.product;
    productOptions.push({ value: filters.productId, label: product ? `${productLabel(product)} (محذوف)` : "صنف محذوف" });
  }
  const inventoryDeleted =
    Boolean(filters.warehouseId) && !inventoryOptions.some((o) => o.value === filters.warehouseId);
  if (inventoryDeleted) {
    const warehouse = items.find((movement) => movement.warehouseId === filters.warehouseId)?.warehouse;
    inventoryOptions.push({ value: filters.warehouseId, label: warehouse ? `${warehouse.name} (محذوف)` : "مخزن محذوف" });
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            label="الصنف"
            value={filters.productId}
            onChange={(event) => changeFilters({ productId: event.target.value })}
            options={productOptions}
            placeholder="كل الأصناف"
            selectClassName={productDeleted ? "text-slate-400" : ""}
          />
          <Select
            label="المخزن"
            value={filters.warehouseId}
            onChange={(event) => changeFilters({ warehouseId: event.target.value })}
            options={inventoryOptions}
            placeholder="كل المخازن"
            selectClassName={inventoryDeleted ? "text-slate-400" : ""}
          />
          <Select
            label="نوع الحركة"
            value={filters.type}
            onChange={(event) => changeFilters({ type: event.target.value })}
            options={MOVEMENT_TYPES}
            placeholder="كل الأنواع"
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

  function renderMovements() {
    if (loading) return <LoadingState message="جارٍ تحميل الحركات..." />;
    // A bad filter (400 VALIDATION_FAILED) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد حركات تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد حركات" />
      );
    }

    return (
      <>
        <MovementsTable rows={items} showCost={canViewCost(user)} />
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
        {renderMovements()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="حركات المخزون"
        subtitle="كل حركات الوارد والمنصرف في المخازن، الأحدث أولاً — الكميات بالوحدة الأساسية للصنف"
      />
      {renderContent()}
    </div>
  );
}

export default StockMovements;
