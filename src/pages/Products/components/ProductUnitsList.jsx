// The list view of ProductUnitsModal: the product's units, the primary unit first (badge "أساسية", read only with a
// lock: it is changed from the product's own data), then the other units with تعديل / حذف. "إضافة وحدة" sits above
// the table, or in the empty box when the product has no other unit yet.
// onEdit(unit) / onDelete(unit) / onAdd() = the modal's form view and delete confirmation.
// readOnly (no products.manage): the table only — no actions column, no "إضافة وحدة".
import { Lock, Pencil, Plus, Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import ErrorState from "../../../components/ui/ErrorState";
import LoadingState from "../../../components/ui/LoadingState";
import { formatMoney4, formatNumber } from "../../../utils/format";

function ProductUnitsList({ units, primaryName, loading, error, onRetry, readOnly = false, onAdd, onEdit, onDelete }) {
  const otherUnits = units.filter((unit) => !unit.isPrimary);

  const columns = [
    {
      key: "unit",
      label: "الوحدة",
      render: (row) => (
        <span className="inline-flex items-center gap-1.5">
          {row.itemUnit?.name ?? "-"}
          {row.isPrimary && (
            <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-xs font-medium text-primary">أساسية</span>
          )}
        </span>
      ),
    },
    {
      key: "content",
      label: "المحتوى",
      render: (row) =>
        row.isPrimary ? (
          <span className="text-slate-500">الوحدة الأساسية</span>
        ) : (
          `1 ${row.itemUnit?.name ?? ""} = ${formatNumber(row.factor)} ${primaryName}`
        ),
    },
    { key: "barcode", label: "الباركود", render: (row) => (row.barcode ? <span dir="ltr">{row.barcode}</span> : "-") },
    { key: "retailPrice", label: "سعر البيع", render: (row) => <span dir="ltr">{formatMoney4(row.retailPrice)}</span> },
  ];

  function renderActions(row) {
    if (row.isPrimary) {
      return (
        <span
          className="inline-flex px-2 text-slate-400"
          role="img"
          title="تُعدَّل من بيانات الصنف"
          aria-label="تُعدَّل من بيانات الصنف"
        >
          <Lock size={16} />
        </span>
      );
    }
    const name = row.itemUnit?.name ?? "";
    return (
      <>
        <Button variant="ghost" size="icon" title="تعديل" aria-label={`تعديل وحدة ${name}`} onClick={() => onEdit(row)}>
          <Pencil size={16} />
        </Button>
        <Button
          variant="danger-ghost"
          size="icon"
          title="حذف"
          aria-label={`حذف وحدة ${name}`}
          onClick={() => onDelete(row)}
        >
          <Trash2 size={16} />
        </Button>
      </>
    );
  }

  function renderAddButton() {
    if (readOnly) return null;
    return (
      <Button onClick={onAdd}>
        <Plus size={18} />
        إضافة وحدة
      </Button>
    );
  }

  if (loading) return <LoadingState message="جارٍ تحميل الوحدات..." />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;

  return (
    <div className="space-y-4">
      {otherUnits.length > 0 && !readOnly && <div className="flex justify-end">{renderAddButton()}</div>}
      <DataTable columns={columns} rows={units} rowKey="itemUnitId" renderActions={readOnly ? undefined : renderActions} />
      {otherUnits.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center">
          <p className="text-sm text-slate-500">
            {readOnly ? "لا توجد وحدات أخرى لهذا الصنف." : "لا توجد وحدات أخرى. أضف وحدة مثل الكرتونة أو الدستة."}
          </p>
          {renderAddButton()}
        </div>
      )}
    </div>
  );
}

export default ProductUnitsList;
