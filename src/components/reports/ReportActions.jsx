// The two buttons of a report, for the PageHeader action slot (hidden in print): "طباعة" (window.print(): the
// print CSS shows only the report + its PrintHeader) and "تصدير Excel" (onExport: utils/excelExport.js).
// disabled = nothing to print / export yet (loading, an error, no answer): both disabled with the reason.
// The page shows an export failure itself (Alert "تعذر تصدير الملف، حاول تاني").
// Usage: <ReportActions onExport={exportValue} exporting={exporting} disabled={!data || loading || Boolean(error)} />
import { FileSpreadsheet, Printer } from "lucide-react";
import Button from "../ui/Button";

const WAIT_TITLE = "استنى لما التقرير يحمل";

function ReportActions({ onExport, exporting = false, disabled = false }) {
  const title = disabled ? WAIT_TITLE : undefined;
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button variant="secondary" onClick={() => window.print()} disabled={disabled} title={title}>
        <Printer size={16} />
        طباعة
      </Button>
      <Button variant="secondary" onClick={onExport} loading={exporting} disabled={disabled} title={title}>
        {!exporting && <FileSpreadsheet size={16} />}
        تصدير Excel
      </Button>
    </div>
  );
}

export default ReportActions;
