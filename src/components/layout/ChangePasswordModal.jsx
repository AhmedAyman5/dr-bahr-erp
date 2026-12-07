// "تغيير كلمة المرور" of the logged-in user (Header, every user). PATCH /auth/password
// (../backend/doc/week5/FRONTEND_WEEK5_READ_FIRST.txt PART 3): body ONLY { currentPassword, newPassword }
// (the confirmation is checked here, never sent). The token stays valid: the user stays logged in.
// Mounted only while open (Header), so every opening starts with an empty form.
import { useState } from "react";
import { changePassword } from "../../services/authApi";
import { getErrorMessage } from "../../utils/errors";
import Alert from "../ui/Alert";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Modal from "../ui/Modal";

const FORM_ID = "change-password-form";
const EMPTY_FORM = { currentPassword: "", newPassword: "", confirmPassword: "" };
const MIN_LENGTH_TEXT = "كلمة المرور لازم تكون 6 حروف على الأقل";
const SAME_PASSWORD_TEXT = "كلمة المرور الجديدة لازم تكون مختلفة عن الحالية";

// Server errors shown under a field: "<code>:<field>" → [form field, message].
const SERVER_FIELD_ERRORS = {
  "BAD_REQUEST:currentPassword": ["currentPassword", "كلمة المرور الحالية غير صحيحة"],
  "BAD_REQUEST:newPassword": ["newPassword", SAME_PASSWORD_TEXT],
  "VALIDATION_FAILED:newPassword": ["newPassword", MIN_LENGTH_TEXT],
};

function validate(form) {
  const errors = {};
  if (!form.currentPassword) errors.currentPassword = "كلمة المرور الحالية مطلوبة";

  if (!form.newPassword) errors.newPassword = "كلمة المرور الجديدة مطلوبة";
  else if (form.newPassword.length < 6) errors.newPassword = MIN_LENGTH_TEXT;
  else if (form.newPassword === form.currentPassword) errors.newPassword = SAME_PASSWORD_TEXT;

  if (!form.confirmPassword) errors.confirmPassword = "تأكيد كلمة المرور الجديدة مطلوب";
  else if (form.confirmPassword !== form.newPassword) errors.confirmPassword = "تأكيد كلمة المرور غير مطابق";

  return errors;
}

function ChangePasswordModal({ onClose }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const isDirty = !done && Object.values(form).some((value) => value !== "");

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setFieldErrors({ ...fieldErrors, [name]: "" });
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setDone(true);
    } catch (err) {
      const { code, field } = err.response?.data || {};
      const fieldError = SERVER_FIELD_ERRORS[`${code}:${field}`];
      if (fieldError) {
        const [name, message] = fieldError;
        setFieldErrors({ [name]: message });
      } else {
        setError(getErrorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <Modal open title="تغيير كلمة المرور" onClose={onClose} footer={<Button onClick={onClose}>إغلاق</Button>}>
        <Alert type="success">تم تغيير كلمة المرور</Alert>
      </Modal>
    );
  }

  return (
    <Modal
      open
      title="تغيير كلمة المرور"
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
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}
        <Input
          label="كلمة المرور الحالية"
          name="currentPassword"
          type="password"
          dir="ltr"
          value={form.currentPassword}
          onChange={handleChange}
          error={fieldErrors.currentPassword}
          autoComplete="current-password"
          autoFocus
          required
        />
        <Input
          label="كلمة المرور الجديدة"
          name="newPassword"
          type="password"
          dir="ltr"
          value={form.newPassword}
          onChange={handleChange}
          error={fieldErrors.newPassword}
          autoComplete="new-password"
          required
        />
        <Input
          label="تأكيد كلمة المرور الجديدة"
          name="confirmPassword"
          type="password"
          dir="ltr"
          value={form.confirmPassword}
          onChange={handleChange}
          error={fieldErrors.confirmPassword}
          autoComplete="new-password"
          required
        />
      </form>
    </Modal>
  );
}

export default ChangePasswordModal;
