// New / edit advance: /employee-advances/new and /employee-advances/:id/edit (payroll.create). A FULL PAGE like the
// cash transfers: this file loads the data and shows the page states; the form itself is components/AdvanceEditor.
// Edit: only a DRAFT; another status → a message + "عرض التفاصيل"; an unknown / deleted id (or another branch's, for
// a scoped user) → "السلفة غير موجودة أو محذوفة". الموظف = GET /employees (employees.view or users.manage; a scoped
// user's branch only); «اتصرفت من» = GET /accounts/cash (accounts.view or receipt- / payment-vouchers.create).
import { useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useSessionUser from "../../hooks/useSessionUser";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import { hasAnyPermission, hasPermission, isBranchScoped } from "../../utils/permissions";
import { CASH_LIST_KEYS } from "./advanceHelpers";
import { getAdvance, getCashAccounts, getEmployees } from "./employeeAdvancesApi";
import AdvanceEditor from "./components/AdvanceEditor";

const LIST_LINK = "/employee-advances";

async function loadAdvance(id) {
  try {
    return await getAdvance(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

async function loadFormData(id, canListEmployees, canListCash, scopedBranchId) {
  const [employees, cashAccounts, advance] = await Promise.all([
    canListEmployees ? getEmployees() : [],
    canListCash ? getCashAccounts() : [],
    id ? loadAdvance(id) : null,
  ]);
  const inScope = scopedBranchId !== null ? employees.filter((item) => item.branchId === scopedBranchId) : employees;
  return { lists: { employees: inScope, cashAccounts }, advance };
}

function EmployeeAdvanceForm() {
  const user = useSessionUser();
  const canListEmployees = hasPermission(user, "employees.view") || hasPermission(user, "users.manage");
  const canListCash = hasAnyPermission(user, CASH_LIST_KEYS);
  const scopedBranchId = isBranchScoped(user) ? (user.branchId ?? "") : null;
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(id, canListEmployees, canListCash, scopedBranchId),
    [id ?? "", canListEmployees, canListCash, scopedBranchId],
  );
  const advance = data?.advance ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && advance ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل السلفة <span dir="ltr">{advance.code}</span>
        </span>
        <StatusBadge status={advance.status} />
      </span>
    ) : isEdit ? (
      "تعديل السلفة"
    ) : (
      "سلفة جديدة"
    );
  const back =
    isEdit && advance
      ? { to: `${LIST_LINK}/${advance.id}`, label: `السلفة ${advance.code}` }
      : { to: LIST_LINK, label: "سلف الموظفين" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !advance) {
      return (
        <EmptyState
          message="السلفة غير موجودة أو محذوفة"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى سلف الموظفين
            </Button>
          }
        />
      );
    }
    if (isEdit && advance.status !== "DRAFT") {
      return (
        <EmptyState
          message={`ماينفعش تعدّل سلفة حالتها «${getLabel(DOCUMENT_STATUSES, advance.status)}»`}
          action={
            <Button to={`${LIST_LINK}/${advance.id}`} variant="secondary">
              عرض التفاصيل
            </Button>
          }
        />
      );
    }
    return (
      <>
        {refreshError && (
          <Alert type="error" className="mb-4">
            {refreshError}
          </Alert>
        )}
        <AdvanceEditor
          key={id ?? "new"}
          advance={advance}
          lists={data.lists}
          canListEmployees={canListEmployees}
          canListCash={canListCash}
          onRefreshLists={refresh}
        />
      </>
    );
  }

  return (
    <div>
      <PageHeader title={title} back={back} />
      {renderContent()}
    </div>
  );
}

export default EmployeeAdvanceForm;
