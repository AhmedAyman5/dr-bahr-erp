// أعمار الديون (/reports/aging, reports.accounts): how old the customers' / suppliers' debts are at a date. Docs:
// ../backend/doc/week6/accounting-reports.txt section 4), FRONTEND_WEEK6_READ_FIRST PART 6.1, week6flow 7.1 + 11.9.
//
// NOT branch-scoped (decision 7). Filters: النوع (RadioCards customers / suppliers, ALWAYS sent) · "في تاريخ" (starts
// TODAY, ALWAYS sent; a half-typed date sends nothing) · العميل | المورد (a SearchSelect shown only with
// customers.view / suppliers.view: ONE lists loader asks only for the lists the user may read; switching the type
// clears it). Errors: the page's own text for a bad type (agingReportRows.js), then the report texts. The report loads
// at once on every change and stays dimmed while the next answer loads. Nothing is summed here.
import { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import DateInput from "../../components/ui/DateInput";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import RadioCards from "../../components/ui/RadioCards";
import SearchSelect from "../../components/ui/SearchSelect";
import PrintHeader from "../../components/reports/PrintHeader";
import { FiltersCard, ReportBar, ReportBody } from "../../components/reports/ReportFrame";
import useLoadData from "../../hooks/useLoadData";
import useReport from "../../hooks/useReport";
import useReportExport from "../../hooks/useReportExport";
import useSessionUser from "../../hooks/useSessionUser";
import { todayDay } from "../../utils/dates";
import { formatMoney, formatNumber } from "../../utils/format";
import { hasPermission } from "../../utils/permissions";
import { hasReport, isReportReady } from "../../utils/reports";
import AgingTable from "./components/AgingTable";
import { getAgingReport, getCustomers, getSuppliers } from "./agingReportApi";
import {
  AGING_TYPES,
  TITLE,
  TYPE_OPTIONS,
  buildRows,
  excelColumns,
  getAgingErrorMessage,
  reportLines,
} from "./agingReportRows";

const SUBTITLE = "الفلوس اللي لسه مفتوحة على كل عميل أو مورد، متقسمة حسب عمرها بالأيام";
const RULE_TEXT =
  "كل دفعة بتقفل أقدم فاتورة الأول، والمرتجع بيقفل فاتورته؛ العمر من تاريخ الاستحقاق لو موجود، وإلا من تاريخ الفاتورة";

// Only the lists the user may read (null = not asked: the filter is hidden).
async function loadParties(canCustomers, canSuppliers) {
  const [customers, suppliers] = await Promise.all([
    canCustomers ? getCustomers() : null,
    canSuppliers ? getSuppliers() : null,
  ]);
  return { customers, suppliers };
}

function AgingReport() {
  const user = useSessionUser();
  const canCustomers = hasPermission(user, AGING_TYPES.customers.permission);
  const canSuppliers = hasPermission(user, AGING_TYPES.suppliers.permission);
  const today = todayDay();

  const lists = useLoadData(() => loadParties(canCustomers, canSuppliers), [canCustomers, canSuppliers]);
  // filters = what the report is asked for; inputDay = what the DateInput holds ("" while half typed).
  const [filters, setFilters] = useState(() => ({ type: "customers", asOf: today, partyId: "" }));
  const [inputDay, setInputDay] = useState(today);
  const [dateKey, setDateKey] = useState(0);
  const report = useReport(() => getAgingReport(filters), [filters.type, filters.asOf, filters.partyId], {
    noBranch: false,
    // A 404 = the chosen customer / supplier never existed: the lists load again (silently).
    onFilterNotFound: lists.refresh,
    errorMessage: getAgingErrorMessage,
  });
  const exporter = useReportExport();

  const typeConfig = AGING_TYPES[filters.type];
  const parties = lists.data?.[filters.type] ?? null;
  const filtersSet = filters.type !== "customers" || inputDay !== today || Boolean(filters.partyId);

  function changeFilters(changes) {
    setFilters((current) => ({ ...current, ...changes }));
  }

  function changeDay(value, { invalid }) {
    setInputDay(value);
    if (value && !invalid) changeFilters({ asOf: value });
  }

  function clearFilters() {
    setInputDay(today);
    setDateKey((key) => key + 1);
    setFilters({ type: "customers", asOf: today, partyId: "" });
  }

  function exportExcel(lines) {
    const answerType = AGING_TYPES[report.data.type] ?? typeConfig;
    exporter.run({
      fileName: TITLE,
      title: TITLE,
      lines,
      columns: excelColumns(answerType),
      rows: buildRows(report.data),
    });
  }

  function renderSummary() {
    const { rows, totals, type } = report.data;
    const answerType = AGING_TYPES[type] ?? typeConfig;
    return (
      <span className="flex flex-wrap gap-x-6 gap-y-1">
        <span>
          {formatNumber(rows.length)} {answerType.countWord}
        </span>
        <span className="font-bold text-slate-900">
          إجمالي الرصيد <span dir="ltr">{formatMoney(totals.balance)}</span>
        </span>
      </span>
    );
  }

  function renderReport(data) {
    // The answer's own type (the table never mixes a new type with the last answer while it loads).
    const answerType = AGING_TYPES[data.type] ?? typeConfig;
    if (data.rows.length === 0) return <EmptyState tone="success" message={answerType.emptyText} />;
    return (
      <>
        <p className="mb-2 text-xs text-slate-500">{RULE_TEXT}</p>
        <AgingTable typeConfig={answerType} data={data} />
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    const lines = reportLines(typeConfig, filters, parties);
    return (
      <>
        <FiltersCard filtersSet={filtersSet} onClear={clearFilters} loading={report.loading}>
          <RadioCards
            legend="النوع"
            name="agingType"
            required
            options={TYPE_OPTIONS}
            value={filters.type}
            onChange={(type) => changeFilters({ type, partyId: "" })}
            className="sm:col-span-2"
          />
          <DateInput key={dateKey} label="في تاريخ" required value={inputDay} onChange={changeDay} />
          {parties && (
            <SearchSelect
              key={filters.type}
              label={typeConfig.partyLabel}
              value={filters.partyId}
              onChange={(partyId) => changeFilters({ partyId })}
              options={parties.map((party) => ({ value: party.id, label: party.name, sub: party.code }))}
              emptyLabel={typeConfig.emptyLabel}
              placeholder="ابحث بالاسم أو الكود"
            />
          )}
        </FiltersCard>
        <PrintHeader title={TITLE} lines={lines} />
        <ReportBar
          summary={hasReport(report, false) && renderSummary()}
          ready={isReportReady(report, false)}
          exporter={exporter}
          onExport={() => exportExcel(lines)}
        />
        <ReportBody report={report} noBranch={false} loadingText="جارٍ تحميل أعمار الديون...">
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

export default AgingReport;
