// تقرير مصاريف الشراء (/reports/purchase-costs, purchase-costs.view; Sidebar «التقارير»): how much shipping, customs …
// the goods cost us on top of their invoices in a period, and where it went. Docs: ../backend/doc/week10/
// purchase-costs.txt (GET /purchase-costs/summary), FRONTEND_WEEK10_READ_FIRST PART 4, week10flow W10-10.
//
// Filters (applied at once): من / إلى (costDate; the CURRENT month to start + PeriodPresets) · الفرع
// (ReportScopeFilters: locked on his branch for a scoped user, no branchId sent) · «مورد البضاعة» (suppliers.view;
// the supplier of the GOODS = the purchase invoice's supplier — NOT the list's «المدفوع له», which is the payee).
// Cards: عدد المستندات · إجمالي المصاريف · على المخزون / على تكلفة المبيعات (cost keys: cost.view only, ONE check).
// Tables: «بالبند» (byType) and «بالفاتورة» (byInvoice: the number opens the invoice). Only POSTED documents count.
// Print (PrintHeader + ReportBody's credit line) + Excel (one sheet). Every number is the server's.
import { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import SectionCard from "../../components/documents/SectionCard";
import AmountCell from "../../components/ui/AmountCell";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import DataTable from "../../components/ui/DataTable";
import DateRangeInputs from "../../components/ui/DateRangeInputs";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageLink from "../../components/ui/PageLink";
import SearchSelect from "../../components/ui/SearchSelect";
import PeriodPresets from "../../components/reports/PeriodPresets";
import PrintHeader from "../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../components/reports/ReportFrame";
import ReportScopeFilters from "../../components/reports/ReportScopeFilters";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import useReport from "../../hooks/useReport";
import useReportExport from "../../hooks/useReportExport";
import useSessionUser from "../../hooks/useSessionUser";
import { isScopedWithoutBranch } from "../../utils/branchScope";
import { formatCount, formatMoney, formatNumber } from "../../utils/format";
import { canViewCost, hasPermission } from "../../utils/permissions";
import { hasReport, isReportReady } from "../../utils/reports";
import { getBranches, getPurchaseCostsSummary, getSuppliers } from "./purchaseCostsReportApi";
import {
  DAYS_NOTE,
  EMPTY_TEXT,
  SUPPLIER_HINT,
  SUPPLIER_LABEL,
  TITLE,
  excelSections,
  getDefaultFilters,
  getPurchaseCostsReportError,
  reportLines,
  typeLabel,
} from "./purchaseCostsReportRows";

const SUBTITLE = "الشحن والجمارك والتخليص اللي اتصرفت على فواتير الشراء، وراحت على المخزون ولا على تكلفة المبيعات";

const TYPE_COLUMNS = [
  { key: "type", label: "البند", render: (row) => typeLabel(row.type) },
  { key: "amount", label: "المبلغ", render: (row) => <AmountCell value={row.amount} /> },
];

const INVOICE_COLUMNS = [
  {
    key: "code",
    label: "رقم الفاتورة",
    render: (row) => (
      <PageLink
        to={`/purchase-invoices/${row.purchaseInvoiceId}`}
        dir="ltr"
        className="font-medium text-primary hover:underline"
      >
        {row.code}
      </PageLink>
    ),
  },
  { key: "supplierName", label: "المورد", render: (row) => row.supplierName },
  { key: "amount", label: "المبلغ", render: (row) => <AmountCell value={row.amount} /> },
];

async function loadLists(canSuppliers) {
  const [branches, suppliers] = await Promise.all([getBranches(), canSuppliers ? getSuppliers() : null]);
  return { branches, suppliers };
}

function SummaryCard({ title, value, emphasized = false }) {
  const box = emphasized ? "border-primary bg-primary-soft" : "border-surface-border bg-surface";
  return (
    <section aria-label={title} className={`rounded-card border p-4 shadow-card ${box}`}>
      <h3 className={`text-sm font-semibold ${emphasized ? "text-primary" : "text-slate-700"}`}>{title}</h3>
      <p className={`mt-1 text-2xl font-bold ${emphasized ? "text-primary" : "text-slate-900"}`}>
        <span dir="ltr">{value}</span>
      </p>
    </section>
  );
}

function PurchaseCostsReport() {
  const user = useSessionUser();
  const showCost = canViewCost(user);
  const canSuppliers = hasPermission(user, "suppliers.view");
  const noBranch = isScopedWithoutBranch(user);
  const lists = useLoadData(() => loadLists(canSuppliers), [canSuppliers]);
  const [defaults] = useState(getDefaultFilters);
  const [filters, setFilters] = useState(defaults);
  const dateRange = useDateRangeFilter((dates) => setFilters((current) => ({ ...current, ...dates })), {
    dateFrom: defaults.dateFrom,
    dateTo: defaults.dateTo,
  });
  const report = useReport(
    () => getPurchaseCostsSummary(filters),
    [filters.dateFrom, filters.dateTo, filters.branchId, filters.supplierId],
    { noBranch, onFilterNotFound: lists.refresh, errorMessage: getPurchaseCostsReportError },
  );
  const exporter = useReportExport();

  const filtersSet =
    Boolean(filters.branchId || filters.supplierId) ||
    dateRange.dates.dateFrom !== defaults.dateFrom ||
    dateRange.dates.dateTo !== defaults.dateTo;

  function changeFilters(changes) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  function clearFilters() {
    changeFilters({ branchId: "", supplierId: "" });
    dateRange.set({ dateFrom: defaults.dateFrom, dateTo: defaults.dateTo });
  }

  const listsData = lists.data ?? { branches: [], suppliers: null };
  const lines = reportLines(user, listsData, filters);
  const supplierOptions = (listsData.suppliers ?? []).map((supplier) => ({
    value: supplier.id,
    label: supplier.name,
    sub: supplier.code,
    keywords: supplier.code,
  }));

  function exportExcel() {
    exporter.run({ fileName: TITLE, title: TITLE, lines, sections: excelSections(report.data, showCost) });
  }

  function renderSummary() {
    const { count, totalAmount } = report.data;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span>{formatCount(count, "مستند", "مستندات")}</span>
        <span className="font-bold text-slate-900">
          إجمالي المصاريف <span dir="ltr">{formatMoney(totalAmount)}</span>
        </span>
      </span>
    );
  }

  function renderReport(data) {
    if (data.count === 0) {
      return (
        <EmptyState
          message={EMPTY_TEXT}
          action={filtersSet ? <ClearFiltersButton onClick={clearFilters} /> : undefined}
        />
      );
    }
    return (
      <>
        <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${showCost ? "lg:grid-cols-4" : ""}`}>
          <SummaryCard title="عدد المستندات" value={formatNumber(data.count)} />
          <SummaryCard title="إجمالي المصاريف" value={formatMoney(data.totalAmount)} emphasized />
          {showCost && <SummaryCard title="على المخزون" value={formatMoney(data.stockCost)} />}
          {showCost && <SummaryCard title="على تكلفة المبيعات" value={formatMoney(data.cogsCost)} />}
        </div>
        <p className="mb-4 mt-2 text-xs text-slate-500">{DAYS_NOTE}</p>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 print:grid-cols-1">
          <SectionCard title="بالبند">
            <DataTable columns={TYPE_COLUMNS} rows={data.byType} rowKey="type" dense />
          </SectionCard>
          <SectionCard title="بالفاتورة">
            <DataTable columns={INVOICE_COLUMNS} rows={data.byInvoice} rowKey="purchaseInvoiceId" dense />
          </SectionCard>
        </div>
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    return (
      <>
        <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
          <DateRangeInputs range={dateRange} />
          <PeriodPresets range={dateRange} className="sm:col-span-2" />
          <ReportScopeFilters
            branches={listsData.branches}
            warehouses={[]}
            value={filters}
            onChange={(changes) => changeFilters({ branchId: changes.branchId })}
          />
          {listsData.suppliers && (
            <div>
              <SearchSelect
                label={SUPPLIER_LABEL}
                value={filters.supplierId}
                onChange={(supplierId) => changeFilters({ supplierId })}
                options={supplierOptions}
                emptyLabel="كل الموردين"
                placeholder="كل الموردين"
                missingLabel="مورد محذوف"
              />
              <p className="mt-1 text-xs text-slate-500">{SUPPLIER_HINT}</p>
            </div>
          )}
        </FiltersCard>
        <PrintHeader title={TITLE} lines={lines} />
        <ReportBar
          summary={hasReport(report, noBranch) && renderSummary()}
          ready={isReportReady(report, noBranch)}
          exporter={exporter}
          onExport={exportExcel}
        />
        <ReportBody report={report} noBranch={noBranch} loadingText="جارٍ تحميل تقرير مصاريف الشراء...">
          {renderReport}
        </ReportBody>
      </>
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title={TITLE} subtitle={SUBTITLE} />
      </div>
      {renderContent()}
    </div>
  );
}

export default PurchaseCostsReport;
