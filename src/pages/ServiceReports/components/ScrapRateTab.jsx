// نسبة الهالك (GET /reports/scrap-rate): which product breaks the most, and whose goods they were. Filters: من / إلى
// (REQUIRED: the current month to start, + PeriodPresets; a missing date → nothing asked) · الفرع · التصنيف · الصنف
// (products.view) · المورد المسؤول (suppliers.view). One row per STOCK product (the most scrapped first, the server's
// order) + «الإجمالي» (data.totals: its rate is the server's, from the totals) + two small tables «حسب السبب» /
// «حسب المورد». «التكلفة» only when the server sent totalCost (cost.view): absent → no column at all.
// service-reports.txt 1, READ_FIRST PART 4 A.
import Alert from "../../../components/ui/Alert";
import DataTable from "../../../components/ui/DataTable";
import DateRangeInputs from "../../../components/ui/DateRangeInputs";
import EmptyState from "../../../components/ui/EmptyState";
import SearchSelect from "../../../components/ui/SearchSelect";
import Select from "../../../components/ui/Select";
import StackedCell from "../../../components/ui/StackedCell";
import SectionCard from "../../../components/documents/SectionCard";
import PeriodPresets from "../../../components/reports/PeriodPresets";
import PrintHeader from "../../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../../components/reports/ReportFrame";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import useDateRangeFilter from "../../../hooks/useDateRangeFilter";
import useReport from "../../../hooks/useReport";
import useReportExport from "../../../hooks/useReportExport";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatCount, formatMoney, formatNumber, formatQuantity } from "../../../utils/format";
import { SCRAP_REASONS, getLabel } from "../../../utils/labels";
import { hasReport, isReportReady } from "../../../utils/reports";
import { getServiceErrorMessage, hasCost, rateText, scrapExcelSections, scrapLines } from "../serviceReportRows";
import { getScrapRate } from "../serviceReportsApi";

const TITLE = "تقرير نسبة الهالك";
const NEED_DATES_TEXT = "اختار الفترة (من / إلى) الأول: التقرير ده محتاج التاريخين";

function Quantity({ value }) {
  return <span dir="ltr">{formatQuantity(value)}</span>;
}

function Money({ value, strong = false }) {
  return (
    <span dir="ltr" className={`whitespace-nowrap ${strong ? "font-bold" : ""}`}>
      {formatMoney(value)}
    </span>
  );
}

function productColumns(withCost) {
  return [
    {
      key: "name",
      label: "الصنف",
      render: (row) =>
        row.isTotal ? (
          <span className="font-bold">الإجمالي</span>
        ) : (
          <StackedCell
            main={<span className="block max-w-60 whitespace-normal">{row.name}</span>}
            sub={`${row.code} · ${row.unitName}`}
          />
        ),
    },
    { key: "soldQty", label: "المباع", render: (row) => <Quantity value={row.soldQty} /> },
    { key: "damagedReturnQty", label: "مرتجع تالف", render: (row) => <Quantity value={row.damagedReturnQty} /> },
    { key: "scrapQty", label: "هالك", render: (row) => <Quantity value={row.scrapQty} /> },
    {
      key: "scrapRate",
      label: "نسبة الهالك %",
      render: (row) => (
        <span dir="ltr" className="whitespace-nowrap font-semibold">
          {rateText(row.scrapRate)}
        </span>
      ),
    },
    { key: "maintenanceCount", label: "أوامر صيانة", render: (row) => formatNumber(row.maintenanceCount) },
    { key: "warrantyCount", label: "في الضمان", render: (row) => formatNumber(row.warrantyCount) },
    ...(withCost
      ? [{ key: "totalCost", label: "التكلفة", render: (row) => <Money value={row.totalCost} strong={row.isTotal} /> }]
      : []),
  ];
}

function smallColumns(nameLabel, renderName, withCost) {
  return [
    { key: "name", label: nameLabel, render: renderName },
    { key: "quantity", label: "الكمية", render: (row) => <Quantity value={row.quantity} /> },
    ...(withCost ? [{ key: "totalCost", label: "التكلفة", render: (row) => <Money value={row.totalCost} /> }] : []),
  ];
}

function ScrapRateTab({ lists, filters, defaults, onChange, noBranch, onFilterNotFound }) {
  const user = useSessionUser();
  const dateRange = useDateRangeFilter((dates) => onChange(dates), {
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
  });
  const missingDates = !filters.dateFrom || !filters.dateTo;
  const report = useReport(
    () => getScrapRate(filters),
    [filters.dateFrom, filters.dateTo, filters.branchId, filters.categoryId, filters.productId, filters.supplierId],
    { noBranch: noBranch || missingDates, onFilterNotFound, errorMessage: getServiceErrorMessage },
  );
  const exporter = useReportExport();
  const lines = scrapLines(user, lists, filters);
  const filtersSet =
    Boolean(filters.branchId || filters.categoryId || filters.productId || filters.supplierId) ||
    dateRange.dates.dateFrom !== defaults.dateFrom ||
    dateRange.dates.dateTo !== defaults.dateTo;
  const stopped = noBranch || missingDates;

  const productOptions = (lists.products ?? [])
    .filter((product) => product.itemType === "STOCK")
    .map((product) => ({ value: product.id, label: product.name, sub: product.code, keywords: product.code }));
  const supplierOptions = (lists.suppliers ?? []).map((supplier) => ({
    value: supplier.id,
    label: supplier.name,
    sub: supplier.code,
    keywords: supplier.code,
  }));

  function clearFilters() {
    onChange({ branchId: "", categoryId: "", productId: "", supplierId: "" });
    dateRange.set({ dateFrom: defaults.dateFrom, dateTo: defaults.dateTo });
  }

  function exportExcel() {
    exporter.run({ fileName: "نسبة الهالك", title: TITLE, lines, sections: scrapExcelSections(report.data) });
  }

  function renderSummary() {
    const { rows, totals } = report.data;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span>{formatCount(rows.length, "صنف", "أصناف")}</span>
        <span className="font-bold text-slate-900">
          نسبة الهالك <span dir="ltr">{rateText(totals.scrapRate)}</span>
        </span>
        {hasCost(totals) && (
          <span>
            تكلفة الهالك <span dir="ltr">{formatMoney(totals.totalCost)}</span>
          </span>
        )}
      </span>
    );
  }

  function renderReport(data) {
    if (data.rows.length === 0) {
      return <EmptyState message="مفيش مبيعات ولا هالك ولا صيانة للأصناف في الفترة دي" />;
    }
    const withCost = hasCost(data.totals);
    const rows = [
      ...data.rows.map((row) => ({ ...row, rowId: row.productId })),
      { ...data.totals, rowId: "total", isTotal: true },
    ];
    const reasonRows = data.byReason.map((row) => ({ ...row, rowId: row.reason }));
    const supplierRows = data.bySupplier.map((row) => ({ ...row, rowId: row.supplierId }));
    return (
      <>
        <DataTable
          columns={productColumns(withCost)}
          rows={rows}
          rowKey="rowId"
          dense
          rowClassName={(row) => (row.isTotal ? "bg-slate-50 font-semibold" : "")}
        />
        <p className="mt-2 text-xs text-slate-500">
          نسبة الهالك = الهالك ÷ المباع × 100. «—» = الصنف ما اتباعش في الفترة. المرتجعات مش بتتخصم من المباع.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 print:grid-cols-1">
          <SectionCard title="حسب السبب">
            {reasonRows.length === 0 ? (
              <EmptyState message="مفيش هالك في الفترة دي" />
            ) : (
              <DataTable
                columns={smallColumns("السبب", (row) => getLabel(SCRAP_REASONS, row.reason), withCost)}
                rows={reasonRows}
                rowKey="rowId"
                dense
              />
            )}
          </SectionCard>
          <SectionCard title="حسب المورد">
            {supplierRows.length === 0 ? (
              <EmptyState message="مفيش هالك عليه مورد مسؤول في الفترة دي" />
            ) : (
              <DataTable
                columns={smallColumns("المورد المسؤول", (row) => row.name, withCost)}
                rows={supplierRows}
                rowKey="rowId"
                dense
              />
            )}
          </SectionCard>
        </div>
      </>
    );
  }

  return (
    <div>
      <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
        <DateRangeInputs range={dateRange} />
        <PeriodPresets range={dateRange} className="sm:col-span-2" />
        <ReportScopeFilters branches={lists.branches} warehouses={[]} value={filters} onChange={(changes) => onChange({ branchId: changes.branchId })} />
        <Select
          label="التصنيف"
          value={filters.categoryId}
          onChange={(event) => onChange({ categoryId: event.target.value })}
          options={lists.categories.map((category) => ({ value: category.id, label: category.name }))}
          placeholder="كل التصنيفات"
        />
        {lists.products && (
          <SearchSelect
            label="الصنف"
            value={filters.productId}
            onChange={(productId) => onChange({ productId })}
            options={productOptions}
            emptyLabel="كل الأصناف"
            placeholder="كل الأصناف"
            missingLabel="صنف محذوف"
          />
        )}
        {lists.suppliers && (
          <SearchSelect
            label="المورد المسؤول"
            value={filters.supplierId}
            onChange={(supplierId) => onChange({ supplierId })}
            options={supplierOptions}
            emptyLabel="كل الموردين"
            placeholder="كل الموردين"
            missingLabel="مورد محذوف"
          />
        )}
      </FiltersCard>
      <PrintHeader title={TITLE} lines={lines} />
      {missingDates && !noBranch ? (
        <Alert type="warning" className="mb-4">
          {NEED_DATES_TEXT}
        </Alert>
      ) : (
        <>
          <ReportBar
            summary={hasReport(report, stopped) && renderSummary()}
            ready={isReportReady(report, stopped)}
            exporter={exporter}
            onExport={exportExcel}
          />
          <ReportBody report={report} noBranch={stopped} loadingText="جارٍ تحميل نسبة الهالك...">
            {renderReport}
          </ReportBody>
        </>
      )}
    </div>
  );
}

export default ScrapRateTab;
