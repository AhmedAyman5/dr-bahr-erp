// "تعديل بيانات الجرد" of a DRAFT count (PATCH /stock-counts/:id): تاريخ الجرد* + ملاحظات (emptied → null clears it).
// The warehouse is shown read only: the lines belong to it, so it can't change after opening.
//
// Usage (StockCountDetails):
//   {editOpen && <EditCountModal count={count} onClose={...} onSaved={(updated) => ...} onStatusConflict={(message) => ...} />}
// 409 INVALID_STATUS / 404 (posted or deleted meanwhile) → onStatusConflict: the page closes it and refreshes.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Textarea from "../../../components/ui/Textarea";
import { toDay } from "../../../utils/dates";
import { getErrorMessage, isNotFoundError } from "../../../utils/errors";
import { NOTES_MAX, warehouseLabel } from "../countForm";
import { updateStockCount } from "../stockCountsApi";

const FORM_ID = "edit-count-form";

function EditCountModal({ count, onClose, onSaved, onStatusConflict }) {
  const [initialForm] = useState(() => ({ countDate: toDay(count.countDate), notes: count.notes ?? "" }));
  const [form, setForm] = useState(initialForm);
  const [dateInvalid, setDateInvalid] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty = form.countDate !== initialForm.countDate || form.notes !== initialForm.notes || dateInvalid;

  function change(changes) {
    setForm({ ...form, ...changes });
    const cleared = { ...fieldErrors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setFieldErrors(cleared);
  }

  function validate() {
    const errors = {};
    if (dateInvalid) errors.countDate = "تاريخ غير صحيح";
    else if (!form.countDate) errors.countDate = "تاريخ الجرد مطلوب";
    if (form.notes.trim().length > NOTES_MAX) errors.notes = `الحد الأقصى ${NOTES_MAX} حرف`;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    if (!validate()) return;

    setSaving(true);
    try {
      onSaved(await updateStockCount(count.id, form));
    } catch (err) {
      setSaving(false);
      if (err.response?.data?.code === "INVALID_STATUS" || isNotFoundError(err)) {
        onStatusConflict(getErrorMessage(err));
        return;
      }
      setFormError(getErrorMessage(err));
    }
  }

  return (
    <Modal
      open
      title="تعديل بيانات الجرد"
      onClose={onClose}
      dirty={dirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} disabled={!dirty}>
          حفظ
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert type="error">{formError}</Alert>}

        <DateInput
          label="تاريخ الجرد"
          required
          value={form.countDate}
          onChange={(value, { invalid }) => {
            change({ countDate: value });
            setDateInvalid(invalid);
          }}
          error={fieldErrors.countDate}
          disabled={saving}
        />

        <div>
          <Input label="المخزن" value={warehouseLabel(count.warehouse)} readOnly />
          <p className="mt-1 text-xs text-slate-500">لا يمكن تغيير المخزن بعد فتح الجرد</p>
        </div>

        <Textarea
          label="ملاحظات"
          value={form.notes}
          onChange={(event) => change({ notes: event.target.value })}
          rows={2}
          maxLength={NOTES_MAX}
          error={fieldErrors.notes}
          readOnly={saving}
        />
      </form>
    </Modal>
  );
}

export default EditCountModal;
