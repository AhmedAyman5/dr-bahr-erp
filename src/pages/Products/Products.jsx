// Products (الأصناف) — list page, same structure as pages/Branches.
// Every product needs a category and a unit, so those lists are loaded together with the products
// (for the category filter, the form Selects and the "add these first" hint).
// Row action "الوحدات" opens ProductUnitsModal (وحدات الصنف, Week 2): not for SERVICE products.
// The table (columns + row actions) is components/ProductsTable, the filters productFilters.js.
// Week 5: everyone with products.view sees the list and the units; add / edit / delete need products.manage.
// Week 8: a small image per row (components/ui/ProductImage, loaded when the row comes on screen); the edit modal shows
// it big with its buttons (products.manage); a change refreshes the list silently (the thumbnail follows).
import { useState } from "react";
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
import { getErrorMessage } from "../../utils/errors";
import { ITEM_TYPES } from "../../utils/labels";
import { hasPermission } from "../../utils/permissions";
import { filterProducts } from "./productFilters";
import { deleteProduct, getCategories, getItemUnits, getProducts } from "./productsApi";
import ProductFormModal from "./components/ProductFormModal";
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

// The products, categories and units (for the filter and the form), loaded together.
async function loadPageData() {
  const [products, categories, units] = await Promise.all([getProducts(), getCategories(), getItemUnits()]);
  return { products, categories, units };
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

  const categoryOptions = categories.map((category) => ({ value: category.id, label: category.name }));

  // Category filter, type filter and search work together.
  const filteredProducts = filterProducts(products, { categoryId: categoryFilter, itemType: typeFilter, search });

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
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <Select
            aria-label="تصفية حسب التصنيف"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            options={categoryOptions}
            placeholder="كل التصنيفات"
            className="w-full max-w-48"
          />
          <Select
            aria-label="تصفية حسب النوع"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            options={ITEM_TYPES}
            placeholder="كل الأنواع"
            className="w-full max-w-40"
          />
          <SearchInput value={search} onChange={setSearch} placeholder="ابحث بالاسم أو الكود أو الباركود" />
          <span className="text-sm text-slate-500">عدد الأصناف: {filteredProducts.length}</span>
        </div>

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

  const linkClass = "font-medium text-primary underline hover:text-primary-hover";

  return (
    <div>
      <PageHeader title="الأصناف" subtitle="الأصناف وأسعار البيع والتصنيفات" action={renderAddButton()} />

      {cannotAdd && (
        <Alert type="warning" className="mb-4">
          لإضافة صنف يجب إضافة تصنيف ووحدة أولاً.{" "}
          <span className="inline-flex gap-3">
            {noCategories && (
              <PageLink to="/categories" className={linkClass} fallback={null}>
                إضافة تصنيف
              </PageLink>
            )}
            {noUnits && (
              <PageLink to="/units" className={linkClass} fallback={null}>
                إضافة وحدة
              </PageLink>
            )}
          </span>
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
          onClose={closeForm}
          onSaved={handleSaved}
          onRefreshLists={refresh}
          onImageChanged={refresh}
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
