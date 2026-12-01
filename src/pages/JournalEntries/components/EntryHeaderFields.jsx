// The header fields of the manual entry form (card "بيانات القيد"): تاريخ القيد* · البيان* · الفرع (optional).
// Only the fields: the state, validation and saving live in EntryEditor.
// A saved branch that is no longer active shows as "<name> (محذوف)" in gray (name from the entry).
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import { withMissing } from "../../../utils/documents";
import { DESCRIPTION_MAX } from "../entryForm";

function EntryHeaderFields({ form, errors, branches, entry, disabled, onChange, onDateChange }) {
  const branchOptions = withMissing(
    branches.map((branch) => ({ value: branch.id, label: branch.name })),
    form.branchId,
    entry?.branch?.name,
  );

  return (
    <SectionCard title="بيانات القيد">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DateInput
          label="تاريخ القيد"
          required
          value={form.entryDate}
          onChange={onDateChange}
          error={errors.entryDate}
          disabled={disabled}
        />
        <Input
          label="البيان"
          required
          className="sm:col-span-2"
          maxLength={DESCRIPTION_MAX}
          placeholder="مثال: رأس المال"
          value={form.description}
          onChange={(event) => onChange({ description: event.target.value })}
          error={errors.description}
          disabled={disabled}
        />
        <Select
          label="الفرع"
          value={form.branchId}
          onChange={(event) => onChange({ branchId: event.target.value })}
          options={branchOptions.options}
          placeholder="بدون فرع"
          error={errors.branchId}
          readOnly={disabled}
          selectClassName={branchOptions.missing ? "text-slate-400" : ""}
        />
      </div>
    </SectionCard>
  );
}

export default EntryHeaderFields;
