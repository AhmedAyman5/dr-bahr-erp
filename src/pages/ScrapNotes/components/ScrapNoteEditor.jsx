// The scrap note form (new + edit) as a full page: header card, the lines (no prices, no totals), a sticky save bar.
// Rendered by ScrapNoteForm once its data is loaded, so the form state starts from it. A save makes / keeps a DRAFT.
// - Lines: STOCK products only (a SERVICE has no stock: 400), each product ONCE per note (checked before saving);
//   «السبب»* + «المورد المسؤول» (optional, suppliers.view) as extra columns (scrapLineColumns).
// - The stock of the chosen warehouse under each product (StockHint, amber when the note needs more pieces). A warning
//   only: saving is never blocked, the server checks on post.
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
import { getLineError, isNotFoundError } from "../../../utils/errors";
import { createScrapNote, getProductUnits, getWarehouseStock, updateScrapNote } from "../scrapNotesApi";
import {
  CLEAR_ON_MISSING,
  HEADER_FIELDS,
  LINE_FIELDS,
  getInitialForm,
  getScrapErrorMessage,
  isFormDirty,
  validateForm,
  withoutLinePrefix,
} from "../scrapNoteHelpers";
import ScrapHeaderFields from "./ScrapHeaderFields";
import { getScrapLineColumns } from "./scrapLineColumns";

const FORM_ID = "scrap-note-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";
const LIST_LINK = "/scrap-notes";

// The warehouse stock, or null (none chosen / deleted warehouse / refused: no hint).
async function loadStock(warehouseId) {
  if (!warehouseId) return null;
  try {
    return await getWarehouseStock(warehouseId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// lists = { inventories, branches, products, suppliers (null without suppliers.view) }
function ScrapNoteEditor({ note, lists, initialUnits, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(note);
  const stockProducts = lists.products.filter((product) => product.itemType === "STOCK");
  const productById = new Map(stockProducts.map((product) => [product.id, product]));

  const [initialForm] = useState(() => getInitialForm(note));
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

  // The warehouse's stock (loaded again when it changes) → the hint under each product.
  const stockLoad = useLoadData(() => loadStock(form.warehouseId), [form.warehouseId]);
  const stockReady = !stockLoad.loading && !stockLoad.error && Array.isArray(stockLoad.data);
  const stockMap = toStockMap(stockReady ? stockLoad.data : []);
  const needed = piecesByProduct(freeStockItems(form, productById, unitsByProduct));
  const shortProducts = stockReady ? getShortProducts(needed, stockMap) : new Set();

  const dirty = isFormDirty(form, initialForm) || dateInvalid;
  const guard = useUnsavedChanges(dirty);
  const detailsLink = isEdit ? `${LIST_LINK}/${note.id}` : null;

  function changeHeader(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setErrors(cleared);
  }

  function changeDate(scrapDate, { invalid }) {
    changeHeader({ scrapDate });
    setDateInvalid(invalid);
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
    const sentRows = filledLineIndexes(form.lines);
    const message = getScrapErrorMessage(err, {
      action: "save",
      productIds: sentRows.map((index) => form.lines[index].productId),
    });
    setTopError(message);
    const { code, field } = err.response?.data || {};
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }

    const lineError = getLineError(err);
    if (lineError) {
      // "lines.N" = the N-th SENT line (empty rows are not sent) → its row in the form.
      const index = sentRows[lineError.lineIndex];
      if (index === undefined) return;
      setHighlightIndex(index);
      const lineField = LINE_FIELDS[lineError.field];
      if (lineField) {
        const next = [...lineErrors];
        next[index] = { ...next[index], [lineField]: withoutLinePrefix(message) };
        setLineErrors(next);
      }
      // A product / supplier deleted (or a product made SERVICE) meanwhile: refresh the lists.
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
      const saved = isEdit ? await updateScrapNote(note.id, form) : await createScrapNote(form);
      const successMessage = isEdit
        ? `تم حفظ تعديلات الإذن ${saved.code}`
        : `تم حفظ إذن الهالك ${saved.code} كمسودة — راجعه ثم رحّله`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`${LIST_LINK}/${saved.id}`, { state: { successMessage } });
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

  const extraColumns = getScrapLineColumns({ lineErrors, suppliers: lists.suppliers, note, disabled: saving });

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked ? detailsLink : null} />

      <ScrapHeaderFields
        form={form}
        errors={errors}
        lists={lists}
        note={note}
        disabled={saving}
        onChange={changeHeader}
        onDateChange={changeDate}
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
          extraColumns={extraColumns}
          renderLineDetails={renderLineDetails}
          disabled={saving}
        />
        <p className="mt-2 text-xs text-slate-500">
          كل صنف مرة واحدة في الإذن. البضاعة بتخرج من المخزن بمتوسط التكلفة لما ترحّل الإذن.
        </p>
      </SectionCard>

      <FormSaveBar saving={saving} onCancel={() => navigate(detailsLink ?? LIST_LINK)} />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default ScrapNoteEditor;
