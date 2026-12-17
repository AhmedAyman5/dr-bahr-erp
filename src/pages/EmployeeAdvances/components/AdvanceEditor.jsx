// The advance form (new + edit) as a full page: the card "بيانات السلفة" + a sticky save bar. Rendered by
// EmployeeAdvanceForm once its data is loaded. A save always makes / keeps a DRAFT («صرف السلفة» is on the details).
// Server errors (CLAUDE.md order): INVALID_STATUS → the top alert + "عرض التفاصيل" · a field → under it ·
// DOES_NOT_EXIST clears that choice + reloads the lists.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import FormSaveBar from "../../../components/documents/FormSaveBar";
import SaveErrorAlert from "../../../components/documents/SaveErrorAlert";
import UnsavedChangesDialog from "../../../components/ui/UnsavedChangesDialog";
import useUnsavedChanges from "../../../hooks/useUnsavedChanges";
import {
  CLEAR_ON_MISSING,
  FORM_FIELDS,
  advanceAccounts,
  getAdvanceErrorMessage,
  getInitialForm,
  isFormDirty,
  validateForm,
} from "../advanceHelpers";
import { createAdvance, updateAdvance } from "../employeeAdvancesApi";
import AdvanceFields from "./AdvanceFields";

const LIST_LINK = "/employee-advances";

function AdvanceEditor({ advance, lists, canListEmployees, canListCash, onRefreshLists }) {
  const navigate = useNavigate();
  const isEdit = Boolean(advance);

  const [initialForm] = useState(() => getInitialForm(advance));
  const [form, setForm] = useState(initialForm);
  const [invalidDate, setInvalidDate] = useState(false);
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [statusBlocked, setStatusBlocked] = useState(false);
  const [saving, setSaving] = useState(false);

  const guard = useUnsavedChanges(isFormDirty(form, initialForm) || invalidDate);
  const detailsLink = isEdit ? `${LIST_LINK}/${advance.id}` : null;

  function change(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setErrors(cleared);
  }

  function changeDate(advanceDate, { invalid }) {
    change({ advanceDate });
    setInvalidDate(invalid);
  }

  function handleSaveError(err) {
    const message = getAdvanceErrorMessage(err, "save");
    const { code, field } = err.response?.data || {};
    setTopError(message);
    if (code === "INVALID_STATUS") {
      setStatusBlocked(true);
      return;
    }
    if (FORM_FIELDS.includes(field)) setErrors({ ...errors, [field]: message });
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
      setTopError("راجع الحقول المحددة باللون الأحمر");
      return;
    }

    setSaving(true);
    try {
      const saved = isEdit ? await updateAdvance(advance.id, form) : await createAdvance(form);
      const successMessage = isEdit
        ? `تم حفظ تعديلات السلفة ${saved.code}`
        : `تم حفظ السلفة ${saved.code} كمسودة — راجعها ثم اصرفها`;
      guard.allowNavigation();
      navigate(`${LIST_LINK}/${saved.id}`, { state: { successMessage } });
    } catch (err) {
      handleSaveError(err);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <SaveErrorAlert message={topError} detailsLink={statusBlocked ? detailsLink : null} />
      <AdvanceFields
        form={form}
        errors={errors}
        employees={lists.employees}
        accounts={advanceAccounts(lists.cashAccounts)}
        canListEmployees={canListEmployees}
        canListCash={canListCash}
        advance={advance}
        disabled={saving}
        onChange={change}
        onDateChange={changeDate}
      />
      <FormSaveBar saving={saving} onCancel={() => navigate(detailsLink ?? LIST_LINK)} />
      <UnsavedChangesDialog guard={guard} />
    </form>
  );
}

export default AdvanceEditor;
