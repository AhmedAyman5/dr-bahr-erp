// The save of the return form (components/ReturnEditor) and its error marks: validate → POST / PATCH → the details
// page; a server error is shown where it belongs (in this order: INVALID_STATUS → a line error → field "lines" →
// the invoice (cancelled / deleted meanwhile) → a header field; DOES_NOT_EXIST clears that choice + refreshes the
// lists). The editor's change handlers clear the marks of what changed (the setters below).
//
// Usage (after useReturnFormData + useUnsavedChanges):
//   const save = useReturnSave({ ret, form, setForm, invalidDates, invoice, returnable, invoiceLoad, blocked, guard,
//     onRefreshLists });
//   <form onSubmit={save.handleSubmit}> · save.errors, save.lineErrors, save.rowErrors, ... · save.setErrors(...)
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { filledLineIndexes } from "../../utils/documentLines";
import { sentLineIds } from "../../utils/documentReturns";
import { getErrorMessage, getLineError } from "../../utils/errors";
import { createPurchaseReturn, updatePurchaseReturn } from "./purchaseReturnsApi";
import { CLEAR_ON_MISSING, FREE_LINE_FIELDS, HEADER_FIELDS, LINKED_ROW_FIELDS, validateForm } from "./returnForm";

const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";

function useReturnSave({ ret, form, setForm, invalidDates, invoice, returnable, invoiceLoad, blocked, guard, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(ret);
  const isLinked = form.kind === "linked";

  const [errors, setErrors] = useState({});
  const [lineErrors, setLineErrors] = useState([]); // not linked: per row
  const [rowErrors, setRowErrors] = useState({}); // linked: per invoice line id
  const [linesError, setLinesError] = useState("");
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [highlightIndex, setHighlightIndex] = useState(null); // not linked
  const [highlightLineId, setHighlightLineId] = useState(null); // linked
  const [saving, setSaving] = useState(false);

  function handleLineError(err, message, code) {
    const lineError = getLineError(err);
    if (isLinked) {
      // "lines.N" = the N-th SENT line = the N-th invoice row with a quantity.
      const lineId = sentLineIds(form, invoice)[lineError.lineIndex];
      if (!lineId) return;
      setHighlightLineId(lineId);
      const field = LINKED_ROW_FIELDS[lineError.field];
      if (field) setRowErrors({ ...rowErrors, [lineId]: { ...rowErrors[lineId], [field]: message } });
      // Another return was posted meanwhile: show what is left now.
      if (code === "QUANTITY_EXCEEDED") invoiceLoad.refresh();
      return;
    }
    // "lines.N" = the N-th SENT line (empty rows are not sent) → its row in the form.
    const index = filledLineIndexes(form.lines)[lineError.lineIndex];
    if (index === undefined) return;
    setHighlightIndex(index);
    const field = FREE_LINE_FIELDS[lineError.field];
    if (field) {
      const next = [...lineErrors];
      next[index] = { ...next[index], [field]: message };
      setLineErrors(next);
    }
    if (code === "DOES_NOT_EXIST") onRefreshLists();
  }

  function handleSaveError(err) {
    const message = getErrorMessage(err);
    setTopError(message);
    const { code, field } = err.response?.data || {};
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    if (getLineError(err)) {
      handleLineError(err, message, code);
      return;
    }
    if (field === "lines") {
      setLinesError(message);
      return;
    }
    // The invoice was cancelled / deleted meanwhile: load it again → the "no longer posted" alert.
    if (field === "purchaseInvoiceId") {
      invoiceLoad.refresh();
      return;
    }
    const headerField = HEADER_FIELDS[field];
    if (headerField) setErrors({ ...errors, [headerField]: message });
    if (!isLinked && code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (blocked) return;
    setTopError("");
    setStatusBlocked(false);
    setHighlightIndex(null);
    setHighlightLineId(null);

    const result = validateForm(form, invalidDates, { invoice, returnable });
    setErrors(result.errors);
    setLineErrors(result.lineErrors);
    setRowErrors(result.rowErrors);
    setLinesError(result.linesError);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    const invoiceLineIds = isLinked ? invoice.lines.map((line) => line.id) : [];
    try {
      const saved = isEdit
        ? await updatePurchaseReturn(ret.id, form, invoiceLineIds)
        : await createPurchaseReturn(form, invoiceLineIds);
      const successMessage = isEdit ? "تم حفظ التعديلات" : `تم إنشاء مرتجع الشراء ${saved.code}`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`/purchase-returns/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  return {
    saving,
    handleSubmit,
    errors,
    setErrors,
    lineErrors,
    setLineErrors,
    rowErrors,
    setRowErrors,
    linesError,
    setLinesError,
    topError,
    setTopError,
    statusBlocked,
    highlightIndex,
    setHighlightIndex,
    highlightLineId,
    setHighlightLineId,
  };
}

export default useReturnSave;
