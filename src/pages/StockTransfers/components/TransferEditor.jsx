// The stock transfer form (new + edit) as a full page: header card, the lines (no prices, no totals), a sticky save
// bar. Rendered by StockTransferForm once its data is loaded, so the form state starts from it.
// - Lines: STOCK products only (SERVICE has no stock: 400); a saved line whose product is now SERVICE / deleted shows
//   as "<name> (محذوف)" (LinesTable's missing label). Quantity in the line's unit + "= 24 قطعة".
// - The stock of "من مخزن" under each product (StockHint: "المتاح في المخزن", amber when this transfer needs more
//   pieces of a product). A warning only: saving is never blocked, the server checks on post.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import LinesTable from "../../../components/documents/LinesTable";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import SectionCard from "../../../components/documents/SectionCard";
import StockHint from "../../../components/documents/StockHint";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useLoadData from "../../../hooks/useLoadData";
import useProductUnits from "../../../hooks/useProductUnits";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { clearChangedLineMarks, filledLineIndexes } from "../../../utils/documentLines";
import { freeStockItems, getShortProducts, piecesByProduct, toStockMap } from "../../../utils/documentStock";
import { getErrorMessage, getLineError, isNotFoundError } from "../../../utils/errors";
import { createStockTransfer, getProductUnits, getWarehouseStock, updateStockTransfer } from "../stockTransfersApi";
import { CLEAR_ON_MISSING, HEADER_FIELDS, LINE_FIELDS, getInitialForm, isFormDirty, validateForm } from "../transferForm";
import TransferHeaderFields from "./TransferHeaderFields";

const FORM_ID = "transfer-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

// The stock of "من مخزن", or null (none chosen / deleted warehouse: no hint).
async function loadStock(warehouseId) {
  if (!warehouseId) return null;
  try {
    return await getWarehouseStock(warehouseId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

function TransferEditor({ transfer, lists, initialUnits, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(transfer);
  // Only STOCK products can be transferred (week3flow §8).
  const stockProducts = lists.products.filter((product) => product.itemType === "STOCK");
  const productById = new Map(stockProducts.map((product) => [product.id, product]));

  const [initialForm] = useState(() => getInitialForm(transfer));
  const [form, setForm] = useState(initialForm);
  const [dateInvalid, setDateInvalid] = useState(false);
  const [errors, setErrors] = useState({});
  const [lineErrors, setLineErrors] = useState([]);
  const [linesError, setLinesError] = useState("");
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [highlightIndex, setHighlightIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [unitsByProduct, loadUnits] = useProductUnits(initialUnits, getProductUnits);

  // The source warehouse's stock (loaded again when it changes) → the hint under each product.
  const stockLoad = useLoadData(() => loadStock(form.fromWarehouseId), [form.fromWarehouseId]);
  const stockReady = !stockLoad.loading && !stockLoad.error && Array.isArray(stockLoad.data);
  const stockMap = toStockMap(stockReady ? stockLoad.data : []);
  const needed = piecesByProduct(freeStockItems(form, productById, unitsByProduct));
  const shortProducts = stockReady ? getShortProducts(needed, stockMap) : new Set();

  const dirty = isFormDirty(form, initialForm) || dateInvalid;
  const guard = useUnsavedChanges(dirty);
  const cancelTo = isEdit ? `/stock-transfers/${transfer.id}` : "/stock-transfers";

  function changeHeader(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setErrors(cleared);
  }

  function changeDate(transferDate, { invalid }) {
    changeHeader({ transferDate });
    setDateInvalid(invalid);
  }

  // A "من مخزن" equal to the chosen "إلى مخزن" clears "إلى مخزن" (it is no longer in its list).
  function changeFrom(fromWarehouseId) {
    const changes = { fromWarehouseId };
    if (fromWarehouseId && fromWarehouseId === form.toWarehouseId) changes.toWarehouseId = "";
    changeHeader(changes);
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
      // A product deleted (or made SERVICE) meanwhile: refresh the lists (it then shows as "(محذوف)").
      if (code === "DOES_NOT_EXIST" || code === "BAD_REQUEST") onRefreshLists();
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

    const result = validateForm(form, dateInvalid);
    setErrors(result.errors);
    setLineErrors(result.lineErrors);
    setLinesError(result.linesError);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    try {
      const saved = isEdit ? await updateStockTransfer(transfer.id, form) : await createStockTransfer(form);
      const successMessage = isEdit ? "تم حفظ التعديلات" : `تم إنشاء التحويل ${saved.code}`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`/stock-transfers/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  // "المتاح في المخزن" (of "من مخزن") under the product (LinesTable renderLineDetails). No source / product → nothing.
  function renderLineDetails(line) {
    const product = productById.get(line.productId);
    if (!product || !form.fromWarehouseId) return null;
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

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert
        message={topError}
        detailsLink={statusBlocked && isEdit ? `/stock-transfers/${transfer.id}` : null}
      />

      <TransferHeaderFields
        form={form}
        errors={errors}
        lists={lists}
        transfer={transfer}
        disabled={saving}
        onChange={changeHeader}
        onDateChange={changeDate}
        onFromChange={changeFrom}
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
          products={stockProducts}
          unitsByProduct={unitsByProduct}
          onLoadUnits={loadUnits}
          errors={lineErrors}
          highlightIndex={highlightIndex}
          showPrice={false}
          showBaseQuantity
          renderLineDetails={renderLineDetails}
          disabled={saving}
        />
      </SectionCard>

      <FormSaveBar saving={saving} onCancel={() => navigate(cancelTo)} />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default TransferEditor;
