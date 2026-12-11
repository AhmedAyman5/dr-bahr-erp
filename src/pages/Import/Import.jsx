// الاستيراد من Excel (/import, import.run): products, customers, suppliers or the opening stock of a warehouse from
// an .xlsx file. 1) the type (+ warehouse) and its template · 2) the file + "معاينة" (?dryRun=true: every error by
// row and column, nothing saved) · 3) "استيراد" (everything or nothing), only after an ok preview of the SAME file,
// type and warehouse: any change clears the preview.
// Docs: ../backend/doc/week5/import.txt, FRONTEND_WEEK5_READ_FIRST PART 9.
import { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { scopedWarehouses } from "../../utils/branchScope";
import { getErrorMessage } from "../../utils/errors";
import { formatCount } from "../../utils/format";
import { withoutDamaged } from "../../utils/warehouses";
import { getBranches, getInventories, previewImport, runImport } from "./importApi";
import {
  NO_WAREHOUSE_TEXT,
  OPENING_STOCK,
  PREVIEW_AGAIN_TEXT,
  checkFile,
  getImportFieldError,
  getImportType,
  getListPath,
} from "./importTexts";
import ImportFileStep from "./components/ImportFileStep";
import ImportRunStep from "./components/ImportRunStep";
import ImportTypeStep from "./components/ImportTypeStep";

// The opening stock's warehouses "<warehouse> — <branch>" (branch scope: the user's own only; never the damaged-goods
// warehouse, Week 8: the opening stock refuses it).
async function loadWarehouseOptions(user) {
  const [inventories, branches] = await Promise.all([getInventories(), getBranches()]);
  const branchNames = new Map(branches.map((branch) => [branch.id, branch.name]));
  return withoutDamaged(scopedWarehouses(user, inventories)).map((inventory) => ({
    value: inventory.id,
    label: branchNames.has(inventory.branchId)
      ? `${inventory.name} — ${branchNames.get(inventory.branchId)}`
      : inventory.name,
  }));
}

function Import() {
  const user = useSessionUser();
  const [type, setType] = useState("products");
  const [warehouseId, setWarehouseId] = useState("");
  const [file, setFile] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({}); // { file: { text, columns }, warehouseId: text }

  const [preview, setPreview] = useState(null); // { ok, total, valid, errors } of the CURRENT choices
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState("");

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [runError, setRunError] = useState("");
  const [result, setResult] = useState(null); // { created, listPath, listLabel }

  const needsWarehouse = type === OPENING_STOCK;
  const warehouses = useLoadData(async () => (needsWarehouse ? loadWarehouseOptions(user) : null), [needsWarehouse]);
  const busy = previewing || importing;

  // Any change of the type, the warehouse or the file: the old preview (and the last result) no longer applies.
  function clearResults() {
    setPreview(null);
    setPreviewError("");
    setRunError("");
    setResult(null);
  }

  function changeType(value) {
    setType(value);
    setFieldErrors({ ...fieldErrors, warehouseId: "" });
    clearResults();
  }

  function changeWarehouse(value) {
    setWarehouseId(value);
    setFieldErrors({ ...fieldErrors, warehouseId: "" });
    clearResults();
  }

  function changeFile(chosen) {
    const fileText = checkFile(chosen);
    setFile(chosen);
    setFieldErrors({ ...fieldErrors, file: fileText ? { text: fileText } : null });
    clearResults();
  }

  // The client checks: a warehouse for the opening stock, an .xlsx file of at most 5 MB. Nothing is sent otherwise.
  function validate() {
    const fileText = checkFile(file);
    const errors = {
      file: fileText ? { text: fileText } : null,
      warehouseId: needsWarehouse && !warehouseId ? NO_WAREHOUSE_TEXT : "",
    };
    setFieldErrors(errors);
    return !errors.file && !errors.warehouseId;
  }

  // A server error of the file box / the warehouse Select goes under it; returns false for any other error.
  function showFieldError(err) {
    const fieldError = getImportFieldError(err);
    if (!fieldError) return false;
    if (fieldError.field === "file") {
      setFieldErrors({ ...fieldErrors, file: { text: fieldError.text, columns: fieldError.columns } });
    } else {
      setFieldErrors({ ...fieldErrors, warehouseId: fieldError.text });
      if (err.response?.data?.code === "DOES_NOT_EXIST") {
        // The warehouse was deleted meanwhile: clear the choice and reload the list.
        setWarehouseId("");
        warehouses.refresh();
      }
    }
    return true;
  }

  async function handlePreview() {
    clearResults();
    if (!validate()) return;
    setPreviewing(true);
    try {
      setPreview(await previewImport(type, file, warehouseId));
    } catch (err) {
      if (!showFieldError(err)) setPreviewError(getErrorMessage(err));
    } finally {
      setPreviewing(false);
    }
  }

  async function handleImport() {
    setImporting(true);
    setRunError("");
    try {
      const saved = await runImport(type, file, warehouseId);
      const importType = getImportType(type);
      setResult({ created: saved.created, listPath: getListPath(type, warehouseId), listLabel: importType.listLabel });
      // A fresh start: no file, no preview (the same file again would only give errors).
      setPreview(null);
      setFile(null);
      setFileInputKey(fileInputKey + 1);
    } catch (err) {
      if (err.response?.status === 400) {
        // Nothing was saved (the data changed since the preview, or the file has errors): preview again.
        const shownUnderField = showFieldError(err);
        setPreview(null);
        setRunError(shownUnderField ? PREVIEW_AGAIN_TEXT : `${getErrorMessage(err)} — ${PREVIEW_AGAIN_TEXT}`);
      } else {
        setRunError(getErrorMessage(err));
      }
    } finally {
      setImporting(false);
      setConfirmOpen(false);
    }
  }

  return (
    <div>
      <PageHeader title="الاستيراد من Excel" subtitle="ضيف أصناف أو عملاء أو موردين أو أرصدة افتتاحية كتير مرة واحدة" />

      <ImportTypeStep
        type={type}
        onTypeChange={changeType}
        warehouseId={warehouseId}
        onWarehouseChange={changeWarehouse}
        warehouses={warehouses}
        warehouseError={fieldErrors.warehouseId}
        disabled={busy}
      />
      <ImportFileStep
        file={file}
        onFileChange={changeFile}
        fileError={fieldErrors.file}
        inputKey={fileInputKey}
        onPreview={handlePreview}
        previewing={previewing}
        disabled={busy}
        preview={preview}
        error={previewError}
      />
      <ImportRunStep
        canImport={Boolean(preview?.ok)}
        onImport={() => setConfirmOpen(true)}
        importing={importing}
        disabled={busy}
        result={result}
        onCloseResult={() => setResult(null)}
        error={runError}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="استيراد"
        message={`هيتم إضافة ${formatCount(preview?.valid ?? 0, "صف", "صفوف")}. العملية بتتعمل مرة واحدة: يا كله يتسجل يا ولا حاجة.`}
        confirmLabel="استيراد"
        confirmVariant="primary"
        onConfirm={handleImport}
        onCancel={() => setConfirmOpen(false)}
        loading={importing}
      />
    </div>
  );
}

export default Import;
