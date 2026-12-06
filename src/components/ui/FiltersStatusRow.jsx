// The row under the filters of a report that keeps its last answer on screen (dimmed) while a filter change loads:
// "مسح الفلاتر" (when a filter is set) + "جارٍ التحديث..." (while loading). Nothing when neither applies.
// Usage: <FiltersStatusRow filtersSet={filtersSet} onClear={clearFilters} loading={loading} />
// (the page dims the old answer itself: <div className={loading ? "opacity-60" : ""}>…</div>)
import ClearFiltersButton from "./ClearFiltersButton";

function FiltersStatusRow({ filtersSet, onClear, loading }) {
  if (!filtersSet && !loading) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {filtersSet && <ClearFiltersButton onClick={onClear} />}
      {loading && <span className="text-sm text-slate-500">جارٍ التحديث...</span>}
    </div>
  );
}

export default FiltersStatusRow;
