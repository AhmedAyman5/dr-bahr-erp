// New / edit cash transfer: /cash-transfers/new and /cash-transfers/:id/edit. A FULL PAGE like the vouchers: this
// file loads the data and shows the page states; the form itself is components/CashTransferEditor.
// Edit: only a DRAFT (week8flow §6.1); another status → a message + "عرض التفاصيل"; an unknown / deleted id (or
// another branch's, for a scoped user) → "التحويل غير موجود أو محذوف".
// «من» / «إلى» = GET /accounts/cash (accounts.view or receipt- / payment-vouchers.create): without one of those keys
// the lists are not asked and the editor says why it can't be filled.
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
import { scopeFormLists } from "../../utils/branchScope";
import { isNotFoundError } from "../../utils/errors";
import { DOCUMENT_STATUSES, getLabel } from "../../utils/labels";
import { hasAnyPermission } from "../../utils/permissions";
import { CASH_LIST_KEYS } from "./cashTransferHelpers";
import { getBranches, getCashAccounts, getCashTransfer } from "./cashTransfersApi";
import CashTransferEditor from "./components/CashTransferEditor";

const LIST_LINK = "/cash-transfers";

// The transfer, or null when it does not exist (404): the page shows "not found" instead of an error.
async function loadTransfer(id) {
  try {
    return await getCashTransfer(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// Everything the form needs, in one request round.
async function loadFormData(id, canListCash) {
  const [branches, cashAccounts, transfer] = await Promise.all([
    getBranches(),
    canListCash ? getCashAccounts() : [],
    id ? loadTransfer(id) : null,
  ]);
  return { lists: { branches, cashAccounts }, transfer };
}

function CashTransferForm() {
  // Branch scope (Week 5): the branch OPTIONS of a scoped user = his branch only (preselected, locked).
  const user = useSessionUser();
  const canListCash = hasAnyPermission(user, CASH_LIST_KEYS);
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { data, loading, error, refreshError, reload, refresh } = useLoadData(
    () => loadFormData(id, canListCash),
    [id ?? "", canListCash],
  );
  const transfer = data?.transfer ?? null;
  const ready = !loading && !error && data;

  const title =
    isEdit && ready && transfer ? (
      <span className="inline-flex flex-wrap items-center gap-3">
        <span>
          تعديل التحويل <span dir="ltr">{transfer.code}</span>
        </span>
        <StatusBadge status={transfer.status} />
      </span>
    ) : isEdit ? (
      "تعديل التحويل"
    ) : (
      "تحويل جديد"
    );
  const back =
    isEdit && transfer
      ? { to: `${LIST_LINK}/${transfer.id}`, label: `التحويل ${transfer.code}` }
      : { to: LIST_LINK, label: "تحويل النقدية" };

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (isEdit && !transfer) {
      return (
        <EmptyState
          message="التحويل غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى تحويل النقدية
            </Button>
          }
        />
      );
    }
    if (isEdit && transfer.status !== "DRAFT") {
      return (
        <EmptyState
          message={`لا يمكن تعديل تحويل حالته «${getLabel(DOCUMENT_STATUSES, transfer.status)}»`}
          action={
            <Button to={`${LIST_LINK}/${transfer.id}`} variant="secondary">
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
        <CashTransferEditor
          key={id ?? "new"}
          transfer={transfer}
          lists={scopeFormLists(user, data.lists)}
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

export default CashTransferForm;
