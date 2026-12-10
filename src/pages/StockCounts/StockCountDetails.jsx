// One stock count (جرد): /stock-counts/:id — the count sheet. DRAFT = counting (type the real quantities, "حفظ العد"
// sends ONLY the changed lines), تعديل البيانات, ترحيل, حذف. POSTED = the result, read only (NO cancel: a mistake is
// fixed with a new count). Buttons: countActions.js.
// ترحيل sets every COUNTED line's stock to what was counted (an ADJUSTMENT «تسوية جرد» for counted − the balance at
// that moment, not the systemQuantity shown since opening); the uncounted lines are left alone.
//
// The typed counts are an overlay on the saved values: edits = { [lineId]: text } for the touched lines only, so a
// save / refresh never needs to copy the server's lines into state. After a save the server's count is shown
// (setData) and the overlay is emptied. 409 INVALID_STATUS / 404 (posted or deleted meanwhile) → the Arabic message +
// a silent refresh, so the sheet follows the real status. Leaving with unsaved counts asks (useUnsavedChanges).
// Week 5: without stock-counts.create the DRAFT sheet is read only (the saved counts, no "حفظ العد").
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
import UnsavedChangesDialog from "../../components/ui/UnsavedChangesDialog";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import useSessionUser from "../../hooks/useSessionUser";
import useUnsavedChanges from "../../hooks/useUnsavedChanges";
import { getDefaultCurrency } from "../../utils/documents";
import { getErrorMessage, getLineError, isNotFoundError } from "../../utils/errors";
import { formatCount } from "../../utils/format";
import { hasPermission } from "../../utils/permissions";
import {
  countSavedLines,
  getDirtyLines,
  getDraftSummary,
  getInitialCounts,
  getPostedSummary,
  lineErrorMessage,
  validateCount,
} from "./countForm";
import { getCountActions } from "./countActions";
import {
  deleteStockCount,
  getCurrencies,
  getProducts,
  getStockCount,
  postStockCount,
  saveCountLines,
} from "./stockCountsApi";
import CountInfo from "./components/CountInfo";
import CountResultTable from "./components/CountResultTable";
import CountSheet from "./components/CountSheet";
import CountSummary from "./components/CountSummary";
import EditCountModal from "./components/EditCountModal";

const LIST_LINK = "/stock-counts";
const NOTHING_COUNTED = "أدخل الكمية الفعلية لبند واحد على الأقل قبل الترحيل";

// The count (null = not found) + the primary unit name of every product ("146 قطعة") + the default currency (the
// costs of a posted count are in it).
async function loadDetails(id) {
  let count;
  try {
    count = await getStockCount(id);
  } catch (err) {
    if (isNotFoundError(err)) return { count: null };
    throw err;
  }
  const [products, currencies] = await Promise.all([getProducts(), getCurrencies()]);
  const primaryUnits = new Map(products.map((product) => [product.id, product.primaryItemUnit?.name ?? ""]));
  return { count, primaryUnits, defaultCurrency: getDefaultCurrency(currencies) };
}

function StockCountDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canCount = hasPermission(useSessionUser(), "stock-counts.create");
  const { data, loading, error, refreshError, reload, refresh, setData } = useLoadData(() => loadDetails(id), [id]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null); // { lineId, message } of a save error
  const [editOpen, setEditOpen] = useState(false);

  const count = data?.count ?? null;
  const ready = !loading && !error && count;
  const isDraft = ready && count.status === "DRAFT";
  const lines = count?.lines ?? [];
  const counts = { ...getInitialCounts(lines), ...edits };
  const dirtyLines = isDraft ? getDirtyLines(lines, counts) : [];
  const invalid = isDraft && lines.some((line) => validateCount(counts[line.id] ?? "") !== "");
  const guard = useUnsavedChanges(dirtyLines.length > 0);
  const defaultSymbol = data?.defaultCurrency?.symbol || data?.defaultCurrency?.code || "";

  function changeCount(lineId, text) {
    setEdits({ ...edits, [lineId]: text });
    if (serverError?.lineId === lineId) setServerError(null);
  }

  // Someone posted / deleted it meanwhile → the message + the real state.
  function showActionError(message, err) {
    hideSuccessMessage();
    setActionError(message);
    if (err.response?.data?.code === "INVALID_STATUS" || isNotFoundError(err)) refresh();
  }

  function showUpdated(updated, message) {
    setData({ ...data, count: updated });
    setActionError("");
    setServerError(null);
    showSuccessMessage(message);
  }

  async function handleSave() {
    const sent = dirtyLines;
    setSaving(true);
    try {
      const updated = await saveCountLines(
        count.id,
        sent.map((line) => ({ lineId: line.id, text: counts[line.id] ?? "" })),
      );
      setEdits({});
      showUpdated(updated, `تم حفظ العد (${formatCount(sent.length, "بند", "بنود")})`);
    } catch (err) {
      // "lines.N.<field>": N = the N-th SENT line → its row in the sheet.
      const lineError = getLineError(err);
      const line = lineError ? sent[lineError.lineIndex] : null;
      if (line) {
        const message = lineErrorMessage(err, lines.indexOf(line), lineError.field);
        setServerError({ lineId: line.id, message });
        showActionError(message, err);
      } else {
        showActionError(getErrorMessage(err), err);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handlePost() {
    try {
      const updated = await postStockCount(count.id);
      showUpdated(updated, `تم ترحيل الجرد وضبط أرصدة ${formatCount(countSavedLines(updated.lines), "صنف", "أصناف")}`);
    } catch (err) {
      const { code, field } = err.response?.data || {};
      showActionError(code === "BAD_REQUEST" && field === "lines" ? NOTHING_COUNTED : getErrorMessage(err), err);
    }
  }

  async function handleDelete() {
    try {
      await deleteStockCount(count.id);
      guard.allowNavigation();
      navigate(LIST_LINK, { state: { successMessage: `تم حذف الجرد ${count.code}` } });
    } catch (err) {
      showActionError(getErrorMessage(err), err);
    }
  }

  function handleHeaderSaved(updated) {
    setEditOpen(false);
    showUpdated(updated, "تم حفظ بيانات الجرد");
  }

  function handleHeaderConflict(message) {
    setEditOpen(false);
    hideSuccessMessage();
    setActionError(message);
    refresh();
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!count) {
      return (
        <EmptyState
          message="الجرد غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى الجرد
            </Button>
          }
        />
      );
    }
    return (
      <>
        <CountInfo count={count} />
        {isDraft ? (
          <>
            <CountSummary summary={getDraftSummary(lines, counts)} />
            <CountSheet
              lines={lines}
              counts={counts}
              onChangeCount={changeCount}
              primaryUnits={data.primaryUnits}
              dirtyCount={dirtyLines.length}
              invalid={invalid}
              saving={saving}
              onSave={handleSave}
              serverError={serverError}
              readOnly={!canCount}
            />
          </>
        ) : (
          <>
            <CountSummary posted summary={getPostedSummary(lines)} />
            <CountResultTable count={count} primaryUnits={data.primaryUnits} defaultSymbol={defaultSymbol} />
          </>
        )}
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        جرد <span dir="ltr">{count.code}</span>
      </span>
      <StatusBadge status={count.status} />
    </span>
  ) : (
    "جرد"
  );
  const actions = ready
    ? getCountActions(
        count,
        { dirty: dirtyLines.length > 0, savedCounted: countSavedLines(lines) },
        { onEdit: () => setEditOpen(true), onPost: handlePost, onDelete: handleDelete },
      )
    : [];

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: LIST_LINK, label: "الجرد" }}
        action={
          ready && (
            <>
              <DocumentActions key={count.status} actions={actions} />
              <DocumentEntriesButton sourceType="SC" document={count} />
              <AuditLogButton entityType="StockCount" record={count} />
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
      {editOpen && count && (
        <EditCountModal
          count={count}
          onClose={() => setEditOpen(false)}
          onSaved={handleHeaderSaved}
          onStatusConflict={handleHeaderConflict}
        />
      )}
      <UnsavedChangesDialog guard={guard} />
    </div>
  );
}

export default StockCountDetails;
