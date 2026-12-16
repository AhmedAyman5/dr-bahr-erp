// The filters card of the audit log (pages/AuditLogs): the record chip (from a link) + العملية · المستخدم · نوع السجل ·
// الكود · الفرع · من / إلى + "مسح الفلاتر". The page owns the filter state; this only draws it.
// users = null → the user may not list users (no users.manage): the المستخدم filter is hidden.
// userChipName = the username of a userId the المستخدم Select can't show (hidden, or a deleted user): a removable chip
// "المستخدم: <username>" (set by clicking "بواسطة <username>" in the table).
import { X } from "lucide-react";
import ClearFiltersButton from "../../../components/ui/ClearFiltersButton";
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES, entityTypeLabel } from "../auditLabels";

// A removable filter chip: its text + ✕ (removeLabel = the ✕'s title / aria-label).
function FilterChip({ children, removeLabel, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-soft py-0.5 ps-3 pe-1 text-primary">
      {children}
      <button
        type="button"
        onClick={onRemove}
        title={removeLabel}
        aria-label={removeLabel}
        className="rounded-full p-0.5 outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <X size={14} />
      </button>
    </span>
  );
}

function AuditFilters({
  filters,
  users,
  userChipName,
  branches,
  codeText,
  chipCode,
  dateRange,
  anyFilter,
  onChange,
  onEntityTypeChange,
  onCodeChange,
  onClear,
}) {
  const userOptions = (users ?? []).map((user) => ({ value: user.id, label: user.username }));
  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }));

  return (
    <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
      {(filters.entityId || userChipName) && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          {/* "سجل: فاتورة بيع SI-2026-000004" (removes the record filter: its kind and id). */}
          {filters.entityId && (
            <FilterChip removeLabel="إزالة فلتر السجل" onRemove={() => onChange({ entityType: "", entityId: "" })}>
              سجل: {entityTypeLabel(filters.entityType)} {chipCode ? <bdi dir="ltr">{chipCode}</bdi> : "سجل واحد"}
            </FilterChip>
          )}
          {userChipName && (
            <FilterChip removeLabel="إزالة فلتر المستخدم" onRemove={() => onChange({ userId: "" })}>
              المستخدم: <bdi dir="ltr">{userChipName}</bdi>
            </FilterChip>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="العملية"
          value={filters.action}
          onChange={(event) => onChange({ action: event.target.value })}
          options={AUDIT_ACTIONS}
          placeholder="كل العمليات"
        />
        {users && (
          <Select
            label="المستخدم"
            value={filters.userId}
            onChange={(event) => onChange({ userId: event.target.value })}
            options={userOptions}
            placeholder="كل المستخدمين"
          />
        )}
        <Select
          label="نوع السجل"
          value={filters.entityType}
          onChange={(event) => onEntityTypeChange(event.target.value)}
          options={AUDIT_ENTITY_TYPES}
          placeholder="كل الأنواع"
        />
        <Input
          label="الكود"
          value={codeText}
          onChange={(event) => onCodeChange(event.target.value)}
          placeholder="SI-2026-000003"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
        />
        <Select
          label="الفرع"
          value={filters.branchId}
          onChange={(event) => onChange({ branchId: event.target.value })}
          options={branchOptions}
          placeholder="كل الفروع"
        />
        <DateRangeInputs range={dateRange} />
      </div>
      {anyFilter && (
        <div className="mt-4 flex justify-end">
          <ClearFiltersButton onClick={onClear} />
        </div>
      )}
    </div>
  );
}

export default AuditFilters;
