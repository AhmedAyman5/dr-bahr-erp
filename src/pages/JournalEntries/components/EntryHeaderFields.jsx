// The header fields of the manual entry form (card "بيانات القيد"): تاريخ القيد* · البيان* · الفرع (optional).
// Only the fields: the state, validation and saving live in EntryEditor.
// A saved branch that is no longer active shows as "<name> (محذوف)" in gray (name from the entry).
// Branch scope (Week 5): a scoped user's entry always has his branch (the server refuses one without): the Select
// shows it disabled and "بدون فرع" is not offered (branches = the scoped list of the page).
import SectionCard from "../../../components/documents/SectionCard";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import useSessionUser from "../../../hooks/useSessionUser";
import { withMissing } from "../../../utils/documents";
import { isBranchScoped } from "../../../utils/permissions";
import { DESCRIPTION_MAX } from "../entryForm";

function EntryHeaderFields({ form, errors, branches, entry, disabled, onChange, onDateChange }) {
  const branchLocked = isBranchScoped(useSessionUser());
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
          required={branchLocked}
          value={form.branchId}
          onChange={(event) => onChange({ branchId: event.target.value })}
          options={branchOptions.options}
          placeholder={branchLocked ? "اختر الفرع" : "بدون فرع"}
          error={errors.branchId}
          readOnly={disabled || branchLocked}
          selectClassName={branchOptions.missing ? "text-slate-400" : ""}
        />
      </div>
    </SectionCard>
  );
}

export default EntryHeaderFields;
