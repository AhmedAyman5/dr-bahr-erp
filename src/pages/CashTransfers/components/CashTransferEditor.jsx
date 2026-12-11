// The cash transfer form (new + edit) as a full page: the card "بيانات التحويل" + a sticky save bar. Rendered by
// CashTransferForm once its data is loaded, so the form state starts from it directly. A save always makes / keeps a
// DRAFT (ترحيل is on the details page).
//
// - «إلى» never equals «من»: choosing a «من» that is the current «إلى» clears «إلى».
// - Unsaved changes: a Sidebar link / back button asks first (useUnsavedChanges); a successful save leaves without
//   asking → the details page with a success message (router state).
// - Server errors (CLAUDE.md order): INVALID_STATUS → the top alert + "عرض التفاصيل" · a field → under it (this
//   page's texts: cashTransferHelpers.getTransferErrorMessage) · DOES_NOT_EXIST clears that choice + reloads the lists.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import {
  CLEAR_ON_MISSING,
  FORM_FIELDS,
  getInitialForm,
  getTransferErrorMessage,
  isFormDirty,
  transferAccounts,
  validateForm,
} from "../cashTransferHelpers";
import { createCashTransfer, updateCashTransfer } from "../cashTransfersApi";
import CashTransferFields from "./CashTransferFields";

const FORM_ID = "cash-transfer-form";
const CHECK_FIELDS = "راجع الحقول المحددة باللون الأحمر";
const LIST_LINK = "/cash-transfers";

function CashTransferEditor({ transfer, lists, canListCash, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(transfer);
  const accounts = transferAccounts(lists.cashAccounts);

  const [initialForm] = useState(() => getInitialForm(lists, transfer));
  const [form, setForm] = useState(initialForm);
  const [invalidDate, setInvalidDate] = useState(false);
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false); // INVALID_STATUS: link to the details
  const [saving, setSaving] = useState(false);

  const dirty = isFormDirty(form, initialForm) || invalidDate;
  const guard = useUnsavedChanges(dirty);
  const detailsLink = isEdit ? `${LIST_LINK}/${transfer.id}` : null;

  // Every change goes through here: the changed fields lose their errors; «إلى» equal to the new «من» is cleared.
  function change(changes) {
    const next = { ...form, ...changes };
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    if (changes.fromAccountId !== undefined && next.toAccountId === next.fromAccountId) {
      next.toAccountId = "";
      delete cleared.toAccountId;
    }
    setForm(next);
    setErrors(cleared);
  }

  function changeDate(transferDate, { invalid }) {
    change({ transferDate });
    setInvalidDate(invalid);
  }

  function handleSaveError(err) {
    const message = getTransferErrorMessage(err, {
      action: "save",
      fromAccountId: form.fromAccountId,
      toAccountId: form.toAccountId,
      accounts: lists.cashAccounts,
    });
    const { code, field } = err.response?.data || {};
    setTopError(message);
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    if (FORM_FIELDS.includes(field)) setErrors({ ...errors, [field]: message });
    // A deleted branch / account: clear it and reload the lists (it leaves the dropdown).
    if (code === "DOES_NOT_EXIST" && CLEAR_ON_MISSING[field]) {
      setForm({ ...form, ...CLEAR_ON_MISSING[field] });
      onRefreshLists();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    setStatusBlocked(false);

    const result = validateForm(form, invalidDate);
    setErrors(result.errors);
    if (!result.ok) {
      setTopError(CHECK_FIELDS);
      return;
    }

    setSaving(true);
    try {
      const saved = isEdit ? await updateCashTransfer(transfer.id, form) : await createCashTransfer(form);
      const successMessage = isEdit
        ? `تم حفظ تعديلات التحويل ${saved.code}`
        : `تم حفظ التحويل ${saved.code} كمسودة — راجعه ثم رحّله`;
      // Saved: leave without the unsaved-changes question.
      guard.allowNavigation();
      navigate(`${LIST_LINK}/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  return (
    <form id={FORM_ID} onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked ? detailsLink : null} />

      <CashTransferFields
        form={form}
        errors={errors}
        branches={lists.branches}
        accounts={accounts}
        canListCash={canListCash}
        transfer={transfer}
        disabled={saving}
        onChange={change}
        onDateChange={changeDate}
      />

      <FormSaveBar saving={saving} onCancel={() => navigate(detailsLink ?? LIST_LINK)} />

      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default CashTransferEditor;
