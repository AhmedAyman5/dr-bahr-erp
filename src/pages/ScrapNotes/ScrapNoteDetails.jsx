// One scrap note (إذن هالك): /scrap-notes/:id — read only, with the actions (scrapActions.js, week8flow §6.2).
// ترحيل takes every line OUT of the warehouse at its average cost (saved per line) and writes 5103 الهالك والتالف
// debit / 1104 المخزون credit; إلغاء الإذن brings the pieces back at the same cost (a reversing entry).
// After an action the note the server returned is shown right away (no reload). 409 INVALID_STATUS / 404, or a post
// refused for stock → the Arabic message + a silent refresh, so the buttons and the stock warning follow the real state.
// A DRAFT warns before posting: lines that need more pieces than the warehouse has now (ترحيل disabled).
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
import useSessionUser from "../../hooks/useSessionUser";
import { getShortLines } from "../../utils/documentStock";
import { getLineError, isNotFoundError } from "../../utils/errors";
import { hasPermission } from "../../utils/permissions";
import { getScrapActions } from "./scrapActions";
import { getScrapErrorMessage } from "./scrapNoteHelpers";
import {
  cancelScrapNote,
  deleteScrapNote,
  getProducts,
  getScrapNote,
  getWarehouseStock,
  postScrapNote,
} from "./scrapNotesApi";
import ScrapLinesCard from "./components/ScrapLinesCard";
import ScrapNoteInfo from "./components/ScrapNoteInfo";

const LIST_LINK = "/scrap-notes";

// A record, or null when it does not exist / was deleted / is refused (a hint only: never a page error).
async function orNull(load) {
  try {
    return await load();
  } catch (err) {
    if (isNotFoundError(err) || err?.response?.status === 403) return null;
    throw err;
  }
}

// The note (null = not found) + the primary unit name of every product ("= 24 قطعة", products.view only) + the stock
// of a DRAFT's warehouse (the "not enough stock" alert).
async function loadDetails(id, canListProducts) {
  let note;
  try {
    note = await getScrapNote(id);
  } catch (err) {
    if (isNotFoundError(err)) return { note: null };
    throw err;
  }
  const [products, stockRows] = await Promise.all([
    canListProducts ? orNull(getProducts) : null,
    note.status === "DRAFT" ? orNull(() => getWarehouseStock(note.warehouseId)) : null,
  ]);
  const primaryUnits = new Map((products ?? []).map((product) => [product.id, product.primaryItemUnit?.name ?? ""]));
  return { note, primaryUnits, stockRows };
}

// getShortLines reads product.itemType: every scrap line is a STOCK product.
function withStockType(note) {
  return { ...note, lines: note.lines.map((line) => ({ ...line, product: { ...line.product, itemType: "STOCK" } })) };
}

function ScrapNoteDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canListProducts = hasPermission(useSessionUser(), "products.view");
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(
    () => loadDetails(id, canListProducts),
    [id, canListProducts],
  );
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [errorLineIndex, setErrorLineIndex] = useState(null);

  const note = data?.note ?? null;
  const ready = !loading && !error && note;
  const shortLines =
    ready && note.status === "DRAFT" && data.stockRows ? getShortLines(withStockType(note), data.stockRows) : [];
  const shortText =
    shortLines.length > 0
      ? `الكمية المتاحة في «${note.warehouse?.name ?? "المخزن"}» الآن لا تكفي للبنود: ${shortLines.join("، ")} — لا يمكن الترحيل الآن`
      : "";

  function showActionError(err, action) {
    hideSuccessMessage();
    setActionError(getScrapErrorMessage(err, { action, productIds: note?.lines.map((line) => line.productId) ?? [] }));
    const lineError = getLineError(err);
    setErrorLineIndex(lineError ? lineError.lineIndex : null);
    // Someone changed / deleted it meanwhile, or the stock changed: show the real state.
    refresh();
  }

  function showUpdated(updated, message) {
    // After posting / cancelling the stock alert no longer applies (only a DRAFT has one).
    setData({ ...data, note: updated, stockRows: null });
    setActionError("");
    setErrorLineIndex(null);
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postScrapNote(note.id), `تم ترحيل الإذن ${note.code} وخروج البضاعة من «${note.warehouse?.name ?? "المخزن"}»`);
    } catch (err) {
      showActionError(err, "post");
    }
  }

  async function handleCancel() {
    try {
      showUpdated(await cancelScrapNote(note.id), `تم إلغاء الإذن ${note.code} ورجوع البضاعة للمخزن`);
    } catch (err) {
      showActionError(err, "cancel");
    }
  }

  async function handleDelete() {
    try {
      await deleteScrapNote(note.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف الإذن ${note.code}` } });
    } catch (err) {
      showActionError(err, "delete");
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!note) {
      return (
        <EmptyState
          message="الإذن غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى أذون الهالك
            </Button>
          }
        />
      );
    }
    return (
      <>
        {shortText && (
          <Alert type="warning" className="mb-4">
            {shortText}
          </Alert>
        )}
        <ScrapNoteInfo note={note} />
        <ScrapLinesCard note={note} primaryUnits={data.primaryUnits} errorLineIndex={errorLineIndex} />
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        إذن الهالك <span dir="ltr">{note.code}</span>
      </span>
      <StatusBadge status={note.status} />
    </span>
  ) : (
    "إذن الهالك"
  );
  const actions = ready
    ? getScrapActions(
        note,
        { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete },
        shortText ? { disabled: true, title: "الكمية المتاحة في المخزن لا تكفي" } : {},
      )
    : [];

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: LIST_LINK, label: "أذون الهالك" }}
        action={
          ready && (
            <>
              <DocumentActions key={note.status} actions={actions} />
              <DocumentEntriesButton sourceType="SW" document={note} />
              <AuditLogButton entityType="ScrapNote" record={note} />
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

export default ScrapNoteDetails;
