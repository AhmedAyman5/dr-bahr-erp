// A vehicle's document (رخصة / تأمين / فحص), in one modal (vehicles.txt 6 + 8). Render it only while open.
//   document = null → «إضافة مستند»: نوع المستند* · رقم المستند · تاريخ الإصدار · تاريخ الانتهاء* · ملاحظات (POST)
//   document = row  → «تجديد»: the document read only + «تاريخ الانتهاء الجديد»* (PATCH { expiryDate }: the renewal
//                     is a new expiry date on the same row, decision 5)
// onSaved(message) after a save (the page shows it and refreshes the vehicle).
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import DateInput from "../../../components/ui/DateInput";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import { toDay } from "../../../utils/dates";
import { formatDay } from "../../../utils/format";
import { VEHICLE_DOCUMENT_TYPES, getLabel } from "../../../utils/labels";
import {
  DOCUMENT_FIELDS,
  DOCUMENT_NOTES_MAX,
  DOCUMENT_NUMBER_MAX,
  EMPTY_DOCUMENT,
  getDocumentErrorMessage,
  toDocumentBody,
  validateDocument,
} from "../vehicleDocuments";
import { createVehicleDocument, renewVehicleDocument } from "../vehiclesApi";

const FORM_ID = "vehicle-document-form";

function VehicleDocumentModal({ vehicleId, document, onClose, onSaved }) {
  const isRenew = Boolean(document);
  const [form, setForm] = useState(EMPTY_DOCUMENT);
  const [invalid, setInvalid] = useState({ issueDate: false, expiryDate: false });
  const [errors, setErrors] = useState({});
  const [topError, setTopError] = useState("");
  const [saving, setSaving] = useState(false);

  const dirty = Object.keys(EMPTY_DOCUMENT).some((key) => form[key] !== EMPTY_DOCUMENT[key]);
  const typeLabel = isRenew ? getLabel(VEHICLE_DOCUMENT_TYPES, document.type) : "";

  function change(changes) {
    const cleared = { ...errors };
    for (const key of Object.keys(changes)) delete cleared[key];
    setForm({ ...form, ...changes });
    setErrors(cleared);
  }

  function changeDate(field) {
    return (value, flags) => {
      change({ [field]: value });
      setInvalid({ ...invalid, [field]: flags.invalid });
    };
  }

  // The renewal checks the new date only; the server also wants it on / after the saved issue date.
  function validate() {
    if (!isRenew) return validateDocument(form, invalid);
    const result = validateDocument(
      { ...EMPTY_DOCUMENT, type: document.type, issueDate: toDay(document.issueDate), expiryDate: form.expiryDate },
      { issueDate: false, expiryDate: invalid.expiryDate },
    );
    return { ok: result.ok, errors: result.errors.expiryDate ? { expiryDate: result.errors.expiryDate } : {} };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setTopError("");
    const result = validate();
    setErrors(result.errors);
    if (!result.ok) return;

    setSaving(true);
    try {
      if (isRenew) {
        await renewVehicleDocument(document.id, form.expiryDate);
        onSaved(`تم تجديد ${typeLabel}: ينتهي ${formatDay(form.expiryDate)}`);
      } else {
        await createVehicleDocument(vehicleId, toDocumentBody(form));
        onSaved(`تمت إضافة ${getLabel(VEHICLE_DOCUMENT_TYPES, form.type)}`);
      }
    } catch (err) {
      const message = getDocumentErrorMessage(err);
      const { field } = err.response?.data || {};
      if (DOCUMENT_FIELDS.includes(field)) setErrors({ ...errors, [field]: message });
      else setTopError(message);
      setSaving(false);
    }
  }

  function renderRenew() {
    return (
      <>
        <Input label="نوع المستند" value={typeLabel} readOnly />
        <Input label="رقم المستند" value={document.number ?? "-"} readOnly dir="ltr" />
        <Input label="تاريخ الانتهاء الحالي" value={formatDay(document.expiryDate)} readOnly />
        <DateInput
          label="تاريخ الانتهاء الجديد"
          required
          value={form.expiryDate}
          onChange={changeDate("expiryDate")}
          error={errors.expiryDate}
        />
      </>
    );
  }

  function renderAdd() {
    return (
      <>
        <Select
          label="نوع المستند"
          required
          value={form.type}
          onChange={(event) => change({ type: event.target.value })}
          options={VEHICLE_DOCUMENT_TYPES}
          placeholder="اختر النوع"
          error={errors.type}
          autoFocus
        />
        <Input
          label="رقم المستند"
          dir="ltr"
          maxLength={DOCUMENT_NUMBER_MAX}
          value={form.number}
          onChange={(event) => change({ number: event.target.value })}
          error={errors.number}
        />
        <DateInput label="تاريخ الإصدار" value={form.issueDate} onChange={changeDate("issueDate")} error={errors.issueDate} />
        <DateInput
          label="تاريخ الانتهاء"
          required
          value={form.expiryDate}
          onChange={changeDate("expiryDate")}
          error={errors.expiryDate}
        />
        <Input
          label="ملاحظات"
          maxLength={DOCUMENT_NOTES_MAX}
          value={form.notes}
          onChange={(event) => change({ notes: event.target.value })}
          error={errors.notes}
          className="sm:col-span-2"
        />
      </>
    );
  }

  return (
    <Modal
      open
      title={isRenew ? `تجديد ${typeLabel}` : "إضافة مستند"}
      onClose={onClose}
      dirty={dirty || invalid.issueDate || invalid.expiryDate}
      cancelLabel="إلغاء"
      closeDisabled={saving}
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          {isRenew ? "تجديد" : "حفظ"}
        </Button>
      }
    >
      {topError && (
        <Alert type="error" className="mb-4">
          {topError}
        </Alert>
      )}
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {isRenew ? renderRenew() : renderAdd()}
      </form>
    </Modal>
  );
}

export default VehicleDocumentModal;
