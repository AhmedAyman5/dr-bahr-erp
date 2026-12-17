// A MONTH field (Week 11): the value is "YYYY-MM" ("2026-11"), the user sees the Arabic month name ("نوفمبر 2026").
// One Select of months, the NEWEST first (the months people pick are the recent ones). Use it for every month field
// (a bonus / penalty, an advance's first deduction, a payroll, the month filters).
//
// Usage:
//   <MonthInput label="الشهر" required value={form.month} onChange={(month) => change({ month })} error={errors.month} />
//   <MonthInput label="الشهر" value={filters.month} onChange={(month) => setFilters({ month })} placeholder="كل الشهور" />
//   <MonthInput label="الشهر" max={currentMonth()} … />   // no month after this one (a payroll)
//
// - onChange gets the value itself ("2026-11", or "" for the placeholder), not the event.
// - The months listed: from `max` (default: 12 months after this month) down to `min` (default: 36 months before
//   this month). A saved value outside that range (an old record) is added, so it still shows.
// - Same label / required / error / disabled look as Select (the page is RTL: nothing to flip).
import Select from "./Select";
import { addMonths, currentMonth } from "../../utils/dates";
import { formatMonth } from "../../utils/format";

const MONTHS_AHEAD = 12;
const MONTHS_BACK = 36;
const MONTH_PATTERN = /^\d{4}-\d{2}$/;

// ["2027-12", …, "2023-12"] → [{ value, label: "ديسمبر 2027" }, …], + the value when it is outside the range.
function monthOptions(max, min, value) {
  const options = [];
  for (let month = max; month >= min; month = addMonths(month, -1)) {
    options.push({ value: month, label: formatMonth(month) });
  }
  if (MONTH_PATTERN.test(value) && !options.some((option) => option.value === value)) {
    options.push({ value, label: formatMonth(value) });
    options.sort((a, b) => b.value.localeCompare(a.value));
  }
  return options;
}

function MonthInput({
  label,
  value = "",
  onChange,
  max,
  min,
  placeholder = "اختار الشهر",
  required = false,
  error,
  disabled = false,
  className = "",
  ...rest
}) {
  const now = currentMonth();
  const last = max || addMonths(now, MONTHS_AHEAD);
  const first = min || addMonths(now, -MONTHS_BACK);
  return (
    <Select
      {...rest}
      label={label}
      required={required}
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      options={monthOptions(last, first, value)}
      placeholder={placeholder}
      error={error}
      readOnly={disabled}
      className={className}
    />
  );
}

export default MonthInput;
