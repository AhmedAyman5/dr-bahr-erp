// Step 3 of the import page: "استيراد" (enabled only after an ok preview of the same file + type + warehouse), the
// success message with a link to the imported rows, or the error of a refused import.
// result = { created, listPath, listLabel } after a 201.
import { Upload } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import { formatCount } from "../../../utils/format";

const NEEDS_PREVIEW = "اعمل معاينة للملف الأول، ولازم تطلع من غير أخطاء";

function ImportRunStep({ canImport, onImport, importing, disabled, result, onCloseResult, error }) {
  return (
    <SectionCard title="3) الاستيراد">
      <div className="space-y-4">
        <div>
          <Button
            onClick={onImport}
            loading={importing}
            disabled={!canImport || disabled}
            title={canImport ? undefined : NEEDS_PREVIEW}
          >
            <Upload size={16} />
            استيراد
          </Button>
          <p className="mt-1 text-xs text-slate-500">
            الاستيراد بيتعمل مرة واحدة: يا كل الصفوف تتسجل يا ولا حاجة.
          </p>
        </div>

        {error && <Alert type="error">{error}</Alert>}
        {result && (
          <Alert type="success" onClose={onCloseResult}>
            <p>تم استيراد {formatCount(result.created, "صف", "صفوف")}</p>
            <Button to={result.listPath} variant="secondary" size="sm" className="mt-2">
              {result.listLabel}
            </Button>
          </Alert>
        )}
      </div>
    </SectionCard>
  );
}

export default ImportRunStep;
