// One vehicle expense: /vehicle-expenses/:id (vehicle-expenses.view) — read only, with the actions.
// The buttons follow the state machine (week7flow §6.2): expenseActions.js. ترحيل writes the entry (the type's
// expense account debit with the vehicle / the cash account, or 2101 + the supplier, credit) and raises the vehicle's
// odometer; إلغاء reverses the entry with the same date. «عرض القيد» / «عرض القيود» = DocumentEntriesButton (VX).
// After an action the expense the server returned is shown at once (setData). 409 INVALID_STATUS / 404, or a post
// refused (a choice deleted since the save) → the Arabic message + a silent refresh (the buttons follow the real state).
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
import { getExpenseActions } from "./expenseActions";
import { getExpenseErrorMessage } from "./expenseForm";
import {
  cancelVehicleExpense,
  deleteVehicleExpense,
  getVehicleExpense,
  postVehicleExpense,
} from "./vehicleExpensesApi";
import VehicleExpenseInfo from "./components/VehicleExpenseInfo";

async function loadExpense(id) {
  try {
    return await getVehicleExpense(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

function VehicleExpenseDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: expense, loading, error, refreshError, reload, refresh, setData } = useLoadData(() => loadExpense(id), [id]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const ready = !loading && !error && expense;

  function showActionError(err) {
    hideSuccessMessage();
    setActionError(getExpenseErrorMessage(err));
    refresh();
  }

  function showUpdated(updated, message) {
    setData(updated);
    setActionError("");
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postVehicleExpense(expense.id), `تم ترحيل المصروف ${expense.code}`);
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelVehicleExpense(expense.id), `تم إلغاء المصروف ${expense.code} وعكس قيده`);
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleDelete() {
    try {
      await deleteVehicleExpense(expense.id);
      navigate("/vehicle-expenses", { state: { successMessage: `تم حذف المصروف ${expense.code}` } });
    } catch (err) {
      showActionError(err);
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!expense) {
      return (
        <EmptyState
          message="المصروف غير موجود أو محذوف"
          action={
            <Button to="/vehicle-expenses" variant="secondary">
              العودة إلى مصروفات العربيات
            </Button>
          }
        />
      );
    }
    return <VehicleExpenseInfo expense={expense} />;
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        مصروف عربية <span dir="ltr">{expense.code}</span>
      </span>
      <StatusBadge status={expense.status} />
    </span>
  ) : (
    "مصروف عربية"
  );
  const actions = ready
    ? getExpenseActions(expense, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete })
    : [];

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: "/vehicle-expenses", label: "مصروفات العربيات" }}
        action={
          ready && (
            <>
              <DocumentActions key={expense.status} actions={actions} />
              <DocumentEntriesButton sourceType="VX" document={expense} />
              <AuditLogButton entityType="VehicleExpense" record={expense} />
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

export default VehicleExpenseDetails;
