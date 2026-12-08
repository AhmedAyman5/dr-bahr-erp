// The "تصدير Excel" state of one tab (a page-only hook): exporting (the button's spinner) + the Arabic error.
// Usage: const exporter = useReportExport();  exporter.run({ fileName, title, lines, columns, rows });
import { useState } from "react";
import { exportToExcel } from "../../utils/excelExport";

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
