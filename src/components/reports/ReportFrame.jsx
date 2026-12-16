// The shared frame of a Week 6 report screen (used by pages/StockReports (each tab) and pages/TradeReports):
//   FiltersCard  — the white filters card (hidden in print) + "مسح الفلاتر" / "جارٍ التحديث..." under it.
//   ReportBar    — the line above the report: a summary on the start side, طباعة / تصدير Excel on the end side, and
//                  the export error under it.
//   ReportBody   — the report itself: the first load → LoadingState; an error → ErrorState (retry); a scoped user
//                  without a branch → nothing (the filters say it); else the answer, dimmed while a filter loads,
//                  + the print-only last line (components/print/PrintCredit).
// Usage (report = hooks/useReport, exporter = hooks/useReportExport):
//   <FiltersCard filtersSet={filtersSet} onClear={clear} loading={report.loading}>…grid items…</FiltersCard>
//   <PrintHeader title={TITLE} lines={lines} />
//   <ReportBar summary={hasReport(report, noBranch) && renderSummary()} ready={isReportReady(report, noBranch)}
//     exporter={exporter} onExport={exportExcel} />
//   <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ التحميل...">{(data) => <Table data={data} />}</ReportBody>
import Alert from "../ui/Alert";
import PrintCredit from "../print/PrintCredit";
import ErrorState from "../ui/ErrorState";
import FiltersStatusRow from "../ui/FiltersStatusRow";
import LoadingState from "../ui/LoadingState";
import ReportActions from "./ReportActions";

export function FiltersCard({ children, filtersSet, onClear, loading }) {
  return (
    <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4 print:hidden">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
      <FiltersStatusRow filtersSet={filtersSet} onClear={onClear} loading={loading} />
    </div>
  );
}

// summary = null while there is no answer to sum up. ready = the report is on screen and not loading (else the
// buttons are disabled with the reason).
export function ReportBar({ summary, ready, exporter, onExport }) {
  return (
    <div className="mb-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-700">{summary}</div>
        <ReportActions onExport={onExport} exporting={exporter.exporting} disabled={!ready} />
      </div>
      {exporter.error && (
        <Alert type="error" className="mt-3 print:hidden" onClose={exporter.clearError}>
          {exporter.error}
        </Alert>
      )}
    </div>
  );
}

export function ReportBody({ report, noBranch, loadingText, children }) {
  if (noBranch) return null;
  if (report.error) return <ErrorState message={report.error} onRetry={report.reload} />;
  if (!report.data) return <LoadingState message={loadingText} />;
  return (
    <div className={report.loading ? "opacity-60" : ""}>
      {children(report.data)}
      <PrintCredit />
    </div>
  );
}
