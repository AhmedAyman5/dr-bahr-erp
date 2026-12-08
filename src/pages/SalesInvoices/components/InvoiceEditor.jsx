// The sales invoice form (new + edit) as a full page: header card, the lines, the totals (+ paid / remaining),
// a sticky save bar. Rendered by SalesInvoiceForm once its data is loaded, so the form state starts from it.
// A copy of the purchase invoice form (pages/PurchaseInvoices/components/InvoiceEditor) without the purchase-only
// parts (supplier bill number, expiry / batch), plus:
// - فئة السعر (priceLevel, screen only, default جملة on new AND edit): a chosen product / unit fills an EMPTY
//   price with the level's suggestion (utils/salesPrices.js); a typed price is never overwritten. Another level
//   refills only the auto-filled prices. Saved lines start as typed (priceAuto false).
// - the stock of the chosen warehouse under each product (StockHint: "المتاح في المخزن", amber when this invoice
//   needs more pieces of a product). A warning only: saving is never blocked, the server checks on post.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import LinesTable from "../../../components/documents/LinesTable";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import SectionCard from "../../../components/documents/SectionCard";
import StockHint from "../../../components/documents/StockHint";
import TotalsBox from "../../../components/documents/TotalsBox";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useLoadData from "../../../hooks/useLoadData";
import useProductUnits from "../../../hooks/useProductUnits";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { clearChangedLineMarks, filledLineIndexes } from "../../../utils/documentLines";
import { freeStockItems, getShortProducts, piecesByProduct, toStockMap } from "../../../utils/documentStock";
import { autoWarehouseId, getDefaultCurrency } from "../../../utils/documents";
import { getErrorMessage, getLineError, isNotFoundError } from "../../../utils/errors";
import { DEFAULT_PRICE_LEVEL, applyPriceSuggestions, refillAutoPrices, withScannedUnit } from "../../../utils/salesPrices";
import {
  createSalesInvoice,
  getProductByBarcode,
  getProductUnits,
  getWarehouseStock,
  updateSalesInvoice,
} from "../salesInvoicesApi";
import {
  CLEAR_ON_MISSING,
  HEADER_FIELDS,
  LINE_FIELDS,
  getInitialForm,
  getPaymentRows,
  getPreview,
  isFormDirty,
  validateForm,
} from "../invoiceForm";
import InvoiceHeaderFields from "./InvoiceHeaderFields";

const FORM_ID = "invoice-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

// The stock of the chosen warehouse, or null (none chosen / deleted warehouse: no hint).
async function loadStock(warehouseId) {
  if (!warehouseId) return null;
  try {
    return await getWarehouseStock(warehouseId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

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
  const [priceLevel, setPriceLevel] = useState(DEFAULT_PRICE_LEVEL);

  // The chosen warehouse's stock (loaded again when the warehouse changes) → the hint under each product.
  const stockLoad = useLoadData(() => loadStock(form.warehouseId), [form.warehouseId]);
  const stockReady = !stockLoad.loading && !stockLoad.error && Array.isArray(stockLoad.data);
  const stockMap = toStockMap(stockReady ? stockLoad.data : []);
  const needed = piecesByProduct(freeStockItems(form, productById, unitsByProduct));
  const shortProducts = stockReady ? getShortProducts(needed, stockMap) : new Set();

  const dirty =
    isFormDirty(form, initialForm) ||
    invalidDates.invoiceDate ||
    (form.paymentType === "CREDIT" && invalidDates.dueDate);
  const guard = useUnsavedChanges(dirty);
  const preview = getPreview(form);
  const cancelTo = isEdit ? `/sales-invoices/${invoice.id}` : "/sales-invoices";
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

    const result = validateForm(form, invalidDates, defaultCurrency?.id);
    setErrors(result.errors);
    setLineErrors(result.lineErrors);
    setLinesError(result.linesError);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    try {
      const saved = isEdit
        ? await updateSalesInvoice(invoice.id, form, defaultCurrency?.id)
        : await createSalesInvoice(form, defaultCurrency?.id);
      const successMessage = isEdit ? "تم حفظ التعديلات" : `تم إنشاء فاتورة البيع ${saved.code}`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`/sales-invoices/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  // "المتاح في المخزن" under the product (LinesTable renderLineDetails). No warehouse / product → nothing.
  function renderLineDetails(line) {
    const product = productById.get(line.productId);
    if (!product || !form.warehouseId) return null;
    return (
      <StockHint
        itemType={product.itemType}
        stock={stockMap.get(product.id)}
        stockReady={stockReady}
        unitName={product.primaryItemUnit?.name || "قطعة"}
        short={shortProducts.has(product.id)}
      />
    );
  }

  const currencyCaption =
    currency && !currency.isDefault ? `المبالغ بعملة: ${currency.name} (${currency.code})` : undefined;

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked && isEdit ? `/sales-invoices/${invoice.id}` : null} />

      <InvoiceHeaderFields
        form={form}
        errors={errors}
        lists={lists}
        invoice={invoice}
        priceLevel={priceLevel}
        disabled={saving}
        onChange={changeHeader}
        onDateChange={changeDate}
        onBranchChange={changeBranch}
        onCurrencyChange={changeCurrency}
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
          showBaseQuantity
          renderLineDetails={renderLineDetails}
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

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default InvoiceEditor;
