// Product Stock (أرصدة المخزون) — the products of ONE warehouse with their quantity and average cost.
// Same structure as pages/Branches, plus a warehouse Select at the top.
// The selected warehouse lives in the URL (?inventory=<id>), so a refresh keeps it.
// No totals / stock value here: calculations belong to the backend. The table: components/StockTable.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageLink from "../../components/ui/PageLink";
import SearchInput from "../../components/ui/SearchInput";
import Select from "../../components/ui/Select";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { NO_BRANCH_TEXT, isScopedWithoutBranch, scopedWarehouses } from "../../utils/branchScope";
import { getErrorMessage } from "../../utils/errors";
import { canViewCost, hasPermission } from "../../utils/permissions";
import { getBranches, getInventories, getProducts, getStock, removeStock } from "./productStockApi";
import StockFormModal from "./components/StockFormModal";
import StockTable from "./components/StockTable";

// Case-insensitive search in the product name, code and barcode.
// Branch scope (Week 5): a scoped user's Select lists only his branch's warehouses (another one → 404): an id of another
// branch in the URL is then "not in the list" and cleared like a deleted one.
function matchesSearch(record, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  const { name, code, barcode } = record.product || {};
  return [name, code, barcode].some((value) => (value || "").toLowerCase().includes(text));
}

// Warehouses (+ branches for their labels) and products (for the add form: only with stock.adjust), loaded together.
async function loadBaseData(canAdjust) {
  const [inventories, branches, products] = await Promise.all([
    getInventories(),
    getBranches(),
    canAdjust ? getProducts() : [],
  ]);
  return { inventories, branches, products };
}

function ProductStock() {
  // Selected warehouse id from the URL ("" = none).
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("inventory") || "";
  // Week 5: add / تسوية الرصيد / إزالة need stock.adjust (without it: the balances + كارت الصنف only).
  const user = useSessionUser();
  const canAdjust = hasPermission(user, "stock.adjust");
  const noBranch = isScopedWithoutBranch(user);

  // Base data, loaded on mount. reload = retry, refreshBase = silent (a chosen product was deleted meanwhile).
  const {
    data: baseData,
    loading,
    error,
    refreshError: baseRefreshError,
    reload,
    refresh: refreshBase,
  } = useLoadData(() => loadBaseData(canAdjust), [canAdjust]);
  const inventories = scopedWarehouses(user, baseData?.inventories ?? []);
  const branches = baseData?.branches ?? [];
  const products = baseData?.products ?? [];

  // Only a warehouse that exists in the list is loaded (an old id in the URL is never requested).
  const selectedInventory = inventories.find((inventory) => inventory.id === selectedId);
  const activeId = selectedInventory?.id ?? "";

  // Stock of the selected warehouse: loaded again whenever another warehouse is selected.
  // An answer for a previous warehouse (fast switching) is ignored by the hook.
  // refreshStock = silent, after every add / edit / remove.
  const {
    data: stockData,
    loading: stockLoading,
    error: stockError,
    refreshError: stockRefreshError,
    reload: reloadStock,
    refresh: refreshStock,
  } = useLoadData(async () => (activeId ? getStock(activeId) : []), [activeId]);
  const stock = stockData ?? [];
  const [search, setSearch] = useState("");

  // Messages after an action (the success message hides by itself)
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  // Add / adjust form: recordToEdit = null → add mode
  const [formOpen, setFormOpen] = useState(false);
  const [recordToEdit, setRecordToEdit] = useState(null);

  // Remove
  const [recordToRemove, setRecordToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  function selectInventory(id) {
    setSearch("");
    setSearchParams(id ? { inventory: id } : {});
  }

  // Keep the URL valid once the warehouses are known: an id that no longer exists is cleared,
  // and when there is exactly one warehouse it is selected automatically.
  const autoId = inventories.length === 1 ? inventories[0].id : "";
  const fixUrl = !loading && !error && !selectedInventory && autoId !== selectedId;
  useEffect(() => {
    if (fixUrl) setSearchParams(autoId ? { inventory: autoId } : {}, { replace: true });
  }, [fixUrl, autoId, setSearchParams]);

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function openAdd() {
    setRecordToEdit(null);
    setFormOpen(true);
  }

  function openEdit(record) {
    setRecordToEdit(record);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setRecordToEdit(null);
  }

  function handleSaved(message) {
    closeForm();
    showSuccess(message);
    refreshStock();
  }

  async function handleRemove() {
    setRemoving(true);
    try {
      await removeStock(recordToRemove.id);
      showSuccess("تمت إزالة الصنف من المخزن بنجاح");
    } catch (err) {
      hideSuccessMessage();
      setActionError(getErrorMessage(err));
    } finally {
      setRemoving(false);
      setRecordToRemove(null);
    }
    refreshStock();
  }

  // "<warehouse> — <branch>" for the Select and the forms.
  function inventoryLabel(inventory) {
    const branchName = branches.find((branch) => branch.id === inventory.branchId)?.name ?? "فرع محذوف";
    return `${inventory.name} — ${branchName}`;
  }

  const noInventories = !loading && !error && inventories.length === 0;
  const inventoryOptions = inventories.map((inventory) => ({ value: inventory.id, label: inventoryLabel(inventory) }));

  // The add form lists only stock products (not services) that are not in this warehouse yet.
  const stockProducts = products.filter((product) => product.itemType === "STOCK");
  const availableProducts = stockProducts.filter(
    (product) => !stock.some((record) => record.productId === product.id),
  );

  const filteredStock = stock.filter((record) => matchesSearch(record, search));

  // The same add button in the header and in the empty state.
  function renderAddButton() {
    if (!canAdjust) return null;
    return (
      <Button
        onClick={openAdd}
        disabled={!activeId || stockLoading || Boolean(stockError)}
        title={activeId ? undefined : "اختر مخزناً أولاً"}
      >
        <Plus size={18} />
        إضافة صنف للمخزن
      </Button>
    );
  }

  function renderStock() {
    if (!activeId) return <EmptyState message="اختر مخزناً لعرض أرصدته" />;
    if (stockLoading) return <LoadingState message="جارٍ تحميل أرصدة المخزن..." />;
    if (stockError) return <ErrorState message={stockError} onRetry={reloadStock} />;
    if (stock.length === 0) {
      return <EmptyState message="لا توجد أصناف في هذا المخزن بعد" action={renderAddButton()} />;
    }

    return (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <SearchInput value={search} onChange={setSearch} placeholder="ابحث باسم الصنف أو الكود أو الباركود" />
          <span className="text-sm text-slate-500">عدد الأصناف في المخزن: {filteredStock.length}</span>
        </div>

        {filteredStock.length === 0 ? (
          <EmptyState message="لا توجد نتائج مطابقة للبحث" />
        ) : (
          <StockTable
            rows={filteredStock}
            inventoryId={activeId}
            onAdjust={canAdjust ? openEdit : null}
            onRemove={canAdjust ? setRecordToRemove : null}
            showCost={canViewCost(user)}
          />
        )}
      </>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل المخازن..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (noInventories) return null; // the hint above explains what to do

    return (
      <>
        <Select
          aria-label="المخزن"
          value={selectedId}
          onChange={(event) => selectInventory(event.target.value)}
          options={inventoryOptions}
          placeholder="اختر المخزن"
          className="mb-4 w-full max-w-sm"
        />
        {renderStock()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="أرصدة المخزون"
        subtitle={canViewCost(user) ? "كميات الأصناف وتكلفتها في كل مخزن" : "كميات الأصناف في كل مخزن"}
        action={renderAddButton()}
      />

      {noInventories && noBranch && (
        <Alert type="warning" className="mb-4">
          {NO_BRANCH_TEXT}
        </Alert>
      )}
      {noInventories && !noBranch && (
        <Alert type="warning" className="mb-4">
          لعرض أرصدة المخزون يجب إضافة مخزن أولاً.{" "}
          <PageLink to="/inventories" className="font-medium text-primary underline hover:text-primary-hover" fallback={null}>
            إضافة مخزن
          </PageLink>
        </Alert>
      )}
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
      {(baseRefreshError || stockRefreshError) && (
        <Alert type="error" className="mb-4">
          {baseRefreshError || stockRefreshError}
        </Alert>
      )}

      {renderContent()}

      {formOpen && selectedInventory && (
        <StockFormModal
          record={recordToEdit}
          inventoryId={activeId}
          inventoryLabel={inventoryLabel(selectedInventory)}
          availableProducts={availableProducts}
          hasStockProducts={stockProducts.length > 0}
          onClose={closeForm}
          onSaved={handleSaved}
          onRefreshLists={refreshBase}
          showCost={canViewCost(user)}
        />
      )}

      <ConfirmDialog
        open={Boolean(recordToRemove)}
        title="إزالة الصنف من المخزن"
        message={`هل أنت متأكد من إزالة "${recordToRemove?.product?.name}" من "${selectedInventory?.name}"؟`}
        confirmLabel="إزالة الصنف"
        onConfirm={handleRemove}
        onCancel={() => setRecordToRemove(null)}
        loading={removing}
      />
    </div>
  );
}

export default ProductStock;
