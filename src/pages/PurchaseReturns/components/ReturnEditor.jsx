// The purchase return form (new + edit) as a full page: header card, the lines, the totals (+ the refund), a sticky
// save bar. Rendered by PurchaseReturnForm once its data is loaded, so the form state starts from it.
// Same pattern as the invoice form (pages/PurchaseInvoices/components/InvoiceEditor), with two kinds:
// - LINKED (من فاتورة شراء): components/InvoiceReturnLines shows one row per line of the chosen invoice; the totals
//   preview uses the invoice's discount SHARE and tax % (read only, "من الفاتورة").
// - NOT LINKED (بدون فاتورة): LinesTable without the line discount column + the header discount / tax like an invoice.
// - Both: the warehouse stock under each product ("المتاح في المخزن", amber when this return needs more: a warning);
//   المبلغ المسترد نقدًا in the totals.
// What loads while the form is filled (the invoice + returnable, the invoice picker, the stock): ../useReturnFormData.
// A linked return whose invoice is no longer POSTED (cancelled / deleted meanwhile): amber alert, حفظ disabled
// (leaving still asks about unsaved changes).
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import LinesTable from "../../../components/documents/LinesTable";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import SectionCard from "../../../components/documents/SectionCard";
import StockHint from "../../../components/documents/StockHint";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useProductUnits from "../../../hooks/useProductUnits";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { clearChangedLineMarks, filledLineIndexes } from "../../../utils/documentLines";
import { autoWarehouseId, getDefaultCurrency } from "../../../utils/documents";
import { getErrorMessage, getLineError } from "../../../utils/errors";
import { createPurchaseReturn, getProductUnits, updatePurchaseReturn } from "../purchaseReturnsApi";
import {
  CLEAR_ON_MISSING,
  FREE_LINE_FIELDS,
  HEADER_FIELDS,
  INVOICE_NOT_POSTED,
  LINKED_ROW_FIELDS,
  getInitialForm,
  getPreview,
  isFormDirty,
  validateForm,
} from "../returnForm";
import { sentLineIds } from "../../../utils/documentReturns";
import useReturnFormData from "../useReturnFormData";
import InvoiceBlockedAlert from "./InvoiceBlockedAlert";
import InvoiceReturnLines from "./InvoiceReturnLines";
import LinkedReturnLines from "./LinkedReturnLines";
import ReturnHeaderFields from "./ReturnHeaderFields";
import ReturnTotals from "./ReturnTotals";

const FORM_ID = "return-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

function ReturnEditor({ ret, lists, initialUnits, linkInvoiceId, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(ret);
  // The kind is fixed on edit and when the invoice came from the link; so is the invoice of a linked one.
  const kindLocked = isEdit || Boolean(linkInvoiceId);
  const productById = new Map(lists.products.map((product) => [product.id, product]));
  const defaultCurrency = getDefaultCurrency(lists.currencies);

  const [initialForm] = useState(() => getInitialForm(ret, lists, linkInvoiceId));
  const [form, setForm] = useState(initialForm);
  const [invalidDates, setInvalidDates] = useState({ returnDate: false });
  const [errors, setErrors] = useState({});
  const [lineErrors, setLineErrors] = useState([]); // not linked: per row
  const [rowErrors, setRowErrors] = useState({}); // linked: per invoice line id
  const [linesError, setLinesError] = useState("");
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [highlightIndex, setHighlightIndex] = useState(null); // not linked
  const [highlightLineId, setHighlightLineId] = useState(null); // linked
  const [saving, setSaving] = useState(false);
  // The units of each product used on a not-linked line (cached).
  const [unitsByProduct, loadUnits] = useProductUnits(initialUnits, getProductUnits);

  const isLinked = form.kind === "linked";
  const invoiceLocked = isLinked && kindLocked;
  const { invoiceLoad, invoice, returnable, invoiceMissing, blocked, picker, stockReady, stockMap, shortProducts } =
    useReturnFormData(form, { invoiceLocked, productById, unitsByProduct });

  const dirty = isFormDirty(form, initialForm) || invalidDates.returnDate;
  const guard = useUnsavedChanges(dirty);
  const preview = getPreview(form, invoice);
  const cancelTo = isEdit ? `/purchase-returns/${ret.id}` : "/purchase-returns";

  function primaryUnitName(productId) {
    return productById.get(productId)?.primaryItemUnit?.name || "قطعة";
  }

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

  // Another kind (new return only): its own errors and line marks.
  function changeKind(kind) {
    setForm({ ...form, kind });
    setErrors({});
    setLineErrors([]);
    setRowErrors({});
    setLinesError("");
    setTopError("");
    setHighlightIndex(null);
    setHighlightLineId(null);
  }

  // Another invoice → its own lines: the typed quantities are cleared.
  function changeInvoice(purchaseInvoiceId) {
    changeHeader({ purchaseInvoiceId, quantities: {} });
    setRowErrors({});
    setLinesError("");
    setHighlightLineId(null);
  }

  // The picker's supplier: a chosen invoice of another supplier is cleared.
  function changeFilterSupplier(filterSupplierId) {
    const keepInvoice = !filterSupplierId || !invoice || invoice.supplierId === filterSupplierId;
    if (keepInvoice) changeHeader({ filterSupplierId });
    else changeHeader({ filterSupplierId, purchaseInvoiceId: "", quantities: {} });
  }

  function changeBranch(branchId) {
    changeHeader({ branchId, warehouseId: autoWarehouseId(lists.inventories, branchId) });
  }

  // A linked row changed: it loses its error marks.
  function changeRow(lineId, changes) {
    const old = form.quantities[lineId] ?? { quantity: "", notes: "", notesOpen: false };
    setForm({ ...form, quantities: { ...form.quantities, [lineId]: { ...old, ...changes } } });
    if (rowErrors[lineId]) {
      const next = { ...rowErrors };
      delete next[lineId];
      setRowErrors(next);
    }
    if (lineId === highlightLineId) setHighlightLineId(null);
    if (linesError) setLinesError("");
  }

  // A changed not-linked row loses its error marks (utils/documentLines.clearChangedLineMarks).
  function changeLines(lines) {
    const marks = clearChangedLineMarks(form.lines, lines, lineErrors, highlightIndex);
    setLineErrors(marks.lineErrors);
    setHighlightIndex(marks.highlightIndex);
    setForm({ ...form, lines });
    if (linesError) setLinesError("");
  }

  function handleLineError(err, message, code) {
    const lineError = getLineError(err);
    if (isLinked) {
      // "lines.N" = the N-th SENT line = the N-th invoice row with a quantity.
      const lineId = sentLineIds(form, invoice)[lineError.lineIndex];
      if (!lineId) return;
      setHighlightLineId(lineId);
      const field = LINKED_ROW_FIELDS[lineError.field];
      if (field) setRowErrors({ ...rowErrors, [lineId]: { ...rowErrors[lineId], [field]: message } });
      // Another return was posted meanwhile: show what is left now.
      if (code === "QUANTITY_EXCEEDED") invoiceLoad.refresh();
      return;
    }
    // "lines.N" = the N-th SENT line (empty rows are not sent) → its row in the form.
    const index = filledLineIndexes(form.lines)[lineError.lineIndex];
    if (index === undefined) return;
    setHighlightIndex(index);
    const field = FREE_LINE_FIELDS[lineError.field];
    if (field) {
      const next = [...lineErrors];
      next[index] = { ...next[index], [field]: message };
      setLineErrors(next);
    }
    if (code === "DOES_NOT_EXIST") onRefreshLists();
  }

  function handleSaveError(err) {
    const message = getErrorMessage(err);
    setTopError(message);
    const { code, field } = err.response?.data || {};
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    if (getLineError(err)) {
      handleLineError(err, message, code);
      return;
    }
    if (field === "lines") {
      setLinesError(message);
      return;
    }
    // The invoice was cancelled / deleted meanwhile: load it again → the "no longer posted" alert.
    if (field === "purchaseInvoiceId") {
      invoiceLoad.refresh();
      return;
    }
    const headerField = HEADER_FIELDS[field];
    if (headerField) setErrors({ ...errors, [headerField]: message });
    if (!isLinked && code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (blocked) return;
    setTopError("");
    setStatusBlocked(false);
    setHighlightIndex(null);
    setHighlightLineId(null);

    const result = validateForm(form, invalidDates, { invoice, returnable });
    setErrors(result.errors);
    setLineErrors(result.lineErrors);
    setRowErrors(result.rowErrors);
    setLinesError(result.linesError);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    const invoiceLineIds = isLinked ? invoice.lines.map((line) => line.id) : [];
    try {
      const saved = isEdit
        ? await updatePurchaseReturn(ret.id, form, invoiceLineIds)
        : await createPurchaseReturn(form, invoiceLineIds);
      const successMessage = isEdit ? "تم حفظ التعديلات" : `تم إنشاء مرتجع الشراء ${saved.code}`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`/purchase-returns/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  // ─── Rendering ─────────────────────────────────────────────────────────────────────────────────────────

  function stockHintFor(productId, itemType) {
    return (
      <StockHint
        itemType={itemType}
        stock={stockMap.get(productId)}
        stockReady={stockReady}
        unitName={primaryUnitName(productId)}
        short={shortProducts.has(productId)}
      />
    );
  }

  function renderFreeLines() {
    return (
      <LinesTable
        lines={form.lines}
        onChange={changeLines}
        products={lists.products}
        unitsByProduct={unitsByProduct}
        onLoadUnits={loadUnits}
        errors={lineErrors}
        highlightIndex={highlightIndex}
        priceLabel="سعر الوحدة"
        showDiscount={false}
        showBaseQuantity
        renderLineDetails={(line) =>
          line.productId ? stockHintFor(line.productId, productById.get(line.productId)?.itemType) : null
        }
        disabled={saving}
      />
    );
  }

  const saveTitle = blocked ? (isEdit ? INVOICE_NOT_POSTED : "اختر فاتورة شراء مُرحّلة") : undefined;

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked && isEdit ? `/purchase-returns/${ret.id}` : null} />
      {blocked && (
        <InvoiceBlockedAlert
          isEdit={isEdit}
          invoiceId={form.purchaseInvoiceId}
          invoice={invoice}
          invoiceMissing={invoiceMissing}
        />
      )}

      <ReturnHeaderFields
        form={form}
        errors={errors}
        lists={lists}
        ret={ret}
        kindLocked={kindLocked}
        invoiceLocked={invoiceLocked}
        invoice={invoice}
        pickerInvoices={picker.invoices}
        pickerLoading={picker.loading}
        disabled={saving}
        onChange={changeHeader}
        onDateChange={changeDate}
        onKindChange={changeKind}
        onFilterSupplierChange={changeFilterSupplier}
        onInvoiceChange={changeInvoice}
        onBranchChange={changeBranch}
      />
      {picker.error && (
        <Alert type="error" className="mb-4">
          تعذر تحميل فواتير الشراء: {picker.error}
        </Alert>
      )}

      <SectionCard title="البنود">
        {linesError && (
          <Alert type="error" className="mb-3">
            {linesError}
          </Alert>
        )}
        {isLinked ? (
          <LinkedReturnLines
            invoiceId={form.purchaseInvoiceId}
            invoiceLoad={invoiceLoad}
            invoice={invoice}
            returnable={returnable}
            retId={ret?.id}
          >
            <InvoiceReturnLines
              invoice={invoice}
              returnable={returnable}
              quantities={form.quantities}
              onChange={changeRow}
              lineTotals={preview.lineTotals}
              errors={rowErrors}
              highlightLineId={highlightLineId}
              primaryUnitName={primaryUnitName}
              renderStockHint={(line) => stockHintFor(line.productId, line.product?.itemType)}
              disabled={saving || blocked}
            />
          </LinkedReturnLines>
        ) : (
          renderFreeLines()
        )}
      </SectionCard>

      <ReturnTotals
        form={form}
        errors={errors}
        preview={preview}
        invoice={invoice}
        defaultCurrency={defaultCurrency}
        saving={saving}
        blocked={blocked}
        onChange={changeHeader}
      />

      <FormSaveBar
        saving={saving}
        onCancel={() => navigate(cancelTo)}
        saveDisabled={isLinked && invoiceLoad.loading && Boolean(form.purchaseInvoiceId)}
        blockedTitle={saveTitle}
      />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default ReturnEditor;
