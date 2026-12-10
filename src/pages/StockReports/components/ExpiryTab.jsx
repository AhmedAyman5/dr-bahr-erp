// الصلاحية التقديرية (GET /reports/expiry): an ESTIMATE (the stock has no expiry date of its own: the current
// quantity is given to the newest dated purchases first). Two lists: what expires within N days (and what has
// already expired), and the stock whose expiry is unknown. Filters: الفرع · خلال كام يوم (a whole number 1 - 365,
// applied 400 ms after typing; anything else is never sent: the last answer stays). reports.txt section 6.
import Alert from "../../../components/ui/Alert";
import DataTable from "../../../components/ui/DataTable";
import EmptyState from "../../../components/ui/EmptyState";
import Input from "../../../components/ui/Input";
import StackedCell from "../../../components/ui/StackedCell";
import SectionCard from "../../../components/documents/SectionCard";
import PrintHeader from "../../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../../components/reports/ReportFrame";
import ReportScopeFilters from "../../../components/reports/ReportScopeFilters";
import useDebouncedCallback from "../../../hooks/useDebouncedCallback";
import useReport from "../../../hooks/useReport";
import useReportExport from "../../../hooks/useReportExport";
import useSessionUser from "../../../hooks/useSessionUser";
import { formatCount, formatDay, formatQuantity } from "../../../utils/format";
import { hasReport, isReportReady } from "../../../utils/reports";
import { DAYS_ERROR, DEFAULT_DAYS, expiryLines, isValidDays } from "../reportFilters";
import { expiryExcelSections, getExpiryStatus } from "../stockReportRows";
import { getExpiry } from "../stockReportsApi";

const TITLE = "تقرير الصلاحية التقديرية";
const ESTIMATE_TEXT =
  "تقديري: المخزن مش بيسجّل صلاحية لكل قطعة، فالتقرير بيفترض إن البضاعة الأقدم اتباعت الأول، ويوزّع الرصيد الحالي على فواتير الشراء الأحدث";
const TONE_CLASSES = { red: "border-red-200 bg-red-50 text-red-700", amber: "border-amber-200 bg-amber-50 text-amber-700" };

function ExpiryStatus({ daysLeft }) {
  const { text, tone } = getExpiryStatus(daysLeft);
  return (
    <span className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}>
      {text}
    </span>
  );
}

function productCell(row) {
  return <span className="block max-w-72 whitespace-normal">{row.productName}</span>;
}

const ROW_COLUMNS = [
  {
    key: "product",
    label: "الصنف",
    render: (row) => <StackedCell main={productCell(row)} sub={<span dir="ltr">{row.productCode}</span>} />,
  },
  { key: "expiryDate", label: "تاريخ الصلاحية", render: (row) => formatDay(row.expiryDate) },
  { key: "daysLeft", label: "الحالة", render: (row) => <ExpiryStatus daysLeft={row.daysLeft} /> },
  {
    key: "estimatedQuantity",
    label: "الكمية التقديرية",
    render: (row) => <span dir="ltr">{formatQuantity(row.estimatedQuantity)}</span>,
  },
];

const UNKNOWN_COLUMNS = [
  { key: "product", label: "الصنف", render: productCell },
  { key: "quantity", label: "الكمية", render: (row) => <span dir="ltr">{formatQuantity(row.quantity)}</span> },
];

function ExpiryTab({ lists, filters, onChange, onClear, noBranch, onFilterNotFound }) {
  const user = useSessionUser();
  const report = useReport(() => getExpiry(filters), [filters.branchId, filters.days], {
    noBranch,
    onFilterNotFound,
  });
  const exporter = useReportExport();
  // Only a valid number is applied (and sent), 400 ms after the last key.
  const applyDays = useDebouncedCallback((text) => {
    if (isValidDays(text)) onChange({ days: String(Number(text.trim())) });
  }, 400);

  const filtersSet = Boolean(filters.branchId) || filters.daysText !== DEFAULT_DAYS;
  const days = report.data?.days ?? filters.days;
  const lines = expiryLines(user, lists, filters, days);
  // A typed value out of range, or the server's 400 on days (the same text).
  const daysError = !isValidDays(filters.daysText) || report.error === DAYS_ERROR ? DAYS_ERROR : "";

  function changeDays(text) {
    onChange({ daysText: text });
    applyDays(text);
  }

  function clearFilters() {
    applyDays.cancel();
    onClear();
  }

  function exportExcel() {
    exporter.run({ fileName: "الصلاحية التقديرية", title: TITLE, lines, sections: expiryExcelSections(report.data) });
  }

  function renderReport(data) {
    const rows = data.rows.map((row) => ({ ...row, rowId: `${row.productId}:${row.expiryDate}` }));
    const unknown = data.unknownExpiry.map((row, index) => ({ ...row, rowId: `${row.productId}:${index}` }));
    return (
      <>
        <SectionCard title={`اللي صلاحيته هتخلص خلال ${formatCount(data.days, "يوم", "أيام")} (والمنتهي)`}>
          {rows.length === 0 ? (
            <EmptyState tone="success" message={`مفيش أصناف صلاحيتها هتخلص خلال ${formatCount(data.days, "يوم", "أيام")} ✓`} />
          ) : (
            <DataTable columns={ROW_COLUMNS} rows={rows} rowKey="rowId" dense />
          )}
        </SectionCard>
        <SectionCard title="رصيد صلاحيته مش معروفة">
          <p className="-mt-2 mb-3 text-xs text-slate-500">
            رصيد مالوش فاتورة شراء بتاريخ صلاحية: رصيد افتتاحي، أو جه بتحويل، أو أكتر من اللي اتشرى
          </p>
          {unknown.length === 0 ? (
            <EmptyState tone="success" message="مفيش ✓" />
          ) : (
            <DataTable columns={UNKNOWN_COLUMNS} rows={unknown} rowKey="rowId" dense />
          )}
        </SectionCard>
      </>
    );
  }

  return (
    <div>
      <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
        <ReportScopeFilters branches={lists.branches} warehouses={lists.warehouses} value={filters} onChange={onChange} />
        <Input
          label="خلال كام يوم"
          value={filters.daysText}
          onChange={(event) => changeDays(event.target.value)}
          inputMode="numeric"
          dir="ltr"
          autoComplete="off"
          error={daysError}
        />
      </FiltersCard>
      <PrintHeader title={TITLE} lines={lines} />
      <Alert type="warning" className="mb-4">
        {ESTIMATE_TEXT}
        {hasReport(report, noBranch) && <span className="mt-1 block">النهارده: {formatDay(report.data.asOf)}</span>}
      </Alert>
      <ReportBar summary={null} ready={isReportReady(report, noBranch)} exporter={exporter} onExport={exportExcel} />
      <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل الصلاحية التقديرية...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default ExpiryTab;
