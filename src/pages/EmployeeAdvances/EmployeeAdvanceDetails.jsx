// One advance: /employee-advances/:id — read only, with the actions (advanceActions.js). «صرف السلفة» writes the entry
// (1107 debit / the cash box credit, dated advanceDate); «إلغاء السلفة» reverses it with the same date (refused
// while a POSTED payroll took an installment). After an action the advance the server returned is shown right away.
// 409 INVALID_STATUS / 404 / a refused action → the Arabic message + a silent refresh. Another branch's = 404.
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
import { getAdvanceErrorMessage } from "./advanceHelpers";
import { getAdvanceActions } from "./advanceActions";
import { cancelAdvance, deleteAdvance, getAdvance, postAdvance } from "./employeeAdvancesApi";
import AdvanceInfo from "./components/AdvanceInfo";

const LIST_LINK = "/employee-advances";

async function loadAdvance(id) {
  try {
    return await getAdvance(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

function EmployeeAdvanceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: advance, loading, error, refreshError, reload, refresh, setData } = useLoadData(
    () => loadAdvance(id),
    [id],
  );
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const ready = !loading && !error && advance;

  function showActionError(err, action) {
    hideSuccessMessage();
    setActionError(getAdvanceErrorMessage(err, action));
    refresh();
  }

  function showUpdated(updated, message) {
    setData(updated);
    setActionError("");
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postAdvance(advance.id), `تم صرف السلفة ${advance.code}`);
    } catch (err) {
      showActionError(err, "post");
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelAdvance(advance.id), `تم إلغاء السلفة ${advance.code} وعكس قيدها`);
    } catch (err) {
      showActionError(err, "cancel");
    }
  }

  async function handleDelete() {
    try {
      await deleteAdvance(advance.id);
      navigate(LIST_LINK, { state: { successMessage: `تم مسح السلفة ${advance.code}` } });
    } catch (err) {
      showActionError(err, "delete");
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!advance) {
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
    return <AdvanceInfo advance={advance} />;
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        السلفة <span dir="ltr">{advance.code}</span>
      </span>
      <StatusBadge status={advance.status} />
    </span>
  ) : (
    "السلفة"
  );
  const actions = ready
    ? getAdvanceActions(advance, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete })
    : [];

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: LIST_LINK, label: "سلف الموظفين" }}
        action={
          ready && (
            <>
              <DocumentActions key={advance.status} actions={actions} />
              <DocumentEntriesButton sourceType="EA" document={advance} />
              <AuditLogButton entityType="EmployeeAdvance" record={advance} />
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

export default EmployeeAdvanceDetails;
