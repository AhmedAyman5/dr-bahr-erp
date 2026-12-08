// The من تاريخ / إلى تاريخ filter of a paginated list (document lists, حركات المخزون) or a report (pages/TradeReports).
// The two DateInputs keep what the user picked ("YYYY-MM-DD") + DateInput's invalid flags. The range is passed to
// `apply` ONLY when both dates are valid and من ≤ إلى; while a date is half typed / impossible or the range ends
// before it starts nothing is sent (the list keeps the last valid range), and من shows "تاريخ البداية بعد تاريخ النهاية".
// Which value the API function sends (a plain day or the local day boundaries) depends on the column: utils/dates.js.
//
// Usage:
//   const dateRange = useDateRangeFilter((dates) => setFilters(dates)); // dates = { dateFrom, dateTo }
//   <DateRangeInputs range={dateRange} />    // components/ui/DateRangeInputs (inside the filters grid)
//   dateRange.touched                         // a date typed (even an invalid one) → show "مسح الفلاتر"
//   dateRange.clear();                        // "مسح الفلاتر": empty dates + fresh DateInputs (half-typed text goes)
//                                             // — the page resets its own filters (setFilters(NO_FILTERS))
//
//   // Optional starting dates (default: none), e.g. a report that starts on the current month:
//   const dateRange = useDateRangeFilter(apply, { dateFrom: "2026-12-01", dateTo: "2026-12-08" });
//   // The page's own filters start with the same dates (apply is not called for them).
//   dateRange.set({ dateFrom: "2026-11-01", dateTo: "2026-11-30" });
//                                             // both dates at once (a report's "مسح الفلاتر" back to its defaults,
//                                             // a month row → its days): the invalid flags cleared, fresh DateInputs,
//                                             // and apply(dates) called (the caller passes a valid range)
import { useState } from "react";

const DATE_RANGE_ERROR = "تاريخ البداية بعد تاريخ النهاية";
const NO_DATES = { dateFrom: "", dateTo: "" };
const NOT_INVALID = { dateFrom: false, dateTo: false };

function useDateRangeFilter(apply, initialDates = NO_DATES) {
  const [dates, setDates] = useState(initialDates);
  const [invalidDates, setInvalidDates] = useState(NOT_INVALID);
  // A new key gives fresh DateInputs: "مسح الفلاتر" also clears a half-typed date.
  const [inputsKey, setInputsKey] = useState(0);

  const error = dates.dateFrom && dates.dateTo && dates.dateFrom > dates.dateTo ? DATE_RANGE_ERROR : "";
  const touched = Boolean(dates.dateFrom || dates.dateTo || invalidDates.dateFrom || invalidDates.dateTo);

  // name = "dateFrom" | "dateTo"; value + { invalid } = DateInput's onChange.
  function change(name, value, { invalid }) {
    const nextDates = { ...dates, [name]: value };
    const nextInvalid = { ...invalidDates, [name]: invalid };
    setDates(nextDates);
    setInvalidDates(nextInvalid);
    if (nextInvalid.dateFrom || nextInvalid.dateTo) return;
    if (nextDates.dateFrom && nextDates.dateTo && nextDates.dateFrom > nextDates.dateTo) return;
    apply(nextDates);
  }

  function clear() {
    setDates(NO_DATES);
    setInvalidDates(NOT_INVALID);
    setInputsKey((key) => key + 1);
  }

  function set(nextDates) {
    const both = { dateFrom: nextDates.dateFrom ?? "", dateTo: nextDates.dateTo ?? "" };
    setDates(both);
    setInvalidDates(NOT_INVALID);
    setInputsKey((key) => key + 1);
    apply(both);
  }

  return { dates, error, touched, inputsKey, change, clear, set };
}

export default useDateRangeFilter;
