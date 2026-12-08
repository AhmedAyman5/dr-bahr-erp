// "إظهار الحسابات بدون حركة" (includeZero) of قائمة الدخل and الميزانية: a grid item of the filters card.
// Usage: <IncludeZeroCheckbox checked={filters.includeZero} onChange={(includeZero) => changeFilters({ includeZero })} />
import { INCLUDE_ZERO_LABEL } from "../statementRows";

function IncludeZeroCheckbox({ checked, onChange }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-slate-700 sm:self-end sm:pb-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 rounded border-slate-300 accent-primary focus-visible:ring-2 focus-visible:ring-primary/40"
      />
      {INCLUDE_ZERO_LABEL}
    </label>
  );
}

export default IncludeZeroCheckbox;
