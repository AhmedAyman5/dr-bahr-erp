// التنبيهات (GET /reports/fleet-alerts): what expired or comes soon, for the vehicles that are not «متوقفة»: vehicle
// documents, the drivers' licences, the next service by date or by km. Filters: خلال كام يوم (1 - 3650) · قبلها بكام
// كيلو (1 - 1,000,000) — whole numbers, applied 400 ms after typing, anything else is never sent (the last answer
// stays) — and الفرع. One line per row, in the server's order (the most urgent first): red when it already ended,
// amber otherwise; a row opens the vehicle (or the employees page for a driving licence). fleet-reports.txt 2.
import { CircleAlert, TriangleAlert } from "lucide-react";
import EmptyState from "../../../components/ui/EmptyState";
import Input from "../../../components/ui/Input";
import PageLink from "../../../components/ui/PageLink";
import PrintHeader from "../../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../../components/reports/ReportFrame";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import useDebouncedCallback from "../../../hooks/useDebouncedCallback";
import useReport from "../../../hooks/useReport";
import useReportExport from "../../../hooks/useReportExport";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatCount, formatNumber } from "../../../utils/format";
import { hasReport, isReportReady } from "../../../utils/reports";
import {
  ALERTS_EXCEL_COLUMNS,
  MAX_DAYS,
  MAX_KM,
  NUMBER_ERROR,
  alertDetail,
  alertPath,
  alertText,
  alertsLines,
  getFleetErrorMessage,
  isValidWhole,
} from "../fleetReportRows";
import { getFleetAlerts } from "../fleetReportsApi";

const TITLE = "تنبيهات الأسطول";

function AlertLine({ row }) {
  const Icon = row.expired ? CircleAlert : TriangleAlert;
  const tone = row.expired ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-amber-50 text-amber-800";
  return (
    <li className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${tone}`}>
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div>
        <PageLink to={alertPath(row)} className="font-semibold hover:underline">
          {alertText(row)}
        </PageLink>
        <p className="text-xs text-slate-600">{alertDetail(row)}</p>
      </div>
    </li>
  );
}

function FleetAlertsTab({ lists, filters, defaults, onChange, noBranch, onFilterNotFound }) {
  const user = useSessionUser();
  const report = useReport(() => getFleetAlerts(filters), [filters.days, filters.km, filters.branchId], {
    noBranch,
    onFilterNotFound,
    errorMessage: getFleetErrorMessage,
  });
  const exporter = useReportExport();
  // Only a valid number is applied (and sent), 400 ms after the last key.
  const applyDays = useDebouncedCallback((text) => {
    if (isValidWhole(text, MAX_DAYS)) onChange({ days: String(Number(text.trim())) });
  }, 400);
  const applyKm = useDebouncedCallback((text) => {
    if (isValidWhole(text, MAX_KM)) onChange({ km: String(Number(text.trim())) });
  }, 400);

  const filtersSet = Boolean(filters.branchId) || filters.daysText !== defaults.daysText || filters.kmText !== defaults.kmText;
  const lines = alertsLines(user, lists, filters, report.data);
  const daysError = isValidWhole(filters.daysText, MAX_DAYS) ? "" : NUMBER_ERROR;
  const kmError = isValidWhole(filters.kmText, MAX_KM) ? "" : NUMBER_ERROR;

  function changeDays(text) {
    onChange({ daysText: text });
    applyDays(text);
  }

  function changeKm(text) {
    onChange({ kmText: text });
    applyKm(text);
  }

  function clearFilters() {
    applyDays.cancel();
    applyKm.cancel();
    const { days, daysText, km, kmText } = defaults;
    onChange({ branchId: "", days, daysText, km, kmText });
  }

  function exportExcel() {
    exporter.run({ fileName: "تنبيهات الأسطول", title: TITLE, lines, columns: ALERTS_EXCEL_COLUMNS, rows: report.data.rows });
  }

  function renderSummary() {
    const { count, rows } = report.data;
    const expired = rows.filter((row) => row.expired).length;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span className={count > 0 ? "font-semibold text-amber-700" : ""}>{formatCount(count, "تنبيه", "تنبيهات")}</span>
        {expired > 0 && <span className="font-semibold text-red-700">منهم {formatNumber(expired)} خلص أو فات ميعاده</span>}
      </span>
    );
  }

  function renderReport(data) {
    if (data.rows.length === 0) {
      return <EmptyState tone="success" message="مفيش حاجة خلصت أو قربت تخلص ✓" />;
    }
    return (
      <ul className="grid gap-2">
        {data.rows.map((row, index) => (
          <AlertLine key={`${row.kind}-${row.vehicle?.id}-${row.driver?.id ?? ""}-${index}`} row={row} />
        ))}
      </ul>
    );
  }

  return (
    <div>
      <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
        <Input
          label="خلال كام يوم"
          value={filters.daysText}
          onChange={(event) => changeDays(event.target.value)}
          inputMode="numeric"
          dir="ltr"
          error={daysError}
        />
        <Input
          label="الصيانة قبلها بكام كيلو"
          value={filters.kmText}
          onChange={(event) => changeKm(event.target.value)}
          inputMode="numeric"
          dir="ltr"
          error={kmError}
        />
        <ReportScopeFilters
          branches={lists.branches}
          warehouses={[]}
          value={filters}
          onChange={({ branchId }) => onChange({ branchId })}
        />
      </FiltersCard>
      <PrintHeader title={TITLE} lines={lines} />
      <ReportBar
        summary={hasReport(report, noBranch) && renderSummary()}
        ready={isReportReady(report, noBranch)}
        exporter={exporter}
        onExport={exportExcel}
      />
      <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل التنبيهات...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default FleetAlertsTab;
