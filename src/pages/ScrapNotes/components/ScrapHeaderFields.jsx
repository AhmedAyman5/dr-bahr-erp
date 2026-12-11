// The header fields of the scrap note form (card "بيانات الإذن"): التاريخ* · المخزن* · ملاحظات. No branch field: the
// server takes the warehouse's. Only the fields: the state, validation and saving live in ScrapNoteEditor.
// المخزن = every warehouse of the user's scope (scopedWarehouses), the damaged ones first (scrapNoteHelpers). A saved
// warehouse that is no longer active shows as "<name> (محذوف)" in gray (its name from the note).
import SectionCard from "../../../components/documents/SectionCard";
import DamagedBadge from "../../../components/ui/DamagedBadge";
import DateInput from "../../../components/ui/DateInput";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useSessionUser from "../../../hooks/useSessionUser";
import { scopedWarehouses } from "../../../utils/branchScope";
import { withMissing } from "../../../utils/documents";
import { NOTES_MAX, toWarehouseOptions } from "../scrapNoteHelpers";

function ScrapHeaderFields({ form, errors, lists, note, disabled, onChange, onDateChange }) {
  const user = useSessionUser();
  const options = toWarehouseOptions(scopedWarehouses(user, lists.inventories), lists.branches);
  const warehouse = withMissing(options, form.warehouseId, note?.warehouse?.name);
  const chosen = lists.inventories.find((inventory) => inventory.id === form.warehouseId);

  return (
    <SectionCard title="بيانات الإذن">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DateInput
          label="التاريخ"
          required
          value={form.scrapDate}
          onChange={onDateChange}
          error={errors.scrapDate}
          disabled={disabled}
        />
        <div className="lg:col-span-2">
          <Select
            label="المخزن"
            required
            value={form.warehouseId}
            onChange={(event) => onChange({ warehouseId: event.target.value })}
            options={warehouse.options}
            placeholder="اختر المخزن اللي البضاعة هتخرج منه"
            error={errors.warehouseId}
            readOnly={disabled}
            selectClassName={warehouse.missing ? "text-slate-400" : ""}
          />
          {chosen?.isDamaged && !errors.warehouseId && (
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <DamagedBadge />
              هنا بتدخل البضاعة اللي رجعت «تالف» من مرتجعات البيع
            </p>
          )}
        </div>
        <Textarea
          label="ملاحظات"
          className="sm:col-span-2 lg:col-span-3"
          rows={2}
          maxLength={NOTES_MAX}
          value={form.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          error={errors.notes}
          disabled={disabled}
        />
      </div>
    </SectionCard>
  );
}

export default ScrapHeaderFields;
