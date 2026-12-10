// حد الطلب (GET /reports/reorder): the items at or under their reorder level in each warehouse, largest shortage
// first (the server's order). Filters: الفرع · المخزن. No cost here. reports.txt section 5.
import ClearFiltersButton from "../../../components/ui/ClearFiltersButton";
import DataTable from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import ItemCardButton from "../../../components/ui/ItemCardButton";
import StackedCell from "../../../components/ui/StackedCell";
import PrintHeader from "../../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../../components/reports/ReportFrame";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import useReport from "../../../hooks/useReport";
import useReportExport from "../../../hooks/useReportExport";
import useSessionUser from "../../../hooks/useSessionUser";
import { canOpenPage } from "../../../routes/pagePermissions";
import { formatCount, formatQuantity } from "../../../utils/format";
import { hasReport, isReportReady } from "../../../utils/reports";
import { reorderLines } from "../reportFilters";
import { REORDER_EXCEL_COLUMNS } from "../stockReportRows";
import { getReorder } from "../stockReportsApi";

const TITLE = "تقرير حد الطلب";

function quantity(value, className = "") {
  return (
    <span dir="ltr" className={className}>
      {formatQuantity(value)}
    </span>
  );
}

const COLUMNS = [
  { key: "warehouseName", label: "المخزن" },
  {
    key: "product",
    label: "الصنف",
    render: (row) => (
      <StackedCell
        main={<span className="block max-w-64 whitespace-normal">{row.productName}</span>}
        sub={<span dir="ltr">{row.productCode}</span>}
      />
    ),
  },
  { key: "quantity", label: "الكمية الحالية", render: (row) => quantity(row.quantity) },
  { key: "reorderLimit", label: "حد الطلب", render: (row) => quantity(row.reorderLimit) },
  { key: "shortage", label: "الناقص", render: (row) => quantity(row.shortage, "font-semibold text-amber-700") },
];

function ReorderTab({ lists, filters, onChange, onClear, noBranch, onFilterNotFound }) {
  const user = useSessionUser();
  const report = useReport(() => getReorder(filters), [filters.branchId, filters.warehouseId], {
    noBranch,
    onFilterNotFound,
  });
  const exporter = useReportExport();
  const filtersSet = Boolean(filters.branchId || filters.warehouseId);
  const lines = reorderLines(user, lists, filters);
  const canOpenItemCard = canOpenPage(user, "/item-card");

  function exportExcel() {
    exporter.run({ fileName: "حد الطلب", title: TITLE, lines, columns: REORDER_EXCEL_COLUMNS, rows: report.data.rows });
  }

  function renderSummary() {
    // A product short in 2 warehouses = 2 rows but 1 صنف: count the DISTINCT products (the server's count = rows).
    const count = new Set(report.data.rows.map((row) => row.productId)).size;
    return (
      <div>
        <p className={count > 0 ? "font-semibold text-amber-700" : ""}>
          {formatCount(count, "صنف محتاج يتطلب", "أصناف محتاجة تتطلب")}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">حد الطلب بيتظبط من شاشة الأصناف، وهو نفس الرقم لكل المخازن</p>
      </div>
    );
  }

  function renderReport(data) {
    if (data.rows.length === 0) {
      return filtersSet ? (
        <EmptyState
          tone="success"
          message="مفيش أصناف وصلت لحد الطلب في الفلاتر دي ✓"
          action={<ClearFiltersButton onClick={onClear} />}
        />
      ) : (
        <EmptyState tone="success" message="مفيش أصناف وصلت لحد الطلب ✓" />
      );
    }
    const rows = data.rows.map((row) => ({ ...row, rowId: `${row.warehouseId}:${row.productId}` }));
    return (
      <DataTable
        columns={COLUMNS}
        rows={rows}
        rowKey="rowId"
        dense
        actionsLabel="كارت الصنف"
        renderActions={
          canOpenItemCard
            ? (row) => (
                <ItemCardButton
                  productId={row.productId}
                  warehouseId={row.warehouseId}
                  label={`كارت الصنف — ${row.productName} — ${row.warehouseName}`}
                />
              )
            : undefined
        }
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
      </FiltersCard>
      <PrintHeader title={TITLE} lines={lines} />
      <ReportBar
        summary={hasReport(report, noBranch) && renderSummary()}
        ready={isReportReady(report, noBranch)}
        exporter={exporter}
        onExport={exportExcel}
      />
      <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل حد الطلب...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default ReorderTab;
