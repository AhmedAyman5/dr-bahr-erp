// Step 2 of the import page: "الملف" (the .xlsx input + its error) + "معاينة" (?dryRun=true) + the preview's result
// (a summary line, and the errors table when the file is not ok).
// fileError = { text, columns? } under the file box; inputKey remounts the input (an empty box after an import).
import { Eye, FileSpreadsheet } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatCount } from "../../../utils/format";
import { formatFileSize } from "../importTexts";
import ImportErrorsTable from "./ImportErrorsTable";

function PreviewSummary({ preview }) {
  const withErrors = preview.total - preview.valid;
  return (
    <div className="space-y-3">
      <Alert type={preview.ok ? "success" : "warning"}>
        {formatCount(preview.total, "صف", "صفوف")} · {preview.valid} سليم · {withErrors} فيهم أخطاء
        {preview.ok ? " — الملف جاهز للاستيراد" : " — صلّح الأخطاء دي في الملف واعمل معاينة تاني"}
      </Alert>
      {!preview.ok && preview.errors.length > 0 && <ImportErrorsTable errors={preview.errors} />}
    </div>
  );
}

function ImportFileStep({ file, onFileChange, fileError, inputKey, onPreview, previewing, disabled, preview, error }) {
  // Clear the input on every click: picking the SAME file again (after fixing it in Excel) still fires onChange.
  function handleClick(event) {
    event.target.value = "";
  }

  function handleChange(event) {
    const chosen = event.target.files?.[0];
    if (chosen) onFileChange(chosen); // the picker closed without a file → keep the current one
  }

  return (
    <SectionCard title="2) الملف">
      <div className="space-y-4">
        <div>
          <p className="mb-1 block text-sm font-medium text-slate-700">
            ملف Excel (.xlsx)
            <span className="ms-1 text-red-600">*</span>
          </p>
          {/* The native input is hidden (its button text follows the browser's language): the label is the button. */}
          <div className="flex flex-wrap items-center gap-3">
            <label
              className={`inline-flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm font-medium text-slate-700 focus-within:ring-2 focus-within:ring-primary/40 ${
                disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-slate-50"
              } ${fileError ? "border-red-600" : "border-slate-300"}`}
            >
              <FileSpreadsheet size={16} aria-hidden="true" />
              {file ? "اختيار ملف تاني" : "اختيار ملف"}
              <input
                key={inputKey}
                id="import-file"
                type="file"
                accept=".xlsx"
                onClick={handleClick}
                onChange={handleChange}
                disabled={disabled}
                className="sr-only"
              />
            </label>
            <span className="text-sm text-slate-500">
              {file ? (
                <>
                  <bdi>{file.name}</bdi> · {formatFileSize(file.size)}
                </>
              ) : (
                "لسه مفيش ملف"
              )}
            </span>
          </div>
          {fileError && (
            <p className="mt-1 text-xs text-red-600">
              {fileError.text}
              {fileError.columns && (
                <>
                  {": "}
                  <bdi>{fileError.columns}</bdi>
                </>
              )}
            </p>
          )}
        </div>

        <Button onClick={onPreview} loading={previewing} disabled={disabled}>
          <Eye size={16} />
          معاينة
        </Button>

        {error && <Alert type="error">{error}</Alert>}
        {preview && <PreviewSummary preview={preview} />}
      </div>
    </SectionCard>
  );
}

export default ImportFileStep;
