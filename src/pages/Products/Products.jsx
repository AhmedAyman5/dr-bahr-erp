// Products (الأصناف) — list page, same structure as pages/Branches.
// Every product needs a category and a unit, so those lists are loaded together with the products
// (for the category filter, the form Selects and the "add these first" hint).
// Row action "الوحدات" opens ProductUnitsModal (وحدات الصنف, Week 2): not for SERVICE products.
// The table (columns + row actions) is components/ProductsTable, the filters bar components/ProductsFilters (the
// matching: productFilters.js), the "add a category / unit first" hint components/AddFirstHint.
// Week 5: everyone with products.view sees the list and the units; add / edit / delete need products.manage.
// Week 8: a small image per row (components/ui/ProductImage, loaded when the row comes on screen); the edit modal shows
// it big with its buttons (products.manage); a change refreshes the list silently (the thumbnail follows).
// Week 9: «نسبة الضريبة %» per product (a NEW product starts with the settings' default: loaded with the lists) and
// «تعديل الضريبة» in the header (products.manage, components/BulkTaxModal): one rate for many products at once.
import { useState } from "react";
import { Percent, Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import useAutoHideMessage from "../../hooks/useAutoHideMessage";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { getDefaultTaxText } from "../../services/companySettings";
import { getErrorMessage } from "../../utils/errors";
import { hasPermission } from "../../utils/permissions";
import { filterProducts } from "./productFilters";
import { deleteProduct, getCategories, getItemUnits, getProducts } from "./productsApi";
import AddFirstHint from "./components/AddFirstHint";
import BulkTaxModal from "./components/BulkTaxModal";
import ProductFormModal from "./components/ProductFormModal";
import ProductsFilters from "./components/ProductsFilters";
import ProductsTable from "./components/ProductsTable";
import ProductUnitsModal from "./components/ProductUnitsModal";

// Week 4: a product with stock (quantity > 0) in any warehouse can't be deleted (400 BAD_REQUEST, field "id").
const HAS_STOCK_TEXT =
  "لا يمكن حذف الصنف لأن له رصيدًا في مخزن أو أكثر. انقل الرصيد أو اجعله صفرًا أولًا (من أرصدة المخزون)";

function getDeleteErrorMessage(err) {
  const { code, field } = err.response?.data || {};
  if (code === "BAD_REQUEST" && field === "id") return HAS_STOCK_TEXT;
  return getErrorMessage(err);
}

// The products, categories and units (for the filter and the form), loaded together, + the default rate of a NEW
// product (GET /settings defaultTaxPercent, "0" when the settings can't be read: never blocks the page).
async function loadPageData() {
  const [products, categories, units, defaultTax] = await Promise.all([
    getProducts(),
    getCategories(),
    getItemUnits(),
    getDefaultTaxText(),
  ]);
  return { products, categories, units, defaultTax };
}

function Products() {
  // List (+ categories and units for the filter and the form): loaded on mount.
  // reload() = retry (shows LoadingState), refresh() = silent (after add / edit / delete).
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(loadPageData);
  const canManage = hasPermission(useSessionUser(), "products.manage");
  const products = data?.products ?? [];
  const categories = data?.categories ?? [];
  const units = data?.units ?? [];

  // Filters ("" = all)
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  // Messages after an action (the success message hides by itself)
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useAutoHideMessage();
  const [actionError, setActionError] = useState("");

  // Add / edit form: productToEdit = null → add mode
  const [formOpen, setFormOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState(null);

  // «تعديل الضريبة» (Week 9): open / closed.
  const [bulkOpen, setBulkOpen] = useState(false);

  // Product units (وحدات الصنف) of one product; null = closed.
  const [unitsProduct, setUnitsProduct] = useState(null);

  // Delete
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  function showSuccess(message) {
    setActionError("");
    showSuccessMessage(message);
  }

  function openAdd() {
    setProductToEdit(null);
    setFormOpen(true);
  }

  function openEdit(product) {
    setProductToEdit(product);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setProductToEdit(null);
  }

  function handleSaved(message) {
    closeForm();
    showSuccess(message);
    refresh();
  }

  function handleBulkDone(message) {
    setBulkOpen(false);
    showSuccess(message);
    refresh();
  }

  // The product was deleted meanwhile (the units modal got a 404): close it and refresh the list.
  function handleProductMissing() {
    setUnitsProduct(null);
    hideSuccessMessage();
    setActionError("الصنف غير موجود أو محذوف");
    refresh();
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteProduct(productToDelete.id);
      showSuccess("تم حذف الصنف بنجاح");
    } catch (err) {
      hideSuccessMessage();
      setActionError(getDeleteErrorMessage(err));
    } finally {
      setDeleting(false);
      setProductToDelete(null);
    }
    refresh();
  }

  // A product needs a category and a unit: without them adding is not possible.
  const loaded = !loading && !error;
  const noCategories = loaded && categories.length === 0;
  const noUnits = loaded && units.length === 0;
  const cannotAdd = canManage && (noCategories || noUnits);

  let addDisabledTitle;
  if (noCategories && noUnits) addDisabledTitle = "أضف تصنيفاً ووحدة أولاً";
  else if (noCategories) addDisabledTitle = "أضف تصنيفاً أولاً";
  else if (noUnits) addDisabledTitle = "أضف وحدة أولاً";

  // Category filter, type filter and search work together.
  const filteredProducts = filterProducts(products, { categoryId: categoryFilter, itemType: typeFilter, search });

  // The header: «تعديل الضريبة» (once there are products) + the add button.
  function renderHeaderActions() {
    if (!canManage) return null;
    return (
      <div className="flex flex-wrap items-center gap-2">
        {products.length > 0 && (
          <Button variant="secondary" onClick={() => setBulkOpen(true)}>
            <Percent size={18} />
            تعديل الضريبة
          </Button>
        )}
        {renderAddButton()}
      </div>
    );
  }

  // The same add button in the header and in the empty state.
  function renderAddButton() {
    if (!canManage) return null;
    return (
      <Button onClick={openAdd} disabled={cannotAdd} title={addDisabledTitle}>
        <Plus size={18} />
        إضافة صنف
      </Button>
    );
  }

  function renderContent() {
    if (loading) return <LoadingState message="جارٍ تحميل الأصناف..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (products.length === 0) {
      return <EmptyState message="لا توجد أصناف بعد" action={renderAddButton()} />;
    }

    return (
      <>
        <ProductsFilters
          categories={categories}
          categoryId={categoryFilter}
          itemType={typeFilter}
          search={search}
          count={filteredProducts.length}
          onCategoryChange={setCategoryFilter}
          onTypeChange={setTypeFilter}
          onSearchChange={setSearch}
        />

        {filteredProducts.length === 0 ? (
          <EmptyState message="لا توجد نتائج مطابقة" />
        ) : (
          <ProductsTable
            products={filteredProducts}
            onUnits={setUnitsProduct}
            onEdit={canManage ? openEdit : null}
            onDelete={canManage ? setProductToDelete : null}
          />
        )}
      </>
    );
  }

  return (
    <div>
      <PageHeader title="الأصناف" subtitle="الأصناف وأسعار البيع والتصنيفات" action={renderHeaderActions()} />

      {cannotAdd && <AddFirstHint noCategories={noCategories} noUnits={noUnits} />}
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

      {formOpen && (
        <ProductFormModal
          product={productToEdit}
          categories={categories}
          units={units}
          defaultTax={data?.defaultTax}
          onClose={closeForm}
          onSaved={handleSaved}
          onRefreshLists={refresh}
          onImageChanged={refresh}
        />
      )}

      {bulkOpen && (
        <BulkTaxModal
          products={products}
          categories={categories}
          onClose={() => setBulkOpen(false)}
          onDone={handleBulkDone}
          onRefreshLists={refresh}
        />
      )}

      {unitsProduct && (
        <ProductUnitsModal
          product={unitsProduct}
          canManage={canManage}
          onClose={() => setUnitsProduct(null)}
          onProductMissing={handleProductMissing}
        />
      )}

      <ConfirmDialog
        open={Boolean(productToDelete)}
        title="حذف الصنف"
        message={`هل أنت متأكد من حذف الصنف "${productToDelete?.name}"؟ سيتم حذف وحداته (مثل الكرتونة) معه.`}
        confirmLabel="حذف الصنف"
        onConfirm={handleDelete}
        onCancel={() => setProductToDelete(null)}
        loading={deleting}
      />
    </div>
  );
}

export default Products;
