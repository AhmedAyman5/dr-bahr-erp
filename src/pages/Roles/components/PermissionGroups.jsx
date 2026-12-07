// The permission checkboxes of the role form: one card per group of GET /permissions (in its order), 2 columns on
// wide screens. Each card: "تحديد الكل" (checked / unchecked / indeterminate) + the group name + "N / M", then one
// checkbox per permission (text = label, value = key).
// Usage:
//   <PermissionGroups groups={groups} checked={form.permissions} onToggle={(keys, checked) => ...} disabled={saving} />
//   onToggle gets the keys to tick / untick: one item's key, or every key of a group.

const CHECKBOX_CLASS = "h-4 w-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed";

function PermissionGroup({ group, checked, onToggle, disabled }) {
  const keys = group.items.map((item) => item.key);
  const checkedCount = keys.filter((key) => checked.has(key)).length;
  const allChecked = checkedCount === keys.length;
  const someChecked = checkedCount > 0 && !allChecked;

  return (
    <fieldset className="rounded-lg border border-slate-200 p-3">
      <legend className="sr-only">{group.group}</legend>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <h3 className="text-sm font-semibold text-slate-900">
          {group.group}{" "}
          <span className="text-xs font-normal text-slate-500">
            (<bdi dir="ltr">{`${checkedCount} / ${keys.length}`}</bdi>)
          </span>
        </h3>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
          <input
            type="checkbox"
            className={CHECKBOX_CLASS}
            checked={allChecked}
            // A browser checkbox has no "indeterminate" attribute: it is set on the element itself.
            ref={(element) => {
              if (element) element.indeterminate = someChecked;
            }}
            onChange={(event) => onToggle(keys, event.target.checked)}
            disabled={disabled}
            aria-label={`تحديد الكل: ${group.group}`}
          />
          تحديد الكل
        </label>
      </div>
      <div className="space-y-1.5">
        {group.items.map((item) => (
          <label key={item.key} className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className={`${CHECKBOX_CLASS} mt-0.5`}
              value={item.key}
              checked={checked.has(item.key)}
              onChange={(event) => onToggle([item.key], event.target.checked)}
              disabled={disabled}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PermissionGroups({ groups, checked, onToggle, disabled = false }) {
  const checkedSet = new Set(checked);
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {groups.map((group) => (
        <PermissionGroup
          key={group.group}
          group={group}
          checked={checkedSet}
          onToggle={onToggle}
          disabled={disabled}
        />
      ))}
    </div>
  );
}

export default PermissionGroups;
