// The sales quotation form (new + edit) as a full page: header card, the lines, the totals, a sticky save bar.
// Rendered by SalesQuotationForm once its data is loaded, so the form state starts from it directly.
//
// - فئة السعر (priceLevel, screen only, default جملة on new AND edit): a chosen product / unit fills an EMPTY
//   price with the level's suggestion (utils/salesPrices.js); a typed price is never overwritten. Another level refills
//   only the auto-filled prices. Saved lines start as typed (priceAuto false).
// - Unsaved changes: a Sidebar link / back button asks first (hooks/useUnsavedChanges); a successful save
//   leaves without asking → the details page with a success message (router state).
// - The live totals are a PREVIEW (quotationForm.getPreview); the details page shows the server's totals.
// - Server errors: the Arabic message on top; a line error ("lines.N.<field>") highlights that row and shows
//   the message under the field. DOES_NOT_EXIST on a dropdown → that choice is cleared and the lists refresh.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import LinesTable from "../../../components/documents/LinesTable";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import SectionCard from "../../../components/documents/SectionCard";
import TotalsBox from "../../../components/documents/TotalsBox";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useProductUnits from "../../../hooks/useProductUnits";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { clearChangedLineMarks, filledLineIndexes } from "../../../utils/documentLines";
import { getErrorMessage, getLineError } from "../../../utils/errors";
import { createSalesQuotation, getProductByBarcode, getProductUnits, updateSalesQuotation } from "../salesQuotationsApi";
import {
  CLEAR_ON_MISSING,
  HEADER_FIELDS,
  LINE_FIELDS,
  getInitialForm,
  getPreview,
  isFormDirty,
  validateForm,
} from "../quotationForm";
import { DEFAULT_PRICE_LEVEL, applyPriceSuggestions, refillAutoPrices, withScannedUnit } from "../../../utils/salesPrices";
import QuotationHeaderFields from "./QuotationHeaderFields";

const FORM_ID = "quotation-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

function QuotationEditor({ quotation, lists, initialUnits, defaultTax, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(quotation);

  const [initialForm] = useState(() => getInitialForm(quotation, lists.branches, defaultTax));
  const [form, setForm] = useState(initialForm);
  const [invalidDates, setInvalidDates] = useState({ quotationDate: false, validUntil: false });
  const [errors, setErrors] = useState({});
  const [lineErrors, setLineErrors] = useState([]);
  const [linesError, setLinesError] = useState("");
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [highlightIndex, setHighlightIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [unitsByProduct, loadUnits] = useProductUnits(initialUnits, getProductUnits);
  const [priceLevel, setPriceLevel] = useState(DEFAULT_PRICE_LEVEL);

  const dirty = isFormDirty(form, initialForm) || invalidDates.quotationDate || invalidDates.validUntil;
  const guard = useUnsavedChanges(dirty);
  const preview = getPreview(form);
  const cancelTo = isEdit ? `/sales-quotations/${quotation.id}` : "/sales-quotations";

  function changeHeader(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setErrors(cleared);
  }

  function changeDate(name, value, { invalid }) {
    changeHeader({ [name]: value });
    setInvalidDates({ ...invalidDates, [name]: invalid });
  }

  // A new product / unit gets the suggested price (only an empty or auto-filled one).
  // A changed row loses its error marks. Adding / removing a row moves the rows: all marks go.
  // scan = a barcode scan's data (LinesTable): a scanned unit's price is known before its units load.
  function changeLines(changed, scan) {
    const units = withScannedUnit(unitsByProduct, scan);
    const context = { products: lists.products, unitsByProduct: units, level: priceLevel };
    const lines = applyPriceSuggestions(form.lines, changed, context);
    const marks = clearChangedLineMarks(form.lines, lines, lineErrors, highlightIndex);
    setLineErrors(marks.lineErrors);
    setHighlightIndex(marks.highlightIndex);
    setForm({ ...form, lines });
    if (linesError) setLinesError("");
  }

  // Another فئة السعر: the auto-filled prices follow it; the typed ones stay.
  function changePriceLevel(level) {
    setPriceLevel(level);
    const lines = refillAutoPrices(form.lines, { products: lists.products, unitsByProduct, level });
    const marks = clearChangedLineMarks(form.lines, lines, lineErrors, highlightIndex);
    setLineErrors(marks.lineErrors);
    setHighlightIndex(marks.highlightIndex);
    setForm({ ...form, lines });
  }

  function handleSaveError(err) {
    const message = getErrorMessage(err);
    setTopError(message);
    const { code, field } = err.response?.data || {};
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }

    const lineError = getLineError(err);
    if (lineError) {
      // "lines.N" = the N-th SENT line (empty rows are not sent) → its row in the form.
      const index = filledLineIndexes(form.lines)[lineError.lineIndex];
      if (index === undefined) return;
      setHighlightIndex(index);
      const lineField = LINE_FIELDS[lineError.field];
      if (lineField) {
        const next = [...lineErrors];
        next[index] = { ...next[index], [lineField]: message };
        setLineErrors(next);
      }
      // A product deleted meanwhile: refresh the lists (it then shows as "(محذوف)").
      if (code === "DOES_NOT_EXIST") onRefreshLists();
      return;
    }

    if (field === "lines") {
      setLinesError(message);
      return;
    }
    const headerField = HEADER_FIELDS[field];
    if (headerField) setErrors({ ...errors, [headerField]: message });
    if (code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    setStatusBlocked(false);
    setHighlightIndex(null);

    const result = validateForm(form, invalidDates);
    setErrors(result.errors);
    setLineErrors(result.lineErrors);
    setLinesError(result.linesError);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    try {
      const saved = isEdit ? await updateSalesQuotation(quotation.id, form) : await createSalesQuotation(form);
      const successMessage = isEdit ? "تم حفظ التعديلات" : `تم إنشاء عرض السعر ${saved.code}`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`/sales-quotations/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked && isEdit ? `/sales-quotations/${quotation.id}` : null} />

      <QuotationHeaderFields
        form={form}
        errors={errors}
        lists={lists}
        quotation={quotation}
        priceLevel={priceLevel}
        disabled={saving}
        onChange={changeHeader}
        onDateChange={changeDate}
        onPriceLevelChange={changePriceLevel}
      />

      <SectionCard title="البنود">
        {linesError && (
          <Alert type="error" className="mb-3">
            {linesError}
          </Alert>
        )}
        <LinesTable
          lines={form.lines}
          onChange={changeLines}
          products={lists.products}
          unitsByProduct={unitsByProduct}
          onLoadUnits={loadUnits}
          errors={lineErrors}
          highlightIndex={highlightIndex}
          priceLabel="سعر البيع"
          barcodeLookup={getProductByBarcode}
          disabled={saving}
        />
      </SectionCard>

      <TotalsBox
        subTotal={preview.subTotal}
        discountValue={preview.discountValue}
        taxValue={preview.taxValue}
        netTotal={preview.netTotal}
        editor={{
          discountType: form.discountType,
          discount: form.discount,
          tax: form.tax,
          errors: { discount: errors.discount, tax: errors.tax },
          disabled: saving,
          onDiscountTypeChange: (discountType) => changeHeader({ discountType, discount: "0" }),
          onDiscountChange: (discount) => changeHeader({ discount }),
          onTaxChange: (tax) => changeHeader({ tax }),
        }}
      />

      <FormSaveBar saving={saving} onCancel={() => navigate(cancelTo)} />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default QuotationEditor;
