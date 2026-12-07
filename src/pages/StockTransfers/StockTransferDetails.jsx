// One stock transfer (تحويل مخزني): /stock-transfers/:id — read only, with the actions.
// The buttons follow the state machine (week3flow §6.4): transferActions.js.
// ترحيل takes every line OUT of "من مخزن" and INTO "إلى مخزن" at the same moment, at the source's average cost
// (saved per line: تكلفة القطعة, and قيمة التحويل); إلغاء التحويل moves the pieces back at the same cost.
// After an action the transfer the server returned is shown right away (no reload). 409 INVALID_STATUS / 404
// (someone changed it meanwhile) or a post / cancel refused for stock → the Arabic message + a silent refresh, so the
// buttons and the stock warning follow the real state.
// A DRAFT warns before posting: lines that need more pieces than "من مخزن" has now (ترحيل disabled).
// Branch scope (Week 5): a transfer from another branch (scoped user) is read only: no actions + a gray note.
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
import PageLink from "../../components/ui/PageLink";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import { getShortLines } from "../../utils/documentStock";
import { getDefaultCurrency } from "../../utils/documents";
import { getErrorMessage, getLineError, isNotFoundError } from "../../utils/errors";
import {
  cancelStockTransfer,
  deleteStockTransfer,
  getCurrencies,
  getProducts,
  getStockTransfer,
  getWarehouseStock,
  postStockTransfer,
} from "./stockTransfersApi";
import { OTHER_BRANCH_TEXT, getTransferActions, isOtherBranchTransfer } from "./transferActions";
import TransferInfo from "./components/TransferInfo";
import TransferLinesCard from "./components/TransferLinesCard";

const LIST_LINK = "/stock-transfers";

// The source warehouse stock (only a DRAFT needs it: the "not enough stock" alert). A deleted warehouse → null.
async function loadStock(warehouseId) {
  try {
    return await getWarehouseStock(warehouseId);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// The transfer (null = not found) + the default currency (its symbol: costs are in it) + the primary unit name of
// every product ("= 24 قطعة") + the stock of a DRAFT's "من مخزن" (not for a read-only transfer of another branch:
// its warehouse is not the user's → 404).
async function loadDetails(id, user) {
  let transfer;
  try {
    transfer = await getStockTransfer(id);
  } catch (err) {
    if (isNotFoundError(err)) return { transfer: null };
    throw err;
  }
  const [currencies, products, stockRows] = await Promise.all([
    getCurrencies(),
    getProducts(),
    transfer.status === "DRAFT" && !isOtherBranchTransfer(user, transfer) ? loadStock(transfer.fromWarehouseId) : null,
  ]);
  const primaryUnits = new Map(products.map((product) => [product.id, product.primaryItemUnit?.name ?? ""]));
  return { transfer, defaultCurrency: getDefaultCurrency(currencies), primaryUnits, stockRows };
}

function StockTransferDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useSessionUser();
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(() => loadDetails(id, user), [id]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [errorLineIndex, setErrorLineIndex] = useState(null);

  const transfer = data?.transfer ?? null;
  const ready = !loading && !error && transfer;
  const readOnly = Boolean(ready) && isOtherBranchTransfer(user, transfer);
  const defaultSymbol = data?.defaultCurrency?.symbol || data?.defaultCurrency?.code || "";
  const shortLines =
    ready && transfer.status === "DRAFT" && data.stockRows ? getShortLines(transfer, data.stockRows) : [];
  const shortText =
    shortLines.length > 0
      ? `الكمية المتاحة في المخزن المحوَّل منه لا تكفي للبنود: ${shortLines.join("، ")} — لا يمكن الترحيل الآن`
      : "";

  // extra: more text after the Arabic message (a cancel refused for stock).
  function showActionError(err, extra = "") {
    hideSuccessMessage();
    setActionError(getErrorMessage(err) + extra);
    const lineError = getLineError(err);
    setErrorLineIndex(lineError ? lineError.lineIndex : null);
    // Someone changed / deleted it meanwhile, or the stock changed: show the real state (status, stock warning).
    const code = err.response?.data?.code;
    if (code === "INVALID_STATUS" || code === "INSUFFICIENT_STOCK" || isNotFoundError(err)) refresh();
  }

  function showUpdated(updated, message) {
    // After posting / cancelling the stock alert no longer applies (only a DRAFT has one).
    setData({ ...data, transfer: updated, stockRows: null });
    setActionError("");
    setErrorLineIndex(null);
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postStockTransfer(transfer.id), "تم ترحيل التحويل ونقل الكميات");
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleCancel() {
    try {
      showUpdated(
        await cancelStockTransfer(transfer.id),
        `تم إلغاء التحويل وإرجاع الكميات إلى «${transfer.fromWarehouse?.name ?? "المخزن المحوَّل منه"}»`,
      );
    } catch (err) {
      const extra =
        err.response?.data?.code === "INSUFFICIENT_STOCK"
          ? ` — البضاعة لم تعد موجودة كلها في «${transfer.toWarehouse?.name ?? "المخزن المحوَّل إليه"}» (تم بيعها أو تحويلها)`
          : "";
      showActionError(err, extra);
    }
  }

  async function handleDelete() {
    try {
      await deleteStockTransfer(transfer.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف التحويل ${transfer.code}` } });
    } catch (err) {
      showActionError(err);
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
              العودة إلى التحويلات المخزنية
            </Button>
          }
        />
      );
    }
    return (
      <>
        {readOnly && (
          <p className="mb-4 rounded-lg border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-600">
            {OTHER_BRANCH_TEXT}
          </p>
        )}
        {shortLines.length > 0 && (
          <Alert type="warning" className="mb-4">
            الكمية المتاحة في «{transfer.fromWarehouse?.name}» الآن لا تكفي للبنود: {shortLines.join("، ")}. ترحيل
            التحويل يحتاج رصيدًا كافيًا.{" "}
            <PageLink to={`/stock-transfers/${transfer.id}/edit`} className="font-medium underline" fallback={null}>
              تعديل التحويل
            </PageLink>
          </Alert>
        )}
        <TransferInfo transfer={transfer} defaultSymbol={defaultSymbol} />
        <TransferLinesCard
          transfer={transfer}
          primaryUnits={data.primaryUnits}
          defaultSymbol={defaultSymbol}
          errorLineIndex={errorLineIndex}
        />
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        تحويل مخزني <span dir="ltr">{transfer.code}</span>
      </span>
      <StatusBadge status={transfer.status} />
    </span>
  ) : (
    "تحويل مخزني"
  );
  const actions =
    ready && !readOnly
      ? getTransferActions(transfer, shortText, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete })
      : [];

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: LIST_LINK, label: "التحويلات المخزنية" }}
        action={
          ready && (
            <>
              <DocumentActions key={transfer.status} actions={actions} />
              <DocumentEntriesButton sourceType="ST" document={transfer} />
              <AuditLogButton entityType="StockTransfer" record={transfer} />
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

export default StockTransferDetails;
