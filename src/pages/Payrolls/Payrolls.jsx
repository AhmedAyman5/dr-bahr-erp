// مسير الرواتب (payrolls, PY) — the list (/payrolls, payroll.view; FRONTEND_WEEK11_READ_FIRST PART 3 A, payroll.txt
// B2). Paginated on the server, the newest month first, the header only. Filters: الفرع (hidden for a scoped user) ·
// الشهر · الحالة. From a link (the month lock on the attendance / bonuses pages): ?branchId=&month=&status= = the
// starting filters, read once; the first change clears the query.
// «مسير جديد» (payroll.create) = PayrollFormModal → POST answers the whole computed payroll → its page.
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ClearFiltersButton from "../../components/ui/ClearFiltersButton";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import MonthInput from "../../components/ui/MonthInput";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import useLoadData from "../../hooks/useLoadData";
import usePaginatedData from "../../hooks/usePaginatedData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { DOCUMENT_STATUSES } from "../../utils/labels";
import { hasAnyPermission, hasPermission, isBranchScoped } from "../../utils/permissions";
import { CASH_LIST_KEYS } from "./payrollHelpers";
import { getBranches, getCashAccounts, getPayrolls } from "./payrollsApi";
import PayrollFormModal from "./components/PayrollFormModal";
import PayrollsTable from "./components/PayrollsTable";

const NO_FILTERS = { branchId: "", month: "", status: "" };
const MONTH_PATTERN = /^\d{4}-\d{2}$/;

// The starting filters from the query (an unknown status / a bad month is ignored).
function filtersFromLink(searchParams) {
  const status = searchParams.get("status") || "";
  const month = searchParams.get("month") || "";
  return {
    branchId: searchParams.get("branchId") || "",
    month: MONTH_PATTERN.test(month) ? month : "",
    status: DOCUMENT_STATUSES.some((item) => item.value === status) ? status : "",
  };
}

// The branches + the cash boxes for «مسير جديد» (null without the keys).
async function loadLists(canListCash) {
  const [branches, cashAccounts] = await Promise.all([getBranches(), canListCash ? getCashAccounts() : null]);
  return { branches, cashAccounts };
}

// The branch a new payroll starts with: a scoped user's own, else the user's branch, else the only one.
function startBranch(user, branches) {
  if (isBranchScoped(user)) return user.branchId ?? "";
  if (user.branchId && branches.some((branch) => branch.id === user.branchId)) return user.branchId;
  return branches.length === 1 ? branches[0].id : "";
}

function Payrolls() {
  const user = useSessionUser();
  const navigate = useNavigate();
  const scoped = isBranchScoped(user);
  const canCreate = hasPermission(user, "payroll.create");
  const canListCash = hasAnyPermission(user, CASH_LIST_KEYS);
  const [searchParams, setSearchParams] = useSearchParams();
  const [successMessage, , hideSuccessMessage] = useRouteMessage();
  const [formOpen, setFormOpen] = useState(false);

  const lists = useLoadData(() => loadLists(canListCash), [canListCash]);
  const { items, meta, filters, loading, error, refreshError, reload, setPage, setPageSize, setFilters } =
    usePaginatedData(getPayrolls, { ...NO_FILTERS, ...filtersFromLink(searchParams) });

  const filtersApplied = Object.values(filters).some(Boolean);

  function changeFilters(changes) {
    setFilters(changes);
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }

  function renderFilters() {
    const { branches } = lists.data;
    return (
      <div className="mb-4 rounded-card border border-surface-border bg-surface p-4 shadow-card">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {!scoped && (
            <Select
              label="الفرع"
              value={filters.branchId}
              onChange={(event) => changeFilters({ branchId: event.target.value })}
              options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
              placeholder="كل الفروع"
            />
          )}
          <MonthInput
            label="الشهر"
            value={filters.month}
            onChange={(month) => changeFilters({ month })}
            placeholder="كل الشهور"
          />
          <Select
            label="الحالة"
            value={filters.status}
            onChange={(event) => changeFilters({ status: event.target.value })}
            options={DOCUMENT_STATUSES}
            placeholder="كل الحالات"
          />
        </div>
        {filtersApplied && (
          <div className="mt-4 flex justify-end">
            <ClearFiltersButton onClick={() => changeFilters(NO_FILTERS)} />
          </div>
        )}
      </div>
    );
  }

  function renderPayrolls() {
    if (loading) return <LoadingState message="جارٍ تحميل مسيرات الرواتب..." />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (items.length === 0) {
      return filtersApplied ? (
        <EmptyState message="مفيش مسيرات تطابق الفلاتر" action={<ClearFiltersButton onClick={() => changeFilters(NO_FILTERS)} />} />
      ) : (
        <EmptyState message="لسه مفيش مسيرات رواتب" />
      );
    }
    return (
      <>
        <PayrollsTable rows={items} />
        <Pagination meta={meta} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </>
    );
  }

  function renderContent() {
    if (lists.loading) return <LoadingState />;
    if (lists.error) return <ErrorState message={lists.error} onRetry={lists.reload} />;
    return (
      <>
        {renderFilters()}
        {renderPayrolls()}
      </>
    );
  }

  return (
    <div>
      <PageHeader
        title="مسير الرواتب"
        subtitle="مرتبات موظفين الفرع عن شهر: بتتحسب من الحضور والمكافآت والجزاءات والسلف، وبتتصرف بقيد واحد"
        action={
          canCreate && (
            <Button onClick={() => setFormOpen(true)} disabled={!lists.data}>
              <Plus size={18} />
              مسير جديد
            </Button>
          )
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

      {formOpen && (
        <PayrollFormModal
          payroll={null}
          branches={lists.data.branches}
          cashAccounts={lists.data.cashAccounts}
          startBranchId={startBranch(user, lists.data.branches)}
          onClose={() => setFormOpen(false)}
          onSaved={(saved) =>
            navigate(`/payrolls/${saved.id}`, {
              state: { successMessage: `اتحسب المسير ${saved.code}: راجع الأرقام، وبعدين اضغط «صرف الرواتب»` },
            })
          }
          onRefreshLists={lists.refresh}
        />
      )}
    </div>
  );
}

export default Payrolls;
