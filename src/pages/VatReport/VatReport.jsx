// تقرير الضريبة (/reports/vat, reports.accounts): the VAT of a period with its documents. Docs:
// ../backend/doc/week6/accounting-reports.txt section 3), FRONTEND_WEEK6_READ_FIRST PART 5.3, week6flow 7.1 + 11.8.
//
// NOT branch-scoped (decision 7). Filters: من / إلى (start: the CURRENT month) + PeriodPresets; the report loads at
// once on every change and stays dimmed while the next answer loads. 7 cards (the tax from the entries, the taxable /
// exempt amounts from the documents) + «حسب نسبة الضريبة» (byRate, Week 9) + the documents table with «معفي» (a
// return is negative: its minus is kept). No totals row: the cards ARE the totals (nothing is summed here).
// matchesLedger false → an amber alert. A document with no tax at all is not in documents[] (server rule).
import { useState } from "react";
import { FileText, Percent } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import AmountCell from "../../components/ui/AmountCell";
import CardTitle from "../../components/ui/CardTitle";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import DataTable from "../../components/ui/DataTable";
import DateRangeInputs from "../../components/ui/DateRangeInputs";
import EmptyState from "../../components/ui/EmptyState";
import SourceDocumentLink from "../../components/ui/SourceDocumentLink";
import PeriodPresets from "../../components/reports/PeriodPresets";
import PrintHeader from "../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../components/reports/ReportFrame";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useReport from "../../hooks/useReport";
import useReportExport from "../../hooks/useReportExport";
import { formatCount, formatDay, formatMoney } from "../../utils/format";
import { hasReport, isReportReady } from "../../utils/reports";
import { getVatReport } from "./vatReportApi";
import {
  EXEMPT_NOTE,
  TITLE,
  defaultPeriod,
  documentTypeLabel,
  excelSections,
  netVatMeaning,
  periodLine,
  rateLabel,
} from "./vatReportRows";

const SUBTITLE = "ضريبة القيمة المضافة في فترة: من القيود، ومستنداتها المُرحّلة، بالعملة الأساسية";
const MISMATCH_TEXT =
  "الضريبة في المستندات مش مطابقة للقيود: راجع القيود اليدوية على حساب ضريبة المبيعات (2102) أو المشتريات (1105)";

const COLUMNS = [
  { key: "type", label: "النوع", render: (row) => documentTypeLabel(row.type) },
  {
    key: "code",
    label: "الرقم",
    render: (row) => <SourceDocumentLink movement={{ sourceType: row.type, sourceId: row.id, sourceCode: row.code }} />,
  },
  { key: "date", label: "التاريخ", render: (row) => formatDay(row.date) },
  { key: "taxableAmount", label: "الخاضع للضريبة", render: (row) => <AmountCell value={row.taxableAmount} /> },
  { key: "exemptAmount", label: "معفي", render: (row) => <AmountCell value={row.exemptAmount} /> },
  { key: "taxValue", label: "الضريبة", render: (row) => <AmountCell value={row.taxValue} /> },
];

// «حسب نسبة الضريبة»: one row per rate, in the server's order (ascending, 0% included).
const RATE_COLUMNS = [
  { key: "taxPercent", label: "النسبة", render: (row) => <span dir="ltr">{rateLabel(row.taxPercent)}</span> },
  { key: "taxableSales", label: "المبيعات الخاضعة", render: (row) => <AmountCell value={row.taxableSales} /> },
  { key: "salesTax", label: "ضريبة المبيعات", render: (row) => <AmountCell value={row.salesTax} /> },
  { key: "taxablePurchases", label: "المشتريات الخاضعة", render: (row) => <AmountCell value={row.taxablePurchases} /> },
  { key: "purchasesTax", label: "ضريبة المشتريات", render: (row) => <AmountCell value={row.purchasesTax} /> },
];

// One summary card (a region named by its title). emphasized = صافي الضريبة.
function VatCard({ title, value, note, emphasized = false }) {
  const box = emphasized ? "border-primary bg-primary-soft" : "border-surface-border bg-surface";
  return (
    <section aria-label={title} className={`rounded-card border p-4 shadow-card ${box}`}>
      <h3 className={`text-sm font-semibold ${emphasized ? "text-primary" : "text-slate-700"}`}>{title}</h3>
      <p className={`mt-1 text-2xl font-bold ${emphasized ? "text-primary" : "text-slate-900"}`}>
        <span dir="ltr">{formatMoney(value)}</span>
      </p>
      {note && <p className={`text-xs ${emphasized ? "font-semibold text-primary" : "text-slate-500"}`}>{note}</p>}
    </section>
  );
}

function VatReport() {
  const [defaults] = useState(defaultPeriod);
  const [filters, setFilters] = useState(defaults);
  const dateRange = useDateRangeFilter((dates) => setFilters(dates), defaults);
  const report = useReport(() => getVatReport(filters), [filters.dateFrom, filters.dateTo], {
    noBranch: false,
    onFilterNotFound: () => {},
  });
  const exporter = useReportExport();

  const filtersSet = dateRange.dates.dateFrom !== defaults.dateFrom || dateRange.dates.dateTo !== defaults.dateTo;
  const lines = [periodLine(filters)];

  function clearFilters() {
    dateRange.set(defaults);
  }

  function exportExcel() {
    exporter.run({ fileName: TITLE, title: TITLE, lines, sections: excelSections(report.data) });
  }

  function renderSummary() {
    const { netVat, documents } = report.data;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span>{formatCount(documents.length, "مستند", "مستندات")}</span>
        <span className="font-bold text-slate-900">
          صافي الضريبة <span dir="ltr">{formatMoney(netVat)}</span> — {netVatMeaning(netVat)}
        </span>
      </span>
    );
  }

  function renderDocuments(documents) {
    if (documents.length === 0) {
      return (
        <EmptyState
          message="مفيش مستندات عليها ضريبة في الفترة دي"
          action={filtersSet ? <ClearFiltersButton onClick={clearFilters} /> : undefined}
        />
      );
    }
    return <DataTable columns={COLUMNS} rows={documents} />;
  }

  function renderReport(data) {
    return (
      <>
        {!data.matchesLedger && (
          <Alert type="warning" className="mb-4">
            {MISMATCH_TEXT}
          </Alert>
        )}
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <VatCard title="ضريبة المبيعات (مخرجات)" value={data.outputTax} note="حساب 2102" />
          <VatCard title="ضريبة المشتريات (مدخلات)" value={data.inputTax} note="حساب 1105" />
          <VatCard title="صافي الضريبة" value={data.netVat} note={netVatMeaning(data.netVat)} emphasized />
        </div>
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <VatCard title="المبيعات الخاضعة" value={data.taxableSales} note="قبل الضريبة، بعد المرتجعات" />
          <VatCard title="المبيعات المعفاة" value={data.exemptSales} note="نسبتها 0%، بعد المرتجعات" />
          <VatCard title="المشتريات الخاضعة" value={data.taxablePurchases} note="قبل الضريبة، بعد المرتجعات" />
          <VatCard title="المشتريات المعفاة" value={data.exemptPurchases} note="نسبتها 0%، بعد المرتجعات" />
        </div>
        <CardTitle icon={Percent} className="mb-3">
          حسب نسبة الضريبة
        </CardTitle>
        <div className="mb-6">
          <DataTable columns={RATE_COLUMNS} rows={data.byRate} rowKey="taxPercent" />
        </div>
        <CardTitle icon={FileText} className="mb-3">
          المستندات
        </CardTitle>
        {renderDocuments(data.documents)}
        <p className="mt-2 text-xs text-slate-500">{EXEMPT_NOTE}</p>
      </>
    );
  }

  return (
    <div>
      <div className="print:hidden">
        <PageHeader title={TITLE} subtitle={SUBTITLE} />
      </div>
      <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
        <DateRangeInputs range={dateRange} />
        <PeriodPresets range={dateRange} className="sm:col-span-2" />
      </FiltersCard>
      <PrintHeader title={TITLE} lines={lines} />
      <ReportBar
        summary={hasReport(report, false) && renderSummary()}
        ready={isReportReady(report, false)}
        exporter={exporter}
        onExport={exportExcel}
      />
      <ReportBody report={report} noBranch={false} loadingText="جارٍ تحميل تقرير الضريبة...">
        {renderReport}
      </ReportBody>
    </div>
  );
}

export default VatReport;
