// The report of one tab (a page-only hook): useLoadData with the report error texts (utils/reports.js).
// - noBranch (a scoped user without a branch): nothing is asked (the server would answer 403); data stays null.
// - a 404 (a filter id that no longer exists) → onFilterNotFound() (the page loads its lists again) + the error.
// Usage: const report = useStockReport(() => getReorder(filters), [filters.branchId, filters.warehouseId], options);
import useLoadData from "../../hooks/useLoadData";
import { isNotFoundError } from "../../utils/errors";
import { getReportErrorMessage } from "../../utils/reports";

function useStockReport(loadReport, deps, { noBranch, onFilterNotFound }) {
  return useLoadData(
    async () => {
      if (noBranch) return null;
      try {
        return await loadReport();
      } catch (err) {
        if (isNotFoundError(err)) onFilterNotFound();
        throw err;
      }
    },
    [...deps, noBranch],
    { errorMessage: getReportErrorMessage },
  );
}

export default useStockReport;
