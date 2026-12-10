// Audit log (سجل العمليات) — every write in the system (create, edit, delete, post, cancel, status, login, failed
// login, password change, settings, import) leaves ONE line, written by the server. Read only, NEWEST first.
// Docs: ../backend/doc/week5/audit.txt, FRONTEND_WEEK5_READ_FIRST.txt PART 6. Needs audit.view (not branch-scoped).
//
// A paginated list like pages/StockMovements. Filters: العملية · المستخدم (only with users.manage: GET /users needs
// it) · نوع السجل · الكود (exact, applied 400 ms after typing) · الفرع · من / إلى (plain Cairo days).
// From a record's "السجل" button: /audit-logs?entityType=SalesInvoice&entityId=<id>(&entityCode=SI-…) → the
// starting filters + a removable chip "سجل: فاتورة بيع SI-…" (entityId has no input). The first change clears the URL.
// "بواسطة <username>" in the table filters by that user; when the المستخدم Select can't show it (no users.manage, or a
// deleted user) a removable chip "المستخدم: <username>" says it.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Pagination from "../../components/ui/Pagination";
import useDateRangeFilter from "../../hooks/useDateRangeFilter";
import useDebouncedCallback from "../../hooks/useDebouncedCallback";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useSessionUser from "../../hooks/useSessionUser";
import { hasPermission } from "../../utils/permissions";
import { getAuditLogs, getBranches, getPermissions, getUsers } from "./auditLogsApi";
import AuditDetailsModal from "./components/AuditDetailsModal";
import AuditFilters from "./components/AuditFilters";
import AuditLogsTable from "./components/AuditLogsTable";

const NO_FILTERS = {
  action: "",
  userId: "",
  entityType: "",
  entityId: "",
  entityCode: "",
  branchId: "",
  dateFrom: "",
  dateTo: "",
};

// The filter lists: branches always; users / permission labels only when the user may read them (else 403).
async function loadLists(canListUsers, canReadPermissions) {
  const [branches, users, permissionGroups] = await Promise.all([
    getBranches(),
    canListUsers ? getUsers() : null,
    canReadPermissions ? getPermissions() : null,
  ]);
  // { key: label } of every permission, or null → the details show the keys themselves.
  const permissionLabels = permissionGroups
    ? Object.fromEntries(permissionGroups.flatMap((group) => group.items.map((item) => [item.key, item.label])))
    : null;
  return { branches, users, permissionLabels };
}

function AuditLogs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sessionUser = useSessionUser();
  const canListUsers = hasPermission(sessionUser, "users.manage");
  const canReadPermissions = hasPermission(sessionUser, "roles.manage");

  const lists = useLoadData(() => loadLists(canListUsers, canReadPermissions), [canListUsers, canReadPermissions]);
  const branches = lists.data?.branches ?? [];
  const users = lists.data?.users ?? null;
  const permissionLabels = lists.data?.permissionLabels ?? null;

  // Starting filters: the record from the link when there is one (used only on the first render).
  const { items, meta, filters, loading, error, reload, setPage, setPageSize, setFilters } = usePaginatedData(
    getAuditLogs,
    {
      ...NO_FILTERS,
      entityType: searchParams.get("entityType") || "",
      entityId: searchParams.get("entityId") || "",
    },
  );
  // The chip's code: only text (the link's entityCode is not a filter: entityId already is exact).
  const [chipCode] = useState(() => searchParams.get("entityCode") || "");

  // The code box shows what is typed at once; the filter follows 400 ms after the last key.
  const [codeText, setCodeText] = useState("");
  const applyCode = useDebouncedCallback((text) => changeFilters({ entityCode: text.trim() }), 400);
  const dateRange = useDateRangeFilter((dates) => changeFilters(dates));

  const [lineToShow, setLineToShow] = useState(null);
  // The username of the last "بواسطة <username>" click: the text of the user chip.
  const [clickedUsername, setClickedUsername] = useState("");

  const filtersApplied = Object.values(filters).some(Boolean);
  const anyFilter = filtersApplied || codeText.trim() !== "" || dateRange.touched;

  function changeFilters(changes) {
    setFilters(changes);
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }

  function changeCode(text) {
    setCodeText(text);
    applyCode(text);
  }

  // A record id belongs to its kind: another kind drops the record chip too.
  function changeEntityType(entityType) {
    changeFilters({ entityType, entityId: "" });
  }

  // "بواسطة <username>" → only that user's lines (page 1, the URL query cleared like every filter change).
  function filterByUser(line) {
    setClickedUsername(line.username);
    changeFilters({ userId: line.userId });
  }

  // The chip shows the user filter when the Select can't (hidden without users.manage, or a deleted user's id).
  function getUserChipName() {
    if (!filters.userId) return "";
    if (users && users.some((user) => user.id === filters.userId)) return "";
    return clickedUsername || "مستخدم محذوف";
  }

  function clearFilters() {
    applyCode.cancel();
    setCodeText("");
    dateRange.clear();
    changeFilters(NO_FILTERS);
  }

  function findBranchName(branchId) {
    return branches.find((branch) => branch.id === branchId)?.name;
  }

  function renderLines() {
    if (loading) return <LoadingState message="جارٍ تحميل العمليات..." />;
    // A bad filter (400 VALIDATION_FAILED) lands here too, with its Arabic message; the filters stay above.
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="لا توجد عمليات تطابق الفلاتر" action={<ClearFiltersButton onClick={clearFilters} />} />
      ) : (
        <EmptyState message="لا توجد عمليات" />
      );
    }
    return (
      <>
        <AuditLogsTable
          rows={items}
          findBranchName={findBranchName}
          onShowDetails={setLineToShow}
          onUserClick={filterByUser}
        />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    return (
      <>
        <AuditFilters
          filters={filters}
          users={users}
          userChipName={getUserChipName()}
          branches={branches}
          codeText={codeText}
          chipCode={chipCode}
          dateRange={dateRange}
          anyFilter={anyFilter}
          onChange={changeFilters}
          onEntityTypeChange={changeEntityType}
          onCodeChange={changeCode}
          onClear={clearFilters}
        />
        {renderLines()}
      </>
    );
  }

  function lineBranchName(line) {
    if (!line.branchId) return "-";
    return findBranchName(line.branchId) ?? "فرع محذوف";
  }

  return (
    <div>
      <PageHeader title="سجل العمليات" subtitle="كل عملية اتعملت في البرنامج: مين عملها، وإمتى، وإيه اللي اتغير — الأحدث أولاً" />
      {renderContent()}
      {lineToShow && (
        <AuditDetailsModal
          line={lineToShow}
          branchName={lineBranchName(lineToShow)}
          permissionLabels={permissionLabels}
          onClose={() => setLineToShow(null)}
        />
      )}
    </div>
  );
}

export default AuditLogs;
