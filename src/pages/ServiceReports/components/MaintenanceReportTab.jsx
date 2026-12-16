// تقرير الصيانة (GET /reports/maintenance): how the maintenance is going and what it costs us. Filters: من / إلى
// (optional here: empty = every period) + PeriodPresets · الفرع · الفني (employees.view or users.manage). Cards:
// اتستلم · اتسلم · اتلغى · في الضمان · متوسط أيام التسليم · تكلفة الضمان (only when the server sent it: cost.view) ·
// أجرة اتحصلت (chargedNet, before tax). «حسب الحالة» / «حسب النتيجة» (every key, 0 too) and the orders open NOW
// (the dates don't touch that list; a row → the order). service-reports.txt 2, READ_FIRST PART 4 B.
import DataTable from "../../../components/ui/DataTable";
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import EmptyState from "../../../components/ui/EmptyState";
import PageLink from "../../../components/ui/PageLink";
import Select from "../../../components/ui/Select";
import StatusBadge from "../../../components/ui/StatusBadge";
import SectionCard from "../../../components/documents/SectionCard";
import PeriodPresets from "../../../components/reports/PeriodPresets";
import PrintHeader from "../../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../../components/reports/ReportFrame";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import useDateRangeFilter from "../../../hooks/useDateRangeFilter";
import useReport from "../../../hooks/useReport";
import useReportExport from "../../../hooks/useReportExport";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatCount, formatDay, formatMoney, formatNumber } from "../../../utils/format";
import { MAINTENANCE_RESULTS, MAINTENANCE_STATUSES } from "../../../utils/labels";
import { hasReport, isReportReady } from "../../../utils/reports";
import { countRows, getServiceErrorMessage, hasCost, maintenanceExcelSections, maintenanceLines } from "../serviceReportRows";
import { getMaintenanceReport } from "../serviceReportsApi";

const TITLE = "تقرير الصيانة";

function Card({ label, value, hint, strong = false }) {
  return (
    <div className="rounded-card border border-surface-border bg-surface shadow-card p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p dir="ltr" className={`mt-1 text-end text-2xl font-bold ${strong ? "text-primary" : "text-slate-900"}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const COUNT_COLUMNS = [
  { key: "label", label: "", render: (row) => row.label },
  { key: "count", label: "العدد", render: (row) => <span className="font-semibold">{formatNumber(row.count)}</span> },
];

const OPEN_COLUMNS = [
  {
    key: "code",
    label: "الأمر",
    render: (row) => (
      <PageLink to={`/maintenance-orders/${row.id}`} dir="ltr" className="font-medium text-primary hover:underline">
        {row.code}
      </PageLink>
    ),
  },
  { key: "customer", label: "العميل", render: (row) => row.customer?.name ?? "-" },
  { key: "product", label: "الجهاز", render: (row) => row.product?.name ?? "-" },
  { key: "status", label: "الحالة", render: (row) => <StatusBadge status={row.status} labels={MAINTENANCE_STATUSES} /> },
  { key: "receivedDate", label: "الاستلام", render: (row) => formatDay(row.receivedDate) },
  { key: "expectedDate", label: "التاريخ المتوقع", render: (row) => (row.expectedDate ? formatDay(row.expectedDate) : "-") },
  {
    key: "daysOpen",
    label: "عندنا من",
    render: (row) => (
      <span className="inline-flex flex-wrap items-center gap-2 whitespace-nowrap">
        {formatCount(row.daysOpen, "يوم", "أيام")}
        {row.late && (
          <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">متأخر</span>
        )}
      </span>
    ),
  },
];

function MaintenanceReportTab({ lists, filters, defaults, onChange, noBranch, onFilterNotFound }) {
  const user = useSessionUser();
  const dateRange = useDateRangeFilter((dates) => onChange(dates), {
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
  });
  const report = useReport(
    () => getMaintenanceReport(filters),
    [filters.dateFrom, filters.dateTo, filters.branchId, filters.technicianId],
    { noBranch, onFilterNotFound, errorMessage: getServiceErrorMessage },
  );
  const exporter = useReportExport();
  const lines = maintenanceLines(user, lists, filters);
  const filtersSet =
    Boolean(filters.branchId || filters.technicianId) ||
    dateRange.dates.dateFrom !== defaults.dateFrom ||
    dateRange.dates.dateTo !== defaults.dateTo;

  // The technicians follow the chosen branch.
  const technicianOptions = (lists.employees ?? [])
    .filter((employee) => !filters.branchId || employee.branchId === filters.branchId)
    .map((employee) => ({ value: employee.id, label: employee.fullName }));

  function changeScope(changes) {
    const technician = (lists.employees ?? []).find((item) => item.id === filters.technicianId);
    const keep = !changes.branchId || technician?.branchId === changes.branchId;
    onChange({ branchId: changes.branchId, ...(keep ? {} : { technicianId: "" }) });
  }

  function clearFilters() {
    onChange({ branchId: "", technicianId: "" });
    dateRange.set({ dateFrom: defaults.dateFrom, dateTo: defaults.dateTo });
  }

  function exportExcel() {
    exporter.run({ fileName: "تقرير الصيانة", title: TITLE, lines, sections: maintenanceExcelSections(report.data) });
  }

  function renderSummary() {
    const data = report.data;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span>اتستلم {formatCount(data.received, "أمر", "أوامر")}</span>
        <span className="font-bold text-slate-900">مفتوح دلوقتي {formatCount(data.open.length, "أمر", "أوامر")}</span>
      </span>
    );
  }

  function renderReport(data) {
    const withCost = hasCost(data.warranty);
    return (
      <>
        <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4 print:grid-cols-4">
          <Card label="اتستلم" value={formatNumber(data.received)} hint="الأوامر اللي اتفتحت في الفترة" />
          <Card label="اتسلم" value={formatNumber(data.delivered)} hint="الأجهزة اللي رجعت للعميل" />
          <Card label="اتلغى" value={formatNumber(data.cancelled)} />
          <Card label="في الضمان" value={formatNumber(data.underWarranty)} hint="من اللي اتستلم، من غير الملغي" />
          <Card
            label="متوسط أيام التسليم"
            value={data.avgDaysToDeliver === null ? "—" : data.avgDaysToDeliver}
            hint="من الاستلام للتسليم"
          />
          {withCost && (
            <Card
              label="تكلفة الضمان"
              value={formatMoney(data.warranty.totalCost)}
              hint={`قطع غيار ${formatCount(data.warranty.orders, "أمر", "أوامر")} في الضمان اتسلموا`}
            />
          )}
          <Card label="أجرة اتحصلت" value={formatMoney(data.chargedNet)} hint="فواتير الأجرة المرحّلة، قبل الضريبة" strong />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 print:grid-cols-2">
          <SectionCard title="حسب الحالة">
            <DataTable columns={COUNT_COLUMNS} rows={countRows(data.byStatus, MAINTENANCE_STATUSES)} rowKey="key" dense />
          </SectionCard>
          <SectionCard title="حسب النتيجة">
            <DataTable columns={COUNT_COLUMNS} rows={countRows(data.byResult, MAINTENANCE_RESULTS)} rowKey="key" dense />
          </SectionCard>
        </div>
        <SectionCard title="الأوامر المفتوحة دلوقتي">
          <p className="mb-3 text-xs text-slate-500">الأجهزة اللي عندنا دلوقتي، مهما كان تاريخ استلامها: الفترة مش بتأثر على القايمة دي.</p>
          {data.open.length === 0 ? (
            <EmptyState tone="success" message="مفيش أجهزة مستنية عندنا دلوقتي ✓" />
          ) : (
            <DataTable columns={OPEN_COLUMNS} rows={data.open} dense rowClassName={(row) => (row.late ? "bg-red-50" : "")} />
          )}
        </SectionCard>
      </>
    );
  }

  return (
    <div>
      <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
        <DateRangeInputs range={dateRange} />
        <PeriodPresets range={dateRange} className="sm:col-span-2" />
        <ReportScopeFilters branches={lists.branches} warehouses={[]} value={filters} onChange={changeScope} />
        {lists.employees && (
          <Select
            label="الفني"
            value={filters.technicianId}
            onChange={(event) => onChange({ technicianId: event.target.value })}
            options={technicianOptions}
            placeholder="كل الفنيين"
          />
        )}
      </FiltersCard>
      <PrintHeader title={TITLE} lines={lines} />
      <ReportBar
        summary={hasReport(report, noBranch) && renderSummary()}
        ready={isReportReady(report, noBranch)}
        exporter={exporter}
        onExport={exportExcel}
      />
      <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل تقرير الصيانة...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default MaintenanceReportTab;
