// One purchase cost: /purchase-costs/:id (purchase-costs.view) — read only, with the actions.
// The buttons follow the state machine (week10flow §6): costActions.js. ترحيل raises the average of the goods still in
// the warehouse (the rest → 5101) and writes the entry; إلغاء takes off what is still there and reverses the entry.
// «عرض القيد» / «عرض القيود» = DocumentEntriesButton (LC). After an action the document the server returned is shown
// at once (setData: its allocations are filled on post). 409 INVALID_STATUS / 404, or a post refused → the Arabic
// message + a silent refresh (the buttons follow the real state).
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
import DocumentEntriesButton from "../../components/documents/DocumentEntriesButton";
import SectionCard from "../../components/documents/SectionCard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { isNotFoundError } from "../../utils/errors";
import { canViewCost } from "../../utils/permissions";
import { getCostActions } from "./costActions";
import { NOT_FOUND_TEXT, getCostActionErrorMessage } from "./costForm";
import { cancelPurchaseCost, deletePurchaseCost, getPurchaseCost, postPurchaseCost } from "./purchaseCostsApi";
import AllocationTable from "./components/AllocationTable";
import { PurchaseCostInfo, PurchaseCostLines } from "./components/PurchaseCostInfo";

const LIST_LINK = "/purchase-costs";

async function loadCost(id) {
  try {
    return await getPurchaseCost(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

function PurchaseCostDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const showCost = canViewCost(useSessionUser());
  const { data: cost, loading, error, refreshError, reload, refresh, setData } = useLoadData(() => loadCost(id), [id]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const ready = !loading && !error && cost;

  function showActionError(err, action) {
    hideSuccessMessage();
    setActionError(getCostActionErrorMessage(err, action));
    refresh();
  }

  function showUpdated(updated, message) {
    setData(updated);
    setActionError("");
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postPurchaseCost(cost.id), `تم ترحيل ${cost.code}: متوسط تكلفة الأصناف اتغيّر واتعمل القيد`);
    } catch (err) {
      showActionError(err, "post");
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelPurchaseCost(cost.id), `تم إلغاء ${cost.code} وعكس قيده`);
    } catch (err) {
      showActionError(err, "cancel");
    }
  }

  async function handleDelete() {
    try {
      await deletePurchaseCost(cost.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف ${cost.code}` } });
    } catch (err) {
      showActionError(err, "delete");
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!cost) {
      return (
        <EmptyState
          message={NOT_FOUND_TEXT}
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى مصاريف الشراء
            </Button>
          }
        />
      );
    }
    const posted = cost.status !== "DRAFT";
    return (
      <>
        <PurchaseCostInfo cost={cost} />
        <PurchaseCostLines cost={cost} />
        <SectionCard title="التوزيع على الأصناف">
          {!posted && (
            <p className="mb-2 text-xs text-slate-500">
              «على المخزون» و«على تكلفة المبيعات» بيتحسبوا لما ترحّل، حسب البضاعة اللي لسه في المخزن ساعتها
            </p>
          )}
          {cost.status === "CANCELLED" && (
            <p className="mb-2 text-xs text-slate-500">التوزيع زي ما اترحّل: الإلغاء شال اللي كان لسه في المخزن وعكس القيد</p>
          )}
          <AllocationTable rows={cost.allocations ?? []} showCost={showCost} posted={posted} totalAmount={cost.totalAmount} />
        </SectionCard>
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        مصاريف شراء <span dir="ltr">{cost.code}</span>
      </span>
      <StatusBadge status={cost.status} />
    </span>
  ) : (
    "مصاريف شراء"
  );
  const actions = ready ? getCostActions(cost, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete }) : [];

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: LIST_LINK, label: "مصاريف الشراء" }}
        action={
          ready && (
            <>
              <DocumentActions key={cost.status} actions={actions} />
              <DocumentEntriesButton sourceType="LC" document={cost} />
              <AuditLogButton entityType="PurchaseCost" record={cost} />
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

export default PurchaseCostDetails;
