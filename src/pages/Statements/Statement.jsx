// A statement (كشف حساب): ONE component for four screens, the kind comes from the route (statementKinds.js):
//   /customers/:id/statement · /suppliers/:id/statement · /employees/:id/statement (Week 7) · /accounts/:id/ledger
//   (+ the الفرع filter).
// Read only; every number is the SERVER's (statements.txt). Filters: من / إلى تاريخ (none = everything) and, for an
// account, الفرع. A filter change loads again WITHOUT the full spinner: the last statement stays (dimmed) meanwhile.
// 404 = the record does not exist / was deleted — or (ledger) the chosen branch was deleted: then the statement is
// loaded again without the branch and the filter goes back to "كل الفروع" with a note.
// Filters from a link (Week 6: an aging row, a ledger link of the income statement / balance sheet):
// ?dateFrom=&dateTo= (+ ?branchId= for a ledger) are read ONCE as the starting filters (a value that is not a
// "YYYY-MM-DD" day is ignored); the first filter change (or "مسح الفلاتر") clears the query string. Without a query
// the page starts with no filters, as before.
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import DateRangeInputs from "../../components/ui/DateRangeInputs";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import FiltersStatusRow from "../../components/ui/FiltersStatusRow";
import LoadingState from "../../components/ui/LoadingState";
import Select from "../../components/ui/Select";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useLoadData from "../../hooks/useLoadData";
import { isNotFoundError } from "../../utils/errors";
import { getStatementKind } from "./statementKinds";
import { getBranches, getStatement } from "./statementsApi";
import StatementHeader from "./components/StatementHeader";
import StatementTable from "./components/StatementTable";

const NO_FILTERS = { dateFrom: "", dateTo: "", branchId: "" };
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// The starting filters of a link: /customers/<id>/statement?dateTo=2026-12-28 → { dateTo: "2026-12-28", … }.
function filtersFromLink(searchParams, config) {
  const day = (name) => {
    const value = searchParams.get(name) || "";
    return DAY_PATTERN.test(value) ? value : "";
  };
  return {
    dateFrom: day("dateFrom"),
    dateTo: day("dateTo"),
    branchId: config.hasBranchFilter ? searchParams.get("branchId") || "" : "",
  };
}

// The statement, or null on a 404. A 404 with a branch filter may be the BRANCH (deleted): try without it.
// → { statement, branchGone } (branchGone = the branch id that no longer exists, else "").
async function loadStatementOrNull(config, id, filters) {
  try {
    return { statement: await getStatement(config, id, filters), branchGone: "" };
  } catch (err) {
    if (!isNotFoundError(err)) throw err;
    if (!filters.branchId) return { statement: null, branchGone: "" };
  }
  try {
    const statement = await getStatement(config, id, { ...filters, branchId: "" });
    return { statement, branchGone: filters.branchId };
  } catch (err) {
    if (isNotFoundError(err)) return { statement: null, branchGone: "" };
    throw err;
  }
}

// One loader: the statement + (ledger) the branches of the filter. `id` + `filters` say what the answer belongs to.
async function loadPageData(config, id, filters) {
  const [result, branches] = await Promise.all([
    loadStatementOrNull(config, id, filters),
    config.hasBranchFilter ? getBranches() : [],
  ]);
  return { id, filters, branches, ...result };
}

function Statement({ kind }) {
  const config = getStatementKind(kind);
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [linkFilters] = useState(() => filtersFromLink(searchParams, config));
  const [filters, setFilters] = useState(linkFilters);
  const { data, loading, error, reload } = useLoadData(
    () => loadPageData(config, id, filters),
    [id, filters.dateFrom, filters.dateTo, filters.branchId],
  );

  // The branch of the filter was deleted: the statement came back without it → the Select shows "كل الفروع".
  const branchGone = Boolean(data?.branchGone) && data.branchGone === filters.branchId;
  const branchId = branchGone ? "" : filters.branchId;

  // The link's query is only the STARTING filters: the first change clears it.
  function clearLinkQuery() {
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }

  // Every change also drops a deleted branch, so the next request does not ask for it again.
  function changeFilters(changes) {
    clearLinkQuery();
    setFilters((current) => ({ ...current, branchId, ...changes }));
  }

  const dateRange = useDateRangeFilter((dates) => changeFilters(dates), {
    dateFrom: linkFilters.dateFrom,
    dateTo: linkFilters.dateTo,
  });
  const filtersSet = dateRange.touched || Boolean(branchId);

  function clearFilters() {
    clearLinkQuery();
    dateRange.clear();
    setFilters(NO_FILTERS);
  }

  // The answer on screen (null until the first one of THIS record: another id shows the spinner).
  const shown = data && data.id === id ? data : null;
  const statement = shown?.statement ?? null;
  const record = statement?.[config.recordKey];
  const notFoundMessage = `${config.recordLabel} غير موجود أو محذوف`;

  if (!shown && error) {
    return (
      <div>
        <PageHeader title={config.title} back={config.back} />
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }
  if (!shown) {
    return (
      <div>
        <PageHeader title={config.title} back={config.back} />
        <LoadingState message="جارٍ تحميل كشف الحساب..." />
      </div>
    );
  }
  if (!statement) {
    return (
      <div>
        <PageHeader title={config.title} back={config.back} />
        <EmptyState
          message={notFoundMessage}
          action={
            <Button to={config.back.to} variant="secondary">
              العودة إلى {config.back.label}
            </Button>
          }
        />
      </div>
    );
  }

  const appliedFilters = shown.filters;
  const hasDates = Boolean(appliedFilters.dateFrom || appliedFilters.dateTo);

  function renderLines() {
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (statement.lines.length === 0) {
      return <EmptyState message={hasDates ? "لا توجد حركات في هذه الفترة" : "لا توجد حركات"} />;
    }
    return <StatementTable config={config} statement={statement} showOpening={Boolean(appliedFilters.dateFrom)} />;
  }

  return (
    <div>
      <PageHeader
        title={`${config.title}: ${record[config.nameKey]}`}
        subtitle={<span dir="ltr">{record.code}</span>}
        back={config.back}
      />

      {branchGone && (
        <Alert type="warning" className="mb-4">
          الفرع المختار لم يعد موجودًا، يتم عرض كل الفروع
        </Alert>
      )}

      <StatementHeader config={config} statement={statement} openingDate={appliedFilters.dateFrom} hasDates={hasDates} />

      <div className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DateRangeInputs range={dateRange} />
          {config.hasBranchFilter && (
            <Select
              label="الفرع"
              value={branchId}
              onChange={(event) => changeFilters({ branchId: event.target.value })}
              options={[
                { value: "", label: "كل الفروع" },
                ...shown.branches.map((branch) => ({ value: branch.id, label: branch.name })),
              ]}
            />
          )}
        </div>
        <FiltersStatusRow filtersSet={filtersSet} onClear={clearFilters} loading={loading} />
      </div>

      <div className={loading ? "opacity-60" : ""}>{renderLines()}</div>
    </div>
  );
}

export default Statement;
