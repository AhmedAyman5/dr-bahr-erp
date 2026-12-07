// One journal entry (قيد يومية): /journal-entries/:id — read only, with the actions of a MANUAL entry.
// The buttons follow the state machine (week4flow §6.1 / 6.2): entryActions.js. An automatic entry (sourceType ≠
// MANUAL) has none: it changes only when its document is cancelled (a gray note says so).
// After an action the entry the server returned is shown right away (no reload). 409 INVALID_STATUS / 404 (someone
// changed it meanwhile) → the Arabic message + a silent refresh, so the buttons follow the real status.
// A post refused for a line ("lines.N" = the N-th saved line) → that row red + the message.
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Info } from "lucide-react";
import PageHeader from "../../components/layout/PageHeader";
import AuditLogButton from "../../components/documents/AuditLogButton";
import DocumentActions from "../../components/documents/DocumentActions";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import StatusBadge from "../../components/ui/StatusBadge";
import useLoadData from "../../hooks/useLoadData";
import useRouteMessage from "../../hooks/useRouteMessage";
import { getErrorMessage, getLineError, isNotFoundError } from "../../utils/errors";
import { JOURNAL_SOURCES, getLabel } from "../../utils/labels";
import { getEntryActions } from "./entryActions";
import { cancelEntry, deleteEntry, getEntry, postEntry } from "./journalEntriesApi";
import EntryInfo from "./components/EntryInfo";
import EntryLinesCard from "./components/EntryLinesCard";

const LIST_LINK = "/journal-entries";

// The entry, or null when it does not exist / was deleted (a 404 is not a page error).
async function loadEntry(id) {
  try {
    return await getEntry(id);
  } catch (err) {
    if (isNotFoundError(err)) return null;
    throw err;
  }
}

// "قيد آلي من فاتورة بيع SI-2026-000003 — للقراءة فقط. لإلغائه ألغِ المستند نفسه."
function AutomaticNote({ entry }) {
  const source = [getLabel(JOURNAL_SOURCES, entry.sourceType), entry.sourceCode].filter(Boolean).join(" ");
  return (
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-700">
      <Info size={18} className="mt-0.5 shrink-0 text-slate-500" />
      <p>
        قيد آلي من <bdi>{source}</bdi> — للقراءة فقط. لإلغائه ألغِ المستند نفسه.
      </p>
    </div>
  );
}

function JournalEntryDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: entry, loading, error, refreshError, reload, refresh, setData } = useLoadData(() => loadEntry(id), [id]);
  const [successMessage, showSuccessMessage, hideSuccessMessage] = useRouteMessage();
  const [actionError, setActionError] = useState("");
  const [errorLineIndex, setErrorLineIndex] = useState(null);

  const ready = !loading && !error && entry;

  function showActionError(err) {
    hideSuccessMessage();
    setActionError(getErrorMessage(err, { lineLabel: "السطر" }));
    const lineError = getLineError(err);
    setErrorLineIndex(lineError ? lineError.lineIndex : null);
    // Someone changed / deleted it meanwhile: show the real state.
    if (err.response?.data?.code === "INVALID_STATUS" || isNotFoundError(err)) refresh();
  }

  function showUpdated(updated, message) {
    setData(updated);
    setActionError("");
    setErrorLineIndex(null);
    showSuccessMessage(message);
  }

  async function handlePost() {
    try {
      showUpdated(await postEntry(entry.id), "تم ترحيل القيد");
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleCancel() {
    try {
      const updated = await cancelEntry(entry.id);
      showUpdated(updated, `تم إلغاء القيد وإنشاء القيد العكسي ${updated.reversedBy?.code ?? ""}`.trim());
    } catch (err) {
      showActionError(err);
    }
  }

  async function handleDelete() {
    try {
      await deleteEntry(entry.id);
      navigate(LIST_LINK, { state: { successMessage: `تم حذف القيد ${entry.code}` } });
    } catch (err) {
      showActionError(err);
    }
  }

  function renderContent() {
    if (loading) return <LoadingState />;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (!entry) {
      return (
        <EmptyState
          message="القيد غير موجود أو محذوف"
          action={
            <Button to={LIST_LINK} variant="secondary">
              العودة إلى القيود اليومية
            </Button>
          }
        />
      );
    }
    return (
      <>
        {entry.sourceType !== "MANUAL" && <AutomaticNote entry={entry} />}
        <EntryInfo entry={entry} />
        <EntryLinesCard entry={entry} errorLineIndex={errorLineIndex} />
      </>
    );
  }

  const title = ready ? (
    <span className="inline-flex flex-wrap items-center gap-3">
      <span>
        قيد يومية <span dir="ltr">{entry.code}</span>
      </span>
      <StatusBadge status={entry.status} />
      {entry.isReversal && (
        <span className="inline-block whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          قيد عكسي
        </span>
      )}
    </span>
  ) : (
    "قيد يومية"
  );
  const actions = ready ? getEntryActions(entry, { onPost: handlePost, onCancel: handleCancel, onDelete: handleDelete }) : [];

  return (
    <div>
      <PageHeader
        title={title}
        back={{ to: LIST_LINK, label: "القيود اليومية" }}
        action={
          ready && (
            <>
              <DocumentActions key={entry.status} actions={actions} />
              {/* Only a MANUAL entry has audit lines of its own (an automatic one belongs to its document). */}
              {entry.sourceType === "MANUAL" && <AuditLogButton entityType="JournalEntry" record={entry} />}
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

export default JournalEntryDetails;
