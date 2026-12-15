// The purchase return form (new + edit) as a full page: header card, the lines, the totals (+ the refund), a sticky
// save bar. Rendered by PurchaseReturnForm once its data is loaded, so the form state starts from it.
// Same pattern as the invoice form (pages/PurchaseInvoices/components/InvoiceEditor), with two kinds:
// - LINKED (من فاتورة شراء): components/InvoiceReturnLines shows one row per line of the chosen invoice; the totals
//   preview uses the invoice's discount SHARE and the invoice lines' rates (read only, "من الفاتورة"; Week 9).
// - NOT LINKED (بدون فاتورة): LinesTable without the line discount column, a «الضريبة %» per line (Week 9) + the
//   header discount like an invoice.
// - Both: the warehouse stock under each product ("المتاح في المخزن", amber when this return needs more: a warning);
//   المبلغ المسترد نقدًا in the totals.
// What loads while the form is filled (the invoice + returnable, the invoice picker, the stock): ../useReturnFormData.
// The save + its error marks: ../useReturnSave.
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
import { clearChangedLineMarks } from "../../../utils/documentLines";
import { autoWarehouseId, getDefaultCurrency } from "../../../utils/documents";
import { getProductUnits } from "../purchaseReturnsApi";
import { INVOICE_NOT_POSTED, getInitialForm, getPreview, isFormDirty } from "../returnForm";
import useReturnFormData from "../useReturnFormData";
import useReturnSave from "../useReturnSave";
import InvoiceBlockedAlert from "./InvoiceBlockedAlert";
import InvoiceReturnLines from "./InvoiceReturnLines";
import LinkedReturnLines from "./LinkedReturnLines";
import ReturnHeaderFields from "./ReturnHeaderFields";
import ReturnTotals from "./ReturnTotals";

const FORM_ID = "return-form";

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
  // The units of each product used on a not-linked line (cached).
  const [unitsByProduct, loadUnits] = useProductUnits(initialUnits, getProductUnits);

  const isLinked = form.kind === "linked";
  const invoiceLocked = isLinked && kindLocked;
  const { invoiceLoad, invoice, returnable, invoiceMissing, blocked, picker, stockReady, stockMap, shortProducts } =
    useReturnFormData(form, { invoiceLocked, productById, unitsByProduct });

  const dirty = isFormDirty(form, initialForm) || invalidDates.returnDate;
  const guard = useUnsavedChanges(dirty);
  const {
    saving,
    handleSubmit,
    errors,
    setErrors,
    lineErrors,
    setLineErrors,
    rowErrors,
    setRowErrors,
    linesError,
    setLinesError,
    topError,
    setTopError,
    statusBlocked,
    highlightIndex,
    setHighlightIndex,
    highlightLineId,
    setHighlightLineId,
  } = useReturnSave({ ret, form, setForm, invalidDates, invoice, returnable, invoiceLoad, blocked, guard, onRefreshLists });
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
        showTax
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
