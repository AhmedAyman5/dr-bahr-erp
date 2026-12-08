// The purchase invoice form (new + edit) as a full page: header card, the lines, the totals (+ paid / remaining),
// a sticky save bar. Rendered by PurchaseInvoiceForm once its data is loaded, so the form state starts from it.
// Same pattern as the quotation form (pages/PurchaseQuotations/components/QuotationEditor), plus:
// - payment type (نقدي / آجل) → the paid / remaining rows of the totals; آجل also has a due date;
// - currency + exchange rate (another currency than the default one);
// - expiry date / batch number under the product of each line (components/LineExpiryFields);
// - the duplicate supplier bill check (../useDuplicateBill): an amber warning under رقم فاتورة المورد (never blocks
//   saving). Saving with a number that was not checked yet checks first: a duplicate then asks "حفظ على أي حال".
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import LinesTable from "../../../components/documents/LinesTable";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import SectionCard from "../../../components/documents/SectionCard";
import TotalsBox from "../../../components/documents/TotalsBox";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useProductUnits from "../../../hooks/useProductUnits";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { clearChangedLineMarks, filledLineIndexes } from "../../../utils/documentLines";
import { autoWarehouseId, getDefaultCurrency } from "../../../utils/documents";
import { getErrorMessage, getLineError } from "../../../utils/errors";
import { createPurchaseInvoice, getProductByBarcode, getProductUnits, updatePurchaseInvoice } from "../purchaseInvoicesApi";
import {
  CLEAR_ON_MISSING,
  HEADER_FIELDS,
  LINE_FIELDS,
  getInitialForm,
  getPaymentRows,
  getPreview,
  isFormDirty,
  showsBatchInput,
  validateForm,
} from "../invoiceForm";
import useDuplicateBill from "../useDuplicateBill";
import InvoiceHeaderFields from "./InvoiceHeaderFields";
import LineExpiryFields from "./LineExpiryFields";

const FORM_ID = "invoice-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

function InvoiceEditor({ invoice, lists, initialUnits, defaultTax, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(invoice);
  const defaultCurrency = getDefaultCurrency(lists.currencies);
  const productById = new Map(lists.products.map((product) => [product.id, product]));

  const [initialForm] = useState(() => getInitialForm(invoice, lists, defaultTax));
  const [form, setForm] = useState(initialForm);
  const [invalidDates, setInvalidDates] = useState({ invoiceDate: false, dueDate: false });
  const [errors, setErrors] = useState({});
  const [lineErrors, setLineErrors] = useState([]);
  const [linesError, setLinesError] = useState("");
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [highlightIndex, setHighlightIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [unitsByProduct, loadUnits] = useProductUnits(initialUnits, getProductUnits);
  const bill = useDuplicateBill(form, invoice?.id);
  const [duplicateToConfirm, setDuplicateToConfirm] = useState(null);

  const dirty =
    isFormDirty(form, initialForm) ||
    invalidDates.invoiceDate ||
    (form.paymentType === "CREDIT" && invalidDates.dueDate);
  const guard = useUnsavedChanges(dirty);
  const preview = getPreview(form);
  const cancelTo = isEdit ? `/purchase-invoices/${invoice.id}` : "/purchase-invoices";
  const currency = lists.currencies.find((item) => item.id === form.currencyId);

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

  // Another branch → its warehouses: the chosen one is cleared (or the branch's only warehouse is chosen).
  function changeBranch(branchId) {
    changeHeader({ branchId, warehouseId: autoWarehouseId(lists.inventories, branchId) });
  }

  // Another currency → its own rate: the typed one is cleared.
  function changeCurrency(currencyId) {
    changeHeader({ currencyId, exchangeRate: "" });
  }

  function changeSupplier(supplierId) {
    changeHeader({ supplierId });
    bill.checkIfNew({ ...form, supplierId });
  }

  // A changed row loses its error marks. Adding / removing a row moves the rows: all marks go.
  function changeLines(lines) {
    const marks = clearChangedLineMarks(form.lines, lines, lineErrors, highlightIndex);
    setLineErrors(marks.lineErrors);
    setHighlightIndex(marks.highlightIndex);
    setForm({ ...form, lines });
    if (linesError) setLinesError("");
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

  async function save() {
    setSaving(true);
    try {
      const saved = isEdit
        ? await updatePurchaseInvoice(invoice.id, form, defaultCurrency?.id)
        : await createPurchaseInvoice(form, defaultCurrency?.id);
      const successMessage = isEdit ? "تم حفظ التعديلات" : `تم إنشاء فاتورة الشراء ${saved.code}`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`/purchase-invoices/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    setStatusBlocked(false);
    setHighlightIndex(null);

    const result = validateForm(form, invalidDates, productById, defaultCurrency?.id);
    setErrors(result.errors);
    setLineErrors(result.lineErrors);
    setLinesError(result.linesError);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    // A number that was never checked (e.g. Enter in the field): check it now. A duplicate whose warning was
    // already on screen saves directly; a new one asks first.
    if (bill.isUnchecked(form)) {
      setSaving(true);
      const found = await bill.check(form);
      setSaving(false);
      if (found) {
        setDuplicateToConfirm(found);
        return;
      }
    }
    await save();
  }

  // تاريخ الصلاحية / رقم التشغيلة under the product (LinesTable renderLineDetails).
  function renderLineDetails(line, index, update) {
    return (
      <LineExpiryFields
        line={line}
        index={index}
        product={productById.get(line.productId)}
        invoiceDate={form.invoiceDate}
        errors={lineErrors[index]}
        update={update}
        disabled={saving}
      />
    );
  }

  // "+ رقم التشغيلة" next to "+ ملاحظة للبند": STOCK products whose batch input is not shown yet.
  function getLineLinks(line, index, update) {
    const product = productById.get(line.productId);
    if (product?.itemType !== "STOCK" || showsBatchInput(line, product)) return [];
    return [{ key: "batch", label: "+ رقم التشغيلة", onClick: () => update({ batchOpen: true }) }];
  }

  const currencyCaption =
    currency && !currency.isDefault ? `المبالغ بعملة: ${currency.name} (${currency.code})` : undefined;

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked && isEdit ? `/purchase-invoices/${invoice.id}` : null} />

      <InvoiceHeaderFields
        form={form}
        errors={errors}
        lists={lists}
        invoice={invoice}
        disabled={saving}
        duplicate={bill.duplicate}
        onChange={changeHeader}
        onDateChange={changeDate}
        onSupplierChange={changeSupplier}
        onBranchChange={changeBranch}
        onCurrencyChange={changeCurrency}
        onBillNumberBlur={() => bill.checkIfNew(form)}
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
          priceLabel="سعر شراء الوحدة"
          showBaseQuantity
          renderLineDetails={renderLineDetails}
          getLineLinks={getLineLinks}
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
        extraRows={getPaymentRows(form, preview, {
          error: errors.paidAmount,
          disabled: saving,
          onChange: (paidAmount) => changeHeader({ paidAmount }),
        })}
        currencyCaption={currencyCaption}
      />

      <FormSaveBar saving={saving} onCancel={() => navigate(cancelTo)} />

      <ConfirmDialog
        open={Boolean(duplicateToConfirm)}
        title="رقم فاتورة مكرر"
        message={`هذا الرقم مسجل في الفاتورة ${duplicateToConfirm?.code ?? ""} لنفس المورد. هل تريد الحفظ على أي حال؟`}
        confirmLabel="حفظ على أي حال"
        confirmVariant="primary"
        cancelLabel="رجوع"
        onConfirm={() => {
          setDuplicateToConfirm(null);
          save();
        }}
        onCancel={() => setDuplicateToConfirm(null)}
      />
      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default InvoiceEditor;
