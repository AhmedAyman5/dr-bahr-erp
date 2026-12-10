// تكلفة الأسطول (GET /reports/fleet-costs): what every vehicle cost and how far it went in a period. Filters: من /
// إلى (the current month to start) + PeriodPresets · الفرع · العربية (vehicles.view). One row per vehicle + «الإجمالي»
// (data.totals: its ratios are the server's, computed from the totals). null (fewer than 2 readings / fills) → «—».
// «لتر / 100 كم» is shown big: the number the owner watches (a jump = look for stolen fuel). fleet-reports.txt 1.
import DataTable from "../../../components/ui/DataTable";
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import EmptyState from "../../../components/ui/EmptyState";
import PageLink from "../../../components/ui/PageLink";
import SearchSelect from "../../../components/ui/SearchSelect";
import StackedCell from "../../../components/ui/StackedCell";
import PeriodPresets from "../../../components/reports/PeriodPresets";
import PrintHeader from "../../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../../components/reports/ReportFrame";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import useDateRangeFilter from "../../../hooks/useDateRangeFilter";
import useReport from "../../../hooks/useReport";
import useReportExport from "../../../hooks/useReportExport";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatCount, formatMoney, formatNumber } from "../../../utils/format";
import { hasReport, isReportReady } from "../../../utils/reports";
import { COSTS_EXCEL_COLUMNS, costsExcelRows, costsLines, getFleetErrorMessage, orDash } from "../fleetReportRows";
import { getFleetCosts } from "../fleetReportsApi";

const TITLE = "تقرير تكلفة الأسطول";

function Money({ value, strong = false }) {
  return (
    <span dir="ltr" className={`whitespace-nowrap ${strong ? "font-bold" : ""}`}>
      {orDash(value, formatMoney)}
    </span>
  );
}

const COLUMNS = [
  {
    key: "vehicle",
    label: "العربية",
    render: (row) =>
      row.isTotal ? (
        <span className="font-bold">الإجمالي</span>
      ) : (
        <StackedCell
          main={
            <PageLink to={`/vehicles/${row.vehicle.id}`} className="font-medium text-primary hover:underline">
              {row.vehicle.plateNumber}
            </PageLink>
          }
          sub={[row.driver?.fullName ?? "بدون سواق", row.branch?.name].filter(Boolean).join(" · ")}
        />
      ),
  },
  { key: "fuel", label: "بنزين", render: (row) => <Money value={row.fuel} /> },
  { key: "maintenance", label: "صيانة", render: (row) => <Money value={row.maintenance} /> },
  { key: "licenses", label: "رخص وتأمين", render: (row) => <Money value={row.licenses} /> },
  { key: "other", label: "أخرى", render: (row) => <Money value={row.other} /> },
  { key: "totalExpenses", label: "الإجمالي", render: (row) => <Money value={row.totalExpenses} strong /> },
  {
    key: "km",
    label: "كم / لتر",
    render: (row) => (
      <StackedCell
        main={<span className="whitespace-nowrap">{orDash(row.km, (km) => `${formatNumber(km)} كم`)}</span>}
        sub={<span className="whitespace-nowrap">{orDash(row.liters, (liters) => `${formatMoney(liters)} لتر`)}</span>}
      />
    ),
  },
  {
    key: "fuelPer100Km",
    label: "لتر / 100 كم",
    render: (row) => (
      <span dir="ltr" className="whitespace-nowrap text-lg font-bold text-primary">
        {orDash(row.fuelPer100Km, formatMoney)}
      </span>
    ),
  },
  { key: "costPerKm", label: "تكلفة الكيلو", render: (row) => <Money value={row.costPerKm} /> },
  {
    key: "netSales",
    label: "صافي المبيعات",
    render: (row) => (
      <StackedCell main={<Money value={row.netSales} />} sub={formatCount(row.invoicesCount, "فاتورة", "فواتير")} />
    ),
  },
];

function FleetCostsTab({ lists, filters, defaults, onChange, noBranch, onFilterNotFound }) {
  const user = useSessionUser();
  const dateRange = useDateRangeFilter((dates) => onChange(dates), {
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
  });
  const report = useReport(
    () => getFleetCosts(filters),
    [filters.dateFrom, filters.dateTo, filters.branchId, filters.vehicleId],
    { noBranch, onFilterNotFound, errorMessage: getFleetErrorMessage },
  );
  const exporter = useReportExport();
  const lines = costsLines(user, lists, filters, lists.vehicles);
  const filtersSet =
    Boolean(filters.branchId || filters.vehicleId) ||
    dateRange.dates.dateFrom !== defaults.dateFrom ||
    dateRange.dates.dateTo !== defaults.dateTo;

  // The العربية options follow the chosen branch.
  const vehicleOptions = (lists.vehicles ?? [])
    .filter((vehicle) => !filters.branchId || vehicle.branchId === filters.branchId)
    .map((vehicle) => ({ value: vehicle.id, label: `${vehicle.plateNumber} — ${vehicle.name}`, keywords: vehicle.code }));

  function changeScope(changes) {
    const vehicle = (lists.vehicles ?? []).find((item) => item.id === filters.vehicleId);
    const keepVehicle = !changes.branchId || vehicle?.branchId === changes.branchId;
    onChange({ branchId: changes.branchId, ...(keepVehicle ? {} : { vehicleId: "" }) });
  }

  function clearFilters() {
    onChange({ branchId: "", vehicleId: "" });
    dateRange.set({ dateFrom: defaults.dateFrom, dateTo: defaults.dateTo });
  }

  function exportExcel() {
    exporter.run({ fileName: "تكلفة الأسطول", title: TITLE, lines, columns: COSTS_EXCEL_COLUMNS, rows: costsExcelRows(report.data) });
  }

  function renderSummary() {
    const { rows, totals } = report.data;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span>{formatCount(rows.length, "عربية", "عربيات")}</span>
        <span className="font-bold text-slate-900">
          إجمالي المصروفات <span dir="ltr">{formatMoney(totals.totalExpenses)}</span>
        </span>
        <span>
          لتر / 100 كم <span dir="ltr">{orDash(totals.fuelPer100Km, formatMoney)}</span>
        </span>
      </span>
    );
  }

  function renderReport(data) {
    if (data.rows.length === 0) {
      return <EmptyState message="مفيش عربيات أو مصروفات في الفترة دي" />;
    }
    const rows = [
      ...data.rows.map((row) => ({ ...row, rowId: row.vehicle.id })),
      { ...data.totals, rowId: "total", isTotal: true },
    ];
    return (
      <>
        <DataTable
          columns={COLUMNS}
          rows={rows}
          rowKey="rowId"
          dense
          rowClassName={(row) => (row.isTotal ? "bg-slate-50 font-semibold" : "")}
        />
        <p className="mt-2 text-xs text-slate-500">
          «—» = مفيش قرايات كفاية في الفترة. لتر / 100 كم «تفويلة لتفويلة»: لترات كل التفويلات ما عدا الأولى ÷ الكيلومترات
          بين أول تفويلة وآخر تفويلة × 100.
        </p>
      </>
    );
  }

  return (
    <div>
      <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
        <DateRangeInputs range={dateRange} />
        <PeriodPresets range={dateRange} className="sm:col-span-2" />
        <ReportScopeFilters branches={lists.branches} warehouses={[]} value={filters} onChange={changeScope} />
        {lists.vehicles && (
          <SearchSelect
            label="العربية"
            value={filters.vehicleId}
            onChange={(vehicleId) => onChange({ vehicleId })}
            options={vehicleOptions}
            emptyLabel="كل العربيات"
            placeholder="كل العربيات"
            missingLabel="عربية محذوفة"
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
      <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل تكلفة الأسطول...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default FleetCostsTab;
