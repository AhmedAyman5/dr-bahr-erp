// Step 1 of the import page: "نوع البيانات" (4 RadioCards) + the warehouse of the opening stock + "تحميل القالب".
// warehouses = the useLoadData result of the warehouse options (loaded only for the opening-stock type).
import { Download } from "lucide-react";
import SectionCard from "../../../components/documents/SectionCard";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import RadioCards from "../../../components/ui/RadioCards";
import Select from "../../../components/ui/Select";
import { IMPORT_TYPES, OPENING_STOCK } from "../importTexts";
import useTemplateDownload from "../useTemplateDownload";

function WarehouseSelect({ warehouses, value, onChange, error, disabled }) {
  if (warehouses.error) {
    return (
      <Alert type="error">
        <p>{warehouses.error}</p>
        <Button variant="secondary" size="sm" className="mt-2" onClick={warehouses.reload}>
          إعادة المحاولة
        </Button>
      </Alert>
    );
  }
  return (
    <Select
      label="المخزن"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      options={warehouses.data ?? []}
      placeholder={warehouses.loading ? "جارٍ التحميل..." : "اختر المخزن"}
      readOnly={warehouses.loading || disabled}
      error={error}
      required
      className="max-w-md"
    />
  );
}

function ImportTypeStep({ type, onTypeChange, warehouseId, onWarehouseChange, warehouses, warehouseError, disabled }) {
  const template = useTemplateDownload(type);

  return (
    <SectionCard title="1) نوع البيانات">
      <div className="space-y-4">
        <RadioCards
          legend="هتستورد إيه؟"
          name="importType"
          options={IMPORT_TYPES}
          value={type}
          onChange={onTypeChange}
          disabled={disabled}
          required
        />
        {type === OPENING_STOCK && (
          <WarehouseSelect
            warehouses={warehouses}
            value={warehouseId}
            onChange={onWarehouseChange}
            error={warehouseError}
            disabled={disabled}
          />
        )}
        <div>
          <Button variant="secondary" onClick={template.download} loading={template.downloading}>
            <Download size={16} />
            تحميل القالب
          </Button>
          <p className="mt-1 text-xs text-slate-500">
            املا شيت «البيانات» تحت العناوين، وشيت «تعليمات» بيشرح كل عمود.
          </p>
        </div>
        {template.error && <Alert type="error">{template.error}</Alert>}
      </div>
    </SectionCard>
  );
}

export default ImportTypeStep;
