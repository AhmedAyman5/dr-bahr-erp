// The "تصدير Excel" state of one report screen (used by pages/StockReports (each tab) and pages/TradeReports):
// exporting (the button's spinner) + the Arabic error (shown by components/reports/ReportFrame ReportBar).
// Usage: const exporter = useReportExport();  exporter.run({ fileName, title, lines, columns, rows });
//        (the options of utils/excelExport.js exportToExcel)
import { useState } from "react";
import { exportToExcel } from "../utils/excelExport";

const EXPORT_ERROR = "تعذر تصدير الملف، حاول تاني";

function useReportExport() {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  async function run(options) {
    setError("");
    setExporting(true);
    try {
      await exportToExcel(options);
    } catch {
      setError(EXPORT_ERROR);
    } finally {
      setExporting(false);
    }
  }

  return { exporting, error, clearError: () => setError(""), run };
}

export default useReportExport;
