// The search box + the filter of a count sheet (DRAFT and POSTED). Client side: the whole sheet is loaded.
// filters = DRAFT_FILTERS or POSTED_FILTERS (countForm.js). shown / total = rows on screen / all lines.
// hint (optional) = a gray note at the end (the DRAFT sheet's keyboard tip).
import SearchInput from "../../../components/ui/SearchInput";
import Select from "../../../components/ui/Select";
import { formatNumber } from "../../../utils/format";

function SheetToolbar({ search, onSearchChange, filter, onFilterChange, filters, shown, total, hint }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <SearchInput value={search} onChange={onSearchChange} placeholder="بحث باسم الصنف أو الكود" />
      <Select
        aria-label="عرض"
        className="w-44"
        value={filter}
        onChange={(event) => onFilterChange(event.target.value)}
        options={filters}
      />
      {shown !== total && (
        <span className="text-sm text-slate-500">
          يظهر {formatNumber(shown)} من {formatNumber(total)}
        </span>
      )}
      {hint && <span className="ms-auto text-sm text-slate-500">{hint}</span>}
    </div>
  );
}

export default SheetToolbar;
