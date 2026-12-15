// «تعديل الضريبة» (Week 9, FRONTEND_WEEK9_READ_FIRST PART 1 B, products.txt 7; products.manage only): ONE rate for
// many products, in two steps inside ONE modal (never a modal on a modal):
//   1. the form: «التعديل على» (RadioCards) «أصناف مختارة» (TaxProductPicker, 1 – 500) | «تصنيف كامل» (a Select;
//      its active products only) + «النسبة %»; «متابعة» checks it in the browser first (plain bulkTax.js).
//   2. the confirm view: what, how many, which rate → «تعديل الضريبة» = PATCH /products/tax-percent with EXACTLY
//      one of productIds / categoryId. «رجوع» (a footer button: going back loses nothing, so it never asks) goes back
//      to the form; X / Escape still ask before closing when something was chosen / typed.
// All or nothing (said in the modal). A refusal → back to the form, the error under its field (a missing product /
// category → the page reloads its lists). Success → onDone(message): the page closes it, shows it, refreshes the list.
// Usage: {bulkOpen && <BulkTaxModal products={products} categories={categories} onClose={…} onDone={…} onRefreshLists={refresh} />}
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import RadioCards from "../../../components/ui/RadioCards";
import Select from "../../../components/ui/Select";
import { formatCount } from "../../../utils/format";
import { ALL_OR_NOTHING, MODES, bulkTaxError, confirmText, successText, validateBulkTax } from "../bulkTax";
import { updateProductsTax } from "../productsApi";
import TaxProductPicker from "./TaxProductPicker";

const FORM_ID = "bulk-tax-form";

function BulkTaxModal({ products, categories, onClose, onDone, onRefreshLists }) {
  const [mode, setMode] = useState("products");
  const [selected, setSelected] = useState([]);
  const [categoryId, setCategoryId] = useState("");
  const [rate, setRate] = useState("");
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  // A chosen product deleted meanwhile (the list was refreshed) is no longer chosen.
  const productIds = new Set(products.map((product) => product.id));
  const chosen = selected.filter((id) => productIds.has(id));
  const category = categories.find((item) => item.id === categoryId);
  const categoryCount = products.filter((product) => product.categoryId === categoryId).length;
  const count = mode === "products" ? chosen.length : categoryCount;
  const dirty = chosen.length > 0 || categoryId !== "" || rate.trim() !== "";

  function clearError(key) {
    setErrors({ ...errors, [key]: "" });
    setTopError("");
  }

  function handleContinue(event) {
    event.preventDefault();
    const found = validateBulkTax({ mode, count, categoryId, rate });
    setErrors(found);
    if (Object.keys(found).length === 0) setConfirming(true);
  }

  async function handleConfirm() {
    setSaving(true);
    setTopError("");
    try {
      const result = await updateProductsTax({ mode, productIds: chosen, categoryId, taxPercent: rate });
      onDone(successText(result?.updated));
    } catch (err) {
      const refused = bulkTaxError(err, rate);
      setConfirming(false);
      setSaving(false);
      if (refused.field) setErrors({ [refused.field]: refused.message });
      else setTopError(refused.message);
      if (refused.field === "categoryId" && refused.refresh) setCategoryId("");
      if (refused.refresh) onRefreshLists();
    }
  }

  const categoryOptions = categories.map((item) => ({ value: item.id, label: item.name }));

  function renderForm() {
    return (
      <form id={FORM_ID} onSubmit={handleContinue} noValidate className="space-y-4">
        <RadioCards
          legend="التعديل على"
          name="bulkTaxMode"
          options={MODES}
          value={mode}
          onChange={(value) => {
            setMode(value);
            setErrors({});
          }}
          required
        />
        {mode === "products" ? (
          <TaxProductPicker
            products={products}
            selected={chosen}
            onChange={(ids) => {
              setSelected(ids);
              clearError("products");
            }}
            error={errors.products}
          />
        ) : (
          <div>
            <Select
              label="التصنيف"
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                clearError("categoryId");
              }}
              options={categoryOptions}
              placeholder="اختر التصنيف"
              error={errors.categoryId}
              required
            />
            {categoryId && !errors.categoryId && (
              <p className="mt-1 text-xs text-slate-500">فيه دلوقتي {formatProducts(categoryCount)} في التصنيف ده</p>
            )}
          </div>
        )}
        <div className="max-w-xs">
          <Input
            label="النسبة %"
            inputMode="decimal"
            dir="ltr"
            value={rate}
            onChange={(event) => {
              setRate(event.target.value);
              clearError("taxPercent");
            }}
            error={errors.taxPercent}
            placeholder="مثلًا 14"
            required
          />
          {!errors.taxPercent && <p className="mt-1 text-xs text-slate-500">0 يعني معفي</p>}
        </div>
      </form>
    );
  }

  function renderConfirm() {
    return (
      <div className="space-y-3 text-sm text-slate-700">
        <p className="text-base font-medium text-slate-900">
          {confirmText({ mode, count, categoryName: category?.name ?? "", rate: rate.trim() })}
        </p>
        <p>المستندات الجديدة بس هي اللي هتاخد النسبة دي.</p>
      </div>
    );
  }

  return (
    <Modal
      open
      size="lg"
      title="تعديل الضريبة"
      onClose={onClose}
      dirty={dirty}
      cancelLabel={confirming ? undefined : "إلغاء"}
      closeDisabled={saving}
      footer={
        confirming ? (
          <>
            <Button onClick={handleConfirm} loading={saving}>
              تعديل الضريبة
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={saving}>
              رجوع
            </Button>
          </>
        ) : (
          <Button type="submit" form={FORM_ID}>
            متابعة
          </Button>
        )
      }
    >
      <Alert type="warning" role="note" className="mb-4">
        {ALL_OR_NOTHING}
      </Alert>
      {topError && (
        <Alert type="error" className="mb-4">
          {topError}
        </Alert>
      )}
      {confirming ? renderConfirm() : renderForm()}
    </Modal>
  );
}

// "3 أصناف" · "12 صنف".
function formatProducts(count) {
  return formatCount(count, "صنف", "أصناف");
}

export default BulkTaxModal;
