// «البنود» of the purchase cost form: 1 to 20 rows of النوع (شحن / جمارك / …) · المبلغ (> 0, 2 decimals, EGP, no tax)
// · ملاحظة, + «إضافة بند» and «الإجمالي» (a preview of the sum: the server computes the real one, never sent).
// An untouched row is ignored (not checked, not sent); a row with an error is red. Not LinesTable: no product here.
// Usage: <CostLinesEditor lines={form.lines} errors={errors.lines} listError={errors.linesAll} highlightIndex={i}
//          totalCents={…} disabled={saving} onChange={(lines) => change({ lines })} />
import { Plus, Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import { formatMoney } from "../../../utils/format";
import { PURCHASE_COST_TYPES } from "../../../utils/labels";
import { centsText } from "../costAllocation";
import { LINE_NOTES_MAX, MAX_LINES, newCostLine } from "../costForm";

function CostLinesEditor({ lines, errors = {}, listError, highlightIndex, totalCents, disabled, onChange }) {
  function changeLine(index, changes) {
    onChange(lines.map((line, i) => (i === index ? { ...line, ...changes } : line)));
  }

  function removeLine(index) {
    const rest = lines.filter((_, i) => i !== index);
    onChange(rest.length ? rest : [newCostLine()]);
  }

  const columns = [
    {
      key: "type",
      label: "النوع",
      render: (line, index) => (
        <Select
          aria-label={`النوع — البند ${index + 1}`}
          value={line.type}
          onChange={(event) => changeLine(index, { type: event.target.value })}
          options={PURCHASE_COST_TYPES}
          placeholder="اختار النوع"
          error={errors[index]?.type}
          readOnly={disabled}
          className="min-w-36"
        />
      ),
    },
    {
      key: "amount",
      label: "المبلغ",
      render: (line, index) => (
        <Input
          aria-label={`المبلغ — البند ${index + 1}`}
          inputMode="decimal"
          dir="ltr"
          value={line.amount}
          onChange={(event) => changeLine(index, { amount: event.target.value })}
          error={errors[index]?.amount}
          disabled={disabled}
          className="min-w-32"
        />
      ),
    },
    {
      key: "notes",
      label: "ملاحظة",
      render: (line, index) => (
        <Input
          aria-label={`ملاحظة — البند ${index + 1}`}
          maxLength={LINE_NOTES_MAX}
          value={line.notes}
          onChange={(event) => changeLine(index, { notes: event.target.value })}
          error={errors[index]?.notes}
          disabled={disabled}
          className="min-w-48"
        />
      ),
    },
  ];

  return (
    <div>
      <DataTable
        columns={columns}
        rows={lines}
        rowKey="key"
        dense
        rowClassName={(_, index) => `align-top ${index === highlightIndex || errors[index] ? "bg-red-50" : ""}`}
        actionsLabel=""
        renderActions={(line, index) => (
          <Button
            variant="danger-ghost"
            size="icon"
            title="حذف البند"
            aria-label={`حذف البند ${index + 1}`}
            onClick={() => removeLine(index)}
            disabled={disabled}
          >
            <Trash2 size={16} />
          </Button>
        )}
      />
      {listError && <p className="mt-2 text-sm text-red-600">{listError}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          onClick={() => onChange([...lines, newCostLine()])}
          disabled={disabled || lines.length >= MAX_LINES}
          title={lines.length >= MAX_LINES ? `الحد الأقصى ${MAX_LINES} بند` : undefined}
        >
          <Plus size={16} />
          إضافة بند
        </Button>
        <p className="text-sm text-slate-700">
          الإجمالي:{" "}
          <bdi dir="ltr" className="text-lg font-bold text-slate-900">
            {formatMoney(centsText(totalCents))}
          </bdi>{" "}
          <span className="text-xs text-slate-500">(معاينة: بالعملة الأساسية، من غير ضريبة)</span>
        </p>
      </div>
    </div>
  );
}

export default CostLinesEditor;
