// The manual entry form (new + edit) as a full page: header card, the lines + the live totals, a sticky save bar.
// Rendered by JournalEntryForm once its data is loaded, so the form state starts from it directly.
// A save always makes / keeps a DRAFT (ترحيل is on the details page).
//
// - Unsaved changes: a Sidebar link / back button asks first (useUnsavedChanges); a successful save leaves without
//   asking → the details page with a success message (router state).
// - Before saving: entryForm.validateForm (fields + rows; "at least 2 rows" / "not balanced" above the save bar).
// - Server errors (CLAUDE.md order): INVALID_STATUS → the top alert + "عرض التفاصيل" · a line error ("lines.N" /
//   "lines.N.<field>", N = the N-th SENT row) → that row red + the message under the field · field "lines" → the
//   alert above the save bar · a header field → under it · DOES_NOT_EXIST clears that choice + reloads the lists.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import SectionCard from "../../../components/documents/SectionCard";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useSessionUser from "../../../hooks/useSessionUser";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import { getErrorMessage, getLineError } from "../../../utils/errors";
import { isBranchScoped } from "../../../utils/permissions";
import {
  CLEAR_LINE_ON_MISSING,
  CLEAR_ON_MISSING,
  HEADER_FIELDS,
  LINE_FIELDS,
  filledEntryIndexes,
  getInitialForm,
  getTotals,
  isFormDirty,
  validateForm,
} from "../entryForm";
import { createEntry, updateEntry } from "../journalEntriesApi";
import EntryHeaderFields from "./EntryHeaderFields";
import EntryLinesEditor from "./EntryLinesEditor";
import EntryTotalsBar from "./EntryTotalsBar";

const FORM_ID = "journal-entry-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";
const LINE_LABEL = { lineLabel: "السطر" };

function EntryEditor({ entry, lists, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(entry);

  // Branch scope (Week 5): a scoped user's new entry starts on his branch (always sent; the Select is locked).
  const user = useSessionUser();
  const [initialForm] = useState(() => getInitialForm(entry, isBranchScoped(user) ? (user.branchId ?? "") : ""));
  const [form, setForm] = useState(initialForm);
  const [invalidDate, setInvalidDate] = useState(false);
  const [errors, setErrors] = useState({});
  const [lineErrors, setLineErrors] = useState([]);
  const [linesError, setLinesError] = useState("");
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [highlightIndex, setHighlightIndex] = useState(null);
  const [saving, setSaving] = useState(false);

  const dirty = isFormDirty(form, initialForm) || invalidDate;
  const guard = useUnsavedChanges(dirty);
  const totals = getTotals(form.lines);
  const detailsLink = isEdit ? `/journal-entries/${entry.id}` : null;

  function changeHeader(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setErrors(cleared);
  }

  function changeDate(entryDate, { invalid }) {
    changeHeader({ entryDate });
    setInvalidDate(invalid);
  }

  // A changed row loses its error marks; adding / removing a row moves the rows, so every mark goes.
  function changeLines(lines) {
    if (lines.length !== form.lines.length) {
      setLineErrors([]);
      setHighlightIndex(null);
    } else {
      const changedIndex = lines.findIndex((line, index) => line !== form.lines[index]);
      if (changedIndex !== -1 && lineErrors[changedIndex]) {
        const next = [...lineErrors];
        next[changedIndex] = {};
        setLineErrors(next);
      }
      if (changedIndex === highlightIndex) setHighlightIndex(null);
    }
    setForm({ ...form, lines });
    if (linesError) setLinesError("");
  }

  // A line error from the server: "lines.N" = the N-th SENT row → its form row.
  function showLineError(err, lineError, message) {
    const index = filledEntryIndexes(form.lines)[lineError.lineIndex];
    if (index === undefined) return;
    setHighlightIndex(index);
    const key = lineError.field === null ? "line" : LINE_FIELDS[lineError.field];
    if (key) {
      const next = [...lineErrors];
      next[index] = { ...next[index], [key]: message };
      setLineErrors(next);
    }
    // A deleted account / customer / supplier: clear it on that row and reload the lists (it leaves the list).
    const clear = CLEAR_LINE_ON_MISSING[lineError.field];
    if (err.response?.data?.code === "DOES_NOT_EXIST" && clear) {
      setForm({ ...form, lines: form.lines.map((line, i) => (i === index ? { ...line, ...clear } : line)) });
      onRefreshLists();
    }
  }

  function handleSaveError(err) {
    const message = getErrorMessage(err, LINE_LABEL);
    const { code, field } = err.response?.data || {};
    setTopError(message);
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    const lineError = getLineError(err);
    if (lineError) {
      showLineError(err, lineError, message);
      return;
    }
    if (field === "lines") {
      setLinesError(message);
      return;
    }
    const headerField = HEADER_FIELDS[field];
    if (headerField) setErrors({ ...errors, [headerField]: message });
    if (code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    setStatusBlocked(false);
    setHighlightIndex(null);

    const result = validateForm(form, invalidDate);
    setErrors(result.errors);
    setLineErrors(result.lineErrors);
    setLinesError(result.linesError);
    if (!result.ok) {
      if (result.fieldsInvalid) setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    try {
      const saved = isEdit ? await updateEntry(entry.id, form) : await createEntry(form);
      const successMessage = isEdit
        ? `تم حفظ تعديلات القيد ${saved.code}`
        : `تم حفظ القيد ${saved.code} كمسودة — راجعه ثم رحّله`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`/journal-entries/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked ? detailsLink : null} />

      <EntryHeaderFields
        form={form}
        errors={errors}
        branches={lists.branches}
        entry={entry}
        disabled={saving}
        onChange={changeHeader}
        onDateChange={changeDate}
      />

      <SectionCard title="سطور القيد">
        <EntryLinesEditor
          lines={form.lines}
          onChange={changeLines}
          lists={lists}
          errors={lineErrors}
          highlightIndex={highlightIndex}
          disabled={saving}
        />
        <EntryTotalsBar totals={totals} />
      </SectionCard>

      {linesError && (
        <Alert type="error" className="mt-4">
          {linesError}
        </Alert>
      )}

      <FormSaveBar saving={saving} onCancel={() => navigate(detailsLink ?? "/journal-entries")} />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default EntryEditor;
