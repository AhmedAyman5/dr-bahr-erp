// Add + edit form for a product, in one modal.
// Usage (render it only while open, so the form starts fresh every time):
//   {formOpen && (
//     <ProductFormModal product={productToEdit} categories={categories} units={units} defaultTax="14"
//       onClose={closeForm} onSaved={handleSaved} onRefreshLists={refresh} onImageChanged={refresh} />
//   )}
//   product = null → add mode, product = object → edit mode.
//   onRefreshLists() reloads the category / unit lists silently (called when a chosen one was deleted).
//
// Week 2: the primary unit can't change once the product has stock movements or product units.
// Edit mode loads GET /products/:id: when its "units" list is not empty, the primary unit is shown
// read-only. Stock movements can't be known in advance: then the backend's error explains it on save.
// Week 5: the optional ETA fields (components/ProductEtaFields), open when one has a value.
// Week 9: «نسبة الضريبة %» (components/ProductTaxField, required 0 – 100): a NEW product starts with the settings'
// default rate (defaultTax, loaded by the page), an edit with the product's own rate.
// Week 8: the optional «مدة الضمان (شهور)» (0 – 120, empty = none); the image has its own endpoints (never sent here):
// edit mode shows «صورة الصنف» on top (components/ProductImageField, saved at once by its own buttons). After an image
// change the product is read again (its image.updatedAt) and onImageChanged() refreshes the list's thumbnail.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import useLoadData from "../../../hooks/useLoadData";
import { getErrorMessage } from "../../../utils/errors";
import { ITEM_TYPES } from "../../../utils/labels";
import { getFieldServerError, getInitialForm, hasUnusualPriceOrder, validateProductForm } from "../productForm";
import { createProduct, getProduct, updateProduct } from "../productsApi";
import { BARCODE_USED_TEXT, getBarcodeConflictPlace } from "../productUnits";
import ProductEtaFields from "./ProductEtaFields";
import ProductImageField from "./ProductImageField";
import ProductTaxField from "./ProductTaxField";

const FORM_ID = "product-form";
const PRIMARY_UNIT_LOCKED = "لا يمكن تغيير الوحدة الأساسية بعد استخدام الصنف (له حركات مخزن أو وحدات)";
const SERVICE_NO_EXPIRY = "الأصناف الخدمية ليس لها مخزون ولا تاريخ صلاحية";

// A small titled group of fields: one column on phones, two on tablet / desktop.
function FormSection({ title, children }) {
  return (
    <section>
      <h3 className="mb-3 border-b border-slate-200 pb-2 text-sm font-semibold text-slate-700">{title}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function ProductFormModal({ product, categories, units, defaultTax, onClose, onSaved, onRefreshLists, onImageChanged }) {
  const isEdit = Boolean(product);
  const initialForm = getInitialForm(product, defaultTax);

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isService = form.itemType === "SERVICE";
  const isDirty = Object.keys(initialForm).some((key) => form[key] !== initialForm[key]);

  // Edit mode: the product's details, to know if it has units. Add mode loads nothing.
  // While they load, the primary unit can't be changed yet. If they fail, the Select stays usable
  // (the backend still refuses a locked change on save, with an Arabic error).
  const {
    data: details,
    loading: detailsLoading,
    refresh: refreshDetails,
  } = useLoadData(async () => (isEdit ? getProduct(product.id) : null));
  const primaryUnitLocked = (details?.units?.length ?? 0) > 0;
  const primaryUnitName = details?.primaryItemUnit?.name ?? product?.primaryItemUnit?.name ?? "-";

  const categoryOptions = categories.map((category) => ({ value: category.id, label: category.name }));
  const unitOptions = units.map((unit) => ({ value: unit.id, label: unit.name }));

  // An image was uploaded / changed / deleted: read the product again (the new image.updatedAt) + the list.
  function handleImageChanged() {
    refreshDetails();
    onImageChanged?.();
  }

  // Works for text inputs, Selects and the checkbox.
  function handleChange(event) {
    const { name, type, value, checked } = event.target;
    const changes = { [name]: type === "checkbox" ? checked : value };
    // Changing the type unchecks the expiry box (SERVICE: disabled; STOCK: the user ticks it if needed).
    if (name === "itemType") changes.hasExpiryDate = false;
    setForm({ ...form, ...changes });
    setFieldErrors({ ...fieldErrors, [name]: "" });
  }

  function validate() {
    const errors = validateProductForm(form);
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!validate()) return;

    setSaving(true);
    try {
      if (isEdit) {
        await updateProduct(product.id, form);
      } else {
        await createProduct(form);
      }
      onSaved(isEdit ? "تم تعديل الصنف بنجاح" : "تمت إضافة الصنف بنجاح");
    } catch (err) {
      // A barcode of another product's unit (or a unit's barcode): under the field, with where it is used.
      const place = getBarcodeConflictPlace(err);
      if (place) {
        setFieldErrors({ ...fieldErrors, barcode: <>{BARCODE_USED_TEXT} <bdi>{place}</bdi></> });
        setSaving(false);
        return;
      }
      // The warranty, the tax rate or an ETA field: under the field.
      const fieldError = getFieldServerError(err, form);
      if (fieldError) {
        setFieldErrors({ ...fieldErrors, [fieldError.field]: fieldError.message });
        setSaving(false);
        return;
      }
      // Keep the typed data so the user can fix it and try again.
      setError(getErrorMessage(err));
      // The chosen category / unit was deleted meanwhile: clear that choice and reload the lists,
      // so the deleted one disappears from the Select.
      const { code, field } = err.response?.data || {};
      if (code === "DOES_NOT_EXIST" && (field === "categoryId" || field === "primaryItemUnitId")) {
        setForm({ ...form, [field]: "" });
        onRefreshLists();
      }
      setSaving(false);
    }
  }

  // Shared props of the 4 number inputs (typed left-to-right, decimal keyboard on tablets).
  function numberInputProps(name) {
    return {
      name,
      inputMode: "decimal",
      dir: "ltr",
      value: form[name],
      onChange: handleChange,
      error: fieldErrors[name],
    };
  }

  return (
    <Modal
      open
      size="lg"
      title={isEdit ? "تعديل الصنف" : "إضافة صنف"}
      onClose={onClose}
      dirty={isDirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          حفظ
        </Button>
      }
    >
      {error && (
        <Alert type="error" className="mb-4">
          {error}
        </Alert>
      )}

      {isEdit ? (
        <div className="mb-6">
          <ProductImageField product={details ?? product} onChanged={handleImageChanged} disabled={saving} />
        </div>
      ) : (
        <p className="mb-4 text-xs text-slate-500">صورة الصنف تقدر تضيفها بعد الحفظ، من «تعديل» في صف الصنف.</p>
      )}

      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-6">
        <FormSection title="البيانات الأساسية">
          {isEdit && <Input label="الكود" value={product.code} readOnly className="sm:col-span-2" />}
          <Input
            label="الاسم"
            name="name"
            value={form.name}
            onChange={handleChange}
            error={fieldErrors.name}
            required
            autoFocus
          />
          <Input
            label="الباركود"
            name="barcode"
            dir="ltr"
            value={form.barcode}
            onChange={handleChange}
            error={fieldErrors.barcode}
          />
          <Select
            label="التصنيف"
            name="categoryId"
            value={form.categoryId}
            onChange={handleChange}
            options={categoryOptions}
            placeholder="اختر التصنيف"
            error={fieldErrors.categoryId}
            required
          />
          {primaryUnitLocked ? (
            <div>
              <Input label="الوحدة الأساسية" value={primaryUnitName} readOnly required />
              <p className="mt-1 text-xs text-slate-500">{PRIMARY_UNIT_LOCKED}</p>
            </div>
          ) : (
            <Select
              label="الوحدة الأساسية"
              name="primaryItemUnitId"
              value={form.primaryItemUnitId}
              onChange={handleChange}
              options={unitOptions}
              placeholder="اختر الوحدة"
              error={fieldErrors.primaryItemUnitId}
              readOnly={isEdit && detailsLoading}
              required
            />
          )}
          <Select
            label="نوع الصنف"
            name="itemType"
            value={form.itemType}
            onChange={handleChange}
            options={ITEM_TYPES}
          />
          {/* Only one costing method exists for now; it is never sent (server default). */}
          <Input label="طريقة حساب التكلفة" value="متوسط التكلفة المرجح" readOnly />
        </FormSection>

        <FormSection title="الأسعار والضريبة">
          <Input label="سعر التجزئة" required {...numberInputProps("retailPrice")} />
          <Input label="سعر الجملة" required {...numberInputProps("wholesalePrice")} />
          <Input label="سعر جملة الجملة" required {...numberInputProps("bulkWholesalePrice")} />
          {hasUnusualPriceOrder(form) && (
            <Alert type="warning" className="sm:col-span-2">
              تنبيه: المعتاد أن يكون سعر التجزئة ≥ سعر الجملة ≥ سعر جملة الجملة. راجع الأسعار قبل الحفظ.
            </Alert>
          )}
          <ProductTaxField value={form.taxPercent} onChange={handleChange} error={fieldErrors.taxPercent} />
        </FormSection>

        <FormSection title="المخزون">
          <Input label="حد إعادة الطلب" {...numberInputProps("reorderLimit")} />
          <div className="self-end">
            <label
              className={`flex items-center gap-2 py-2 text-sm font-medium ${isService ? "text-slate-400" : "text-slate-700"}`}
            >
              <input
                type="checkbox"
                name="hasExpiryDate"
                checked={form.hasExpiryDate}
                onChange={handleChange}
                disabled={isService}
                aria-describedby={isService ? "service-no-expiry-hint" : undefined}
                className="h-4 w-4 rounded border-slate-300 accent-primary focus-visible:ring-2 focus-visible:ring-primary/40"
              />
              للصنف تاريخ صلاحية
            </label>
            {isService && (
              <p id="service-no-expiry-hint" className="text-xs text-slate-500">
                {SERVICE_NO_EXPIRY}
              </p>
            )}
          </div>
        </FormSection>

        {/* Week 8 (FRONTEND_WEEK8_READ_FIRST 0.4): optional, counted from the date of the sales invoice. */}
        <FormSection title="الضمان">
          <div>
            <Input
              label="مدة الضمان (شهور)"
              name="warrantyMonths"
              inputMode="numeric"
              dir="ltr"
              value={form.warrantyMonths}
              onChange={handleChange}
              error={fieldErrors.warrantyMonths}
              placeholder="مثلًا 12"
            />
            {!fieldErrors.warrantyMonths && (
              <p className="mt-1 text-xs text-slate-500">من 0 لـ 120 شهر، بتتحسب من تاريخ فاتورة البيع. سيبها فاضية لو الصنف مالوش ضمان</p>
            )}
          </div>
        </FormSection>

        <ProductEtaFields form={form} initialForm={initialForm} fieldErrors={fieldErrors} onChange={handleChange} />
      </form>
    </Modal>
  );
}

export default ProductFormModal;
