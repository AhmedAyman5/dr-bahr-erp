// The answer of one Week 6 report (used by pages/StockReports (each tab) and pages/TradeReports): useLoadData with
// the report error texts (utils/reports.js getReportErrorMessage).
// - noBranch (a scoped user without a branch): nothing is asked (the server would answer 403); data stays null.
// - a 404 (a filter id that no longer exists) → onFilterNotFound() (the page loads its lists again) + the error.
// Usage: const report = useReport(() => getReorder(filters), [filters.branchId, filters.warehouseId],
//          { noBranch, onFilterNotFound: lists.refresh });
//        → useLoadData's { data, loading, error, reload, ... } (render it with components/reports/ReportFrame).
import { isNotFoundError } from "../utils/errors";
import { getReportErrorMessage } from "../utils/reports";
import useLoadData from "./useLoadData";

function useReport(loadReport, deps, { noBranch, onFilterNotFound }) {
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

export default useReport;
