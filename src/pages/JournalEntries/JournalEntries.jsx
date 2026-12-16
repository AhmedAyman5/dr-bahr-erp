// Journal entries (القيود اليومية) — the list: every entry, the automatic ones (written by the server when a document
// is posted / cancelled) and the manual ones. Paginated on the server (usePaginatedData), newest entryDate first.
// The details are their own page (/journal-entries/:id).
//
// Filters: search (code / description, waits 400 ms after typing), source, status, account (entries with a line on
// it), date range (entryDate is a DATE-ONLY column: plain "YYYY-MM-DD", see utils/dates.js).
// From a document's "عرض القيد": /journal-entries?sourceType=SI&sourceCode=SI-2026-000003 → applied on load and shown
// as a removable chip "قيود المستند SI-…" (removing it clears both). The first filter change clears the query string.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, X } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import DateRangeInputs from "../../components/ui/DateRangeInputs";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Pagination from "../../components/ui/Pagination";
import SearchInput from "../../components/ui/SearchInput";
import SearchSelect from "../../components/ui/SearchSelect";
import Select from "../../components/ui/Select";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useDebouncedCallback from "../../hooks/useDebouncedCallback";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import { accountLabel } from "../../utils/accounts";
import { DOCUMENT_STATUSES, JOURNAL_SOURCES } from "../../utils/labels";
import { getEntries, getLeafAccounts } from "./journalEntriesApi";
import EntriesTable from "./components/EntriesTable";

const NO_FILTERS = {
  search: "",
  sourceType: "",
  sourceCode: "",
  status: "",
  accountId: "",
  dateFrom: "",
  dateTo: "",
};

function JournalEntries() {
  const [successMessage, , hideSuccessMessage] = useRouteMessage();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: accountsData, loading: listsLoading, error: listsError, reload: reloadLists } = useLoadData(getLeafAccounts);
  const accounts = accountsData ?? [];

  // Starting filters: the document from the link when there is one (used only on the first render).
  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getEntries, {
      ...NO_FILTERS,
      sourceType: searchParams.get("sourceType") || "",
      sourceCode: searchParams.get("sourceCode") || "",
    });

  // The search box shows what is typed at once; the filter follows 400 ms after the last key.
  const [searchText, setSearchText] = useState("");
  const applySearch = useDebouncedCallback((text) => changeFilters({ search: text.trim() }), 400);

  // Date range: sent only when both dates are valid and من ≤ إلى (hooks/useDateRangeFilter).
  const dateRange = useDateRangeFilter((dates) => changeFilters(dates));

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || searchText.trim() !== "" || dateRange.touched;

  function changeFilters(changes) {
    setFilters(changes);
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }

  function changeSearch(text) {
    setSearchText(text);
    applySearch(text);
  }

  // A document number belongs to its type: another source drops the document filter too.
  function changeSourceType(sourceType) {
    changeFilters({ sourceType, sourceCode: "" });
  }

  function clearFilters() {
    applySearch.cancel();
    setSearchText("");
    dateRange.clear();
    changeFilters(NO_FILTERS);
  }

  const accountOptions = accounts.map((account) => ({ value: account.id, label: accountLabel(account) }));

  // "قيود المستند SI-2026-000003" + ✕ (removes the document filter: its type and number).
  function renderDocumentChip() {
    if (!filters.sourceCode) return null;
    return (
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-soft py-0.5 ps-3 pe-1 text-primary">
          قيود المستند <bdi dir="ltr">{filters.sourceCode}</bdi>
          <button
            type="button"
            onClick={() => changeFilters({ sourceType: "", sourceCode: "" })}
            title="إزالة فلتر المستند"
            aria-label="إزالة فلتر المستند"
            className="rounded-full p-0.5 outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <X size={14} />
          </button>
        </span>
      </div>
    );
  }

  function renderFilters() {
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        {renderDocumentChip()}
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <span className="mb-1 block text-sm font-medium text-slate-700">بحث</span>
            <SearchInput value={searchText} onChange={changeSearch} placeholder="ابحث برقم القيد أو البيان" />
          </div>
          <Select
            label="المصدر"
            value={filters.sourceType}
            onChange={(event) => changeSourceType(event.target.value)}
            options={JOURNAL_SOURCES}
            placeholder="كل المصادر"
          />
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => changeFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
            placeholder="كل الحالات"
          />
          {/* Two columns wide: account names are long. */}
          <div className="sm:col-span-2">
            <SearchSelect
              label="الحساب"
              value={filters.accountId}
              onChange={(accountId) => changeFilters({ accountId })}
              options={accountOptions}
              emptyLabel="كل الحسابات"
              placeholder="كل الحسابات"
            />
          </div>
          <DateRangeInputs range={dateRange} />
        </div>
        {anyFilter && (
          <div className="mt-4 flex justify-end">
            <ClearFiltersButton onClick={clearFilters} />
          </div>
        )}
      </div>
    );
  }

  // A stock count without differences writes no entry: say so instead of a bare "no match".
  function getNoMatchMessage() {
    if (filters.sourceType === "SC" && filters.sourceCode) {
      return `لا توجد قيود للجرد ${filters.sourceCode} — الجرد بدون فروق لا يُنشئ قيدًا`;
    }
    return "لا توجد قيود مطابقة";
  }

  function renderEntries() {
    if (loading) return <LoadingState message="جارٍ تحميل القيود..." />;
    // A bad filter (400) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message={getNoMatchMessage()} action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد قيود بعد" />
      );
    }
    return (
      <>
        <EntriesTable rows={items} />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  function renderContent() {
    if (listsLoading) return <LoadingState />;
    if (listsError) return <ErrorState message={listsError} onRetry={reloadLists} />;
    return (
      <>
        {renderFilters()}
        {renderEntries()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="القيود اليومية"
        subtitle="كل القيود: الآلية من المستندات واليدوية"
        action={
          <Button to="/journal-entries/new">
            <Plus size={18} />
            قيد يدوي جديد
          </Button>
        }
      />
      {successMessage && (
        <Alert type="success" className="mb-4" onClose={hideSuccessMessage}>
          {successMessage}
        </Alert>
      )}
      {refreshError && (
        <Alert type="error" className="mb-4">
          {refreshError}
        </Alert>
      )}
      {renderContent()}
    </div>
  );
}

export default JournalEntries;
