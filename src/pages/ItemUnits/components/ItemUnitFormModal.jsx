// Add + edit form for an item unit, in one modal.
// Usage (render it only while open, so the form starts fresh every time):
//   {formOpen && <ItemUnitFormModal itemUnit={unitToEdit} onClose={closeForm} onSaved={handleSaved} />}
//   itemUnit = null → add mode, itemUnit = object → edit mode.
//   Week 5: the optional ETA unit code in a CollapsibleSection (utils/eta.js), open when it has a value.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import CollapsibleSection from "../../../components/ui/CollapsibleSection";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import { getErrorMessage } from "../../../utils/errors";
import { ETA_SECTION_NOTE, ETA_SECTION_TITLE, getEtaFieldError } from "../../../utils/eta";
import { createItemUnit, updateItemUnit } from "../itemUnitsApi";

const FORM_ID = "item-unit-form";

function ItemUnitFormModal({ itemUnit, onClose, onSaved }) {
  const isEdit = Boolean(itemUnit);
  const initialForm = { name: itemUnit?.name ?? "", etaUnitCode: itemUnit?.etaUnitCode ?? "" };

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isDirty = form.name !== initialForm.name || form.etaUnitCode !== initialForm.etaUnitCode;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setFieldErrors({ ...fieldErrors, [name]: "" });
  }

  // The backend only requires a non-empty name (no minimum length).
  function validate() {
    const errors = {};
    if (!form.name.trim()) errors.name = "الاسم مطلوب";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!validate()) return;

    setSaving(true);
    try {
      if (isEdit) {
        await updateItemUnit(itemUnit.id, form);
      } else {
        await createItemUnit(form);
      }
      onSaved(isEdit ? "تم تعديل الوحدة بنجاح" : "تمت إضافة الوحدة بنجاح");
    } catch (err) {
      // Keep the typed data so the user can fix it and try again.
      const etaError = getEtaFieldError(err);
      if (etaError) setFieldErrors({ ...fieldErrors, [etaError.field]: etaError.message });
      else setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title={isEdit ? "تعديل الوحدة" : "إضافة وحدة"}
      onClose={onClose}
      dirty={isDirty}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          حفظ
        </Button>
      }
    >
      {error && (
        <Alert type="error" className="mb-4">
          {error}
        </Alert>
      )}

      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        {isEdit && <Input label="الكود" value={itemUnit.code} readOnly />}
        <Input
          label="الاسم"
          name="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          required
          autoFocus
        />
        <CollapsibleSection
          title={ETA_SECTION_TITLE}
          note={ETA_SECTION_NOTE}
          defaultOpen={initialForm.etaUnitCode.trim() !== ""}
          forceOpen={Boolean(fieldErrors.etaUnitCode)}
        >
          <Input
            label="كود الوحدة عند المصلحة"
            name="etaUnitCode"
            dir="ltr"
            maxLength={10}
            value={form.etaUnitCode}
            onChange={handleChange}
            error={fieldErrors.etaUnitCode}
          />
        </CollapsibleSection>
      </form>
    </Modal>
  );
}

export default ItemUnitFormModal;
