// The sales return form (new + edit) as a full page: header card, the invoice's lines, the totals (+ the refund), a
// sticky save bar. Rendered by SalesReturnForm once its data is loaded, so the form state starts from it.
// A copy of the LINKED purchase return form (pages/PurchaseReturns/components/ReturnEditor) without the kinds:
// - components/InvoiceReturnLines shows one row per line of the chosen invoice; the totals preview uses the invoice's
//   discount SHARE and the invoice lines' rates (read only, "من الفاتورة"; Week 9); المبلغ المردود للعميل in the totals.
// - No stock hint: the goods come back IN.
// What loads while the form is filled (the invoice + returnable, the invoice picker): ../useReturnFormData.
// An invoice that is no longer POSTED (cancelled / deleted meanwhile): amber alert, حفظ disabled (leaving still asks
// about unsaved changes).
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import SectionCard from "../../../components/documents/SectionCard";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { getDefaultCurrency } from "../../../utils/documents";
import { sentLineIds } from "../../../utils/documentReturns";
import { getErrorMessage, getLineError } from "../../../utils/errors";
import { createSalesReturn, updateSalesReturn } from "../salesReturnsApi";
import {
  HEADER_FIELDS,
  INVOICE_NOT_POSTED,
  ROW_FIELDS,
  getInitialForm,
  getPreview,
  isFormDirty,
  validateForm,
} from "../returnForm";
import useReturnFormData from "../useReturnFormData";
import InvoiceBlockedAlert from "./InvoiceBlockedAlert";
import InvoiceReturnLines from "./InvoiceReturnLines";
import LinkedReturnLines from "./LinkedReturnLines";
import ReturnHeaderFields from "./ReturnHeaderFields";
import ReturnTotals from "./ReturnTotals";

const FORM_ID = "return-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

function ReturnEditor({ ret, lists, linkInvoiceId }) {
  const navigate = useNavigate();
  const isEdit = Boolean(ret);
  // The invoice is fixed on edit and when it came from the link.
  const invoiceLocked = isEdit || Boolean(linkInvoiceId);
  const productById = new Map(lists.products.map((product) => [product.id, product]));
  const defaultCurrency = getDefaultCurrency(lists.currencies);

  const [initialForm] = useState(() => getInitialForm(ret, linkInvoiceId));
  const [form, setForm] = useState(initialForm);
  const [invalidDates, setInvalidDates] = useState({ returnDate: false });
  const [errors, setErrors] = useState({});
  const [rowErrors, setRowErrors] = useState({}); // per invoice line id
  const [linesError, setLinesError] = useState("");
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [highlightLineId, setHighlightLineId] = useState(null);
  const [saving, setSaving] = useState(false);

  const { invoiceLoad, invoice, returnable, invoiceMissing, blocked, picker } = useReturnFormData(form, invoiceLocked);

  const dirty = isFormDirty(form, initialForm) || invalidDates.returnDate;
  const guard = useUnsavedChanges(dirty);
  const preview = getPreview(form, invoice);
  const cancelTo = isEdit ? `/sales-returns/${ret.id}` : "/sales-returns";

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

  // Another invoice → its own lines: the typed quantities are cleared.
  function changeInvoice(salesInvoiceId) {
    changeHeader({ salesInvoiceId, quantities: {} });
    setRowErrors({});
    setLinesError("");
    setHighlightLineId(null);
  }

  // The picker's customer: a chosen invoice of another customer is cleared.
  function changeFilterCustomer(filterCustomerId) {
    const keepInvoice = !filterCustomerId || !invoice || invoice.customerId === filterCustomerId;
    if (keepInvoice) changeHeader({ filterCustomerId });
    else changeHeader({ filterCustomerId, salesInvoiceId: "", quantities: {} });
  }

  // A row changed: it loses its error marks.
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

  // "lines.N" = the N-th SENT line = the N-th invoice row with a quantity.
  function handleLineError(err, message, code) {
    const lineError = getLineError(err);
    const lineId = sentLineIds(form, invoice)[lineError.lineIndex];
    if (!lineId) return;
    setHighlightLineId(lineId);
    const field = ROW_FIELDS[lineError.field];
    if (field) setRowErrors({ ...rowErrors, [lineId]: { ...rowErrors[lineId], [field]: message } });
    // Another return was posted meanwhile: show what is left now.
    if (code === "QUANTITY_EXCEEDED") invoiceLoad.refresh();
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
    if (field === "salesInvoiceId") {
      invoiceLoad.refresh();
      return;
    }
    const headerField = HEADER_FIELDS[field];
    if (headerField) setErrors({ ...errors, [headerField]: message });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (blocked) return;
    setTopError("");
    setStatusBlocked(false);
    setHighlightLineId(null);

    const result = validateForm(form, invalidDates, { invoice, returnable });
    setErrors(result.errors);
    setRowErrors(result.rowErrors);
    setLinesError(result.linesError);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    const invoiceLineIds = invoice.lines.map((line) => line.id);
    try {
      const saved = isEdit
        ? await updateSalesReturn(ret.id, form, invoiceLineIds)
        : await createSalesReturn(form, invoiceLineIds);
      const successMessage = isEdit ? "تم حفظ التعديلات" : `تم إنشاء مرتجع البيع ${saved.code}`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`/sales-returns/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  const saveTitle = blocked ? (isEdit ? INVOICE_NOT_POSTED : "اختر فاتورة بيع مُرحّلة") : undefined;

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked && isEdit ? `/sales-returns/${ret.id}` : null} />
      {blocked && (
        <InvoiceBlockedAlert
          isEdit={isEdit}
          invoiceId={form.salesInvoiceId}
          invoice={invoice}
          invoiceMissing={invoiceMissing}
        />
      )}

      <ReturnHeaderFields
        form={form}
        errors={errors}
        customers={lists.customers}
        ret={ret}
        invoiceLocked={invoiceLocked}
        invoice={invoice}
        pickerInvoices={picker.invoices}
        pickerLoading={picker.loading}
        disabled={saving}
        onChange={changeHeader}
        onDateChange={changeDate}
        onFilterCustomerChange={changeFilterCustomer}
        onInvoiceChange={changeInvoice}
      />
      {picker.error && (
        <Alert type="error" className="mb-4">
          تعذر تحميل فواتير البيع: {picker.error}
        </Alert>
      )}

      <SectionCard title="البنود">
        {linesError && (
          <Alert type="error" className="mb-3">
            {linesError}
          </Alert>
        )}
        <LinkedReturnLines
          invoiceId={form.salesInvoiceId}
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
            disabled={saving || blocked}
          />
        </LinkedReturnLines>
      </SectionCard>

      <ReturnTotals
        form={form}
        errors={errors}
        preview={preview}
        invoice={invoice}
        defaultCurrency={defaultCurrency}
        vanWarehouseIds={lists.vanWarehouseIds}
        saving={saving}
        blocked={blocked}
        onChange={changeHeader}
      />

      <FormSaveBar
        saving={saving}
        onCancel={() => navigate(cancelTo)}
        saveDisabled={invoiceLoad.loading && Boolean(form.salesInvoiceId)}
        blockedTitle={saveTitle}
      />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default ReturnEditor;
