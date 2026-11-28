// The من تاريخ / إلى تاريخ inputs of a list's filters (two cells of the filters grid).
// range = what hooks/useDateRangeFilter returns: the dates, the "من > إلى" error (under من) and the key that gives
// fresh inputs after "مسح الفلاتر".
// Usage:
//   const dateRange = useDateRangeFilter((dates) => setFilters(dates));
//   <div className="grid ...">  ...other filters...  <DateRangeInputs range={dateRange} /></div>
import DateInput from "./DateInput";

function DateRangeInputs({ range }) {
  return (
    <>
      <DateInput
        key={`from-${range.inputsKey}`}
        label="من تاريخ"
        value={range.dates.dateFrom}
        onChange={(value, flags) => range.change("dateFrom", value, flags)}
        error={range.error}
      />
      <DateInput
        key={`to-${range.inputsKey}`}
        label="إلى تاريخ"
        value={range.dates.dateTo}
        onChange={(value, flags) => range.change("dateTo", value, flags)}
      />
    </>
  );
}

export default DateRangeInputs;
