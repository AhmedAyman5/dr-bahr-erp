// قيمة المخزون (GET /reports/stock-value): every item with stock in every warehouse, its quantity (pieces) and — with
// cost.view only — its average cost, value, the warehouse subtotals and the grand total. Filters: الفرع · المخزن ·
// التصنيف. reports.txt section 4.
import EmptyState from "../../../components/ui/EmptyState";
import ClearFiltersButton from "../../../components/ui/ClearFiltersButton";
import Select from "../../../components/ui/Select";
import PrintHeader from "../../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../../components/reports/ReportFrame";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import useReport from "../../../hooks/useReport";
import useReportExport from "../../../hooks/useReportExport";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { formatMoney, formatNumber } from "../../../utils/format";
import { hasReport, isReportReady } from "../../../utils/reports";
import { valueLines } from "../reportFilters";
import { buildValueRows, valueExcelColumns } from "../stockReportRows";
import { getStockValue } from "../stockReportsApi";
import StockValueTable from "./StockValueTable";

const TITLE = "تقرير قيمة المخزون";

function StockValueTab({ lists, filters, onChange, onClear, showCost, noBranch, onFilterNotFound }) {
  const user = useSessionUser();
  const report = useReport(
    () => getStockValue(filters),
    [filters.branchId, filters.warehouseId, filters.categoryId],
    { noBranch, onFilterNotFound },
  );
  const exporter = useReportExport();
  const filtersSet = Boolean(filters.branchId || filters.warehouseId || filters.categoryId);
  const lines = valueLines(user, lists, filters);
  const ready = isReportReady(report, noBranch);

  function exportExcel() {
    exporter.run({
      fileName: "قيمة المخزون",
      title: TITLE,
      lines,
      columns: valueExcelColumns(lists.branches, showCost),
      rows: buildValueRows(report.data, showCost),
    });
  }

  function renderSummary() {
    const data = report.data;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span>عدد الأصناف: {formatNumber(data.rows.length)}</span>
        {showCost && data.totals.stockValue !== undefined && (
          <span className="font-bold text-slate-900">
            إجمالي قيمة المخزون: <span dir="ltr">{formatMoney(data.totals.stockValue)}</span>
          </span>
        )}
      </span>
    );
  }

  function renderReport(data) {
    if (data.rows.length === 0) {
      return filtersSet ? (
        <EmptyState message="مفيش رصيد يطابق الفلاتر" action={<ClearFiltersButton onClick={onClear} />} />
      ) : (
        <EmptyState message="مفيش رصيد في المخازن" />
      );
    }
    return (
      <StockValueTable
        data={data}
        branches={lists.branches}
        showCost={showCost}
        canOpenItemCard={canOpenPage(user, "/item-card")}
      />
    );
  }

  return (
    <div>
      <FiltersCard filtersSet={filtersSet} onClear={onClear} loading={report.loading}>
        <ReportScopeFilters
          branches={lists.branches}
          warehouses={lists.warehouses}
          value={filters}
          onChange={onChange}
          showWarehouse
        />
        <Select
          label="التصنيف"
          value={filters.categoryId}
          onChange={(event) => onChange({ categoryId: event.target.value })}
          options={lists.categories.map((category) => ({ value: category.id, label: category.name }))}
          placeholder="كل التصنيفات"
        />
      </FiltersCard>
      <PrintHeader title={TITLE} lines={lines} />
      <ReportBar summary={hasReport(report, noBranch) && renderSummary()} ready={ready} exporter={exporter} onExport={exportExcel} />
      <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل قيمة المخزون...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default StockValueTab;
