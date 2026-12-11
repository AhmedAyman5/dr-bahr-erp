// One cash transfer: /cash-transfers/:id — read only, with the actions (transferActions.js, week8flow §6.1).
// ترحيل writes the entry («إلى» debit the amount, 5207 مصروفات بنكية debit the fee, «من» credit amount + fee);
// إلغاء reverses it with the same date. After an action the transfer the server returned is shown right away (no
// reload). 409 INVALID_STATUS / 404, or a post refused (an account no longer a cash box since the save) → the Arabic
// message + a silent refresh, so the buttons follow the real state. Another branch's transfer (scoped user) = 404.
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
import DocumentEntriesButton from "../../components/documents/DocumentEntriesButton";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import { isNotFoundError } from "../../utils/errors";
import { getTransferErrorMessage } from "./cashTransferHelpers";
import { cancelCashTransfer, deleteCashTransfer, getCashTransfer, postCashTransfer } from "./cashTransfersApi";
import { getTransferActions } from "./transferActions";
import CashTransferInfo from "./components/CashTransferInfo";

const LIST_LINK = "/cash-transfers";

// The transfer, or null when it does not exist / was deleted (a 404 is not a page error).
async function loadTransfer(id) {
  try {
    return await getCashTransfer(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

function CashTransferDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: transfer, loading, error, refreshError, reload, refresh, setData } = useLoadData(
    () => loadTransfer(id),
    [id],
  );
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const ready = !loading && !error && transfer;

  function showActionError(err, action) {
    hideSuccessMessage();
    setActionError(
      getTransferErrorMessage(err, {
        action,
        fromAccountId: transfer?.fromAccountId,
        toAccountId: transfer?.toAccountId,
      }),
    );
    // Changed / deleted meanwhile, or an account changed since the save: show the real state.
    refresh();
  }

  function showUpdated(updated, message) {
    setData(updated);
    setActionError("");
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postCashTransfer(transfer.id), `تم ترحيل التحويل ${transfer.code}`);
    } catch (err) {
      showActionError(err, "post");
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelCashTransfer(transfer.id), `تم إلغاء التحويل ${transfer.code} وعكس قيده`);
    } catch (err) {
      showActionError(err, "cancel");
    }
  }

  async function handleDelete() {
    try {
      await deleteCashTransfer(transfer.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف التحويل ${transfer.code}` } });
    } catch (err) {
      showActionError(err, "delete");
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!transfer) {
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
    return <CashTransferInfo transfer={transfer} />;
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        التحويل <span dir="ltr">{transfer.code}</span>
      </span>
      <StatusBadge status={transfer.status} />
    </span>
  ) : (
    "التحويل"
  );
  const actions = ready
    ? getTransferActions(transfer, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete })
    : [];

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: LIST_LINK, label: "تحويل النقدية" }}
        action={
          ready && (
            <>
              <DocumentActions key={transfer.status} actions={actions} />
              <DocumentEntriesButton sourceType="CT" document={transfer} />
              <AuditLogButton entityType="CashTransfer" record={transfer} />
            </>
          )
        }
      />
      {successMessage && (
        <Alert type="success" className="mb-4" onClose={hideSuccessMessage}>
          {successMessage}
        </Alert>
      )}
      {actionError && (
        <Alert type="error" className="mb-4" onClose={() => setActionError("")}>
          {actionError}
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

export default CashTransferDetails;
