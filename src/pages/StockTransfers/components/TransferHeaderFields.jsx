// The header fields of the stock transfer form (card "بيانات التحويل"). Only the fields: the state, validation and
// saving live in TransferEditor.
// - من مخزن / إلى مخزن: every warehouse of every branch ("<warehouse> — <branch>"); "إلى مخزن" never lists the chosen
//   "من مخزن" (the same warehouse → 400). Branch scope (Week 5): a scoped user's "من مخزن" lists only his branch's
//   warehouses (the server checks the SOURCE); "إلى مخزن" stays every warehouse.
// A saved warehouse that is no longer active (deleted) stays visible as "<name> (محذوف)" in gray (names from the
// transfer); saving then explains it (DOES_NOT_EXIST).
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Select from "../../../components/ui/Select";
import Textarea from "../../../components/ui/Textarea";
import useSessionUser from "../../../hooks/useSessionUser";
import { scopedWarehouses } from "../../../utils/branchScope";
import { withMissing } from "../../../utils/documents";
import { NOTES_MAX, savedWarehouseName, toWarehouseOptions } from "../transferForm";

function TransferHeaderFields({ form, errors, lists, transfer, disabled, onChange, onDateChange, onFromChange }) {
  const user = useSessionUser();
  const allOptions = toWarehouseOptions(lists.inventories, lists.branches);
  const fromOptions = toWarehouseOptions(scopedWarehouses(user, lists.inventories), lists.branches);
  const from = withMissing(fromOptions, form.fromWarehouseId, savedWarehouseName(transfer?.fromWarehouse));
  const to = withMissing(
    allOptions.filter((option) => option.value !== form.fromWarehouseId),
    form.toWarehouseId,
    savedWarehouseName(transfer?.toWarehouse),
  );

  return (
    <SectionCard title="بيانات التحويل">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DateInput
          label="تاريخ التحويل"
          required
          value={form.transferDate}
          onChange={onDateChange}
          error={errors.transferDate}
          disabled={disabled}
        />
        <Select
          label="من مخزن"
          required
          value={form.fromWarehouseId}
          onChange={(event) => onFromChange(event.target.value)}
          options={from.options}
          placeholder="اختر المخزن"
          error={errors.fromWarehouseId}
          readOnly={disabled}
          selectClassName={from.missing ? "text-slate-400" : ""}
        />
        <div>
          <Select
            label="إلى مخزن"
            required
            value={form.toWarehouseId}
            onChange={(event) => onChange({ toWarehouseId: event.target.value })}
            options={to.options}
            placeholder="اختر المخزن"
            error={errors.toWarehouseId}
            readOnly={disabled}
            selectClassName={to.missing ? "text-slate-400" : ""}
          />
          <p className="mt-1 text-xs text-slate-500">يمكن التحويل إلى مخزن في فرع آخر</p>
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

export default TransferHeaderFields;
