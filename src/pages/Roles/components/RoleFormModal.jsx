// Add + edit form of a role (دور), in ONE wide modal that scrolls inside.
// Usage (render it only while open, and in edit mode only once GET /roles/:id answered):
//   <RoleFormModal role={details} groups={permissionGroups} onClose={closeForm} onSaved={handleSaved} />
//   role = null → add; role = GET /roles/:id (with users) → edit. onSaved(savedRole) runs after a successful save.
//
// Fields: اسم الدور* (≤ 50, trimmed) · الوصف (≤ 250) · the permissions (PermissionGroups). Zero permissions is allowed
// (an amber hint). Edit shows the role's users read only. Body + errors: rolesApi.js / roleForm.js.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Textarea from "../../../components/ui/Textarea";
import { createRole, updateRole } from "../rolesApi";
import {
  DESCRIPTION_MAX,
  NAME_MAX,
  getAllKeys,
  getInitialRoleForm,
  getRoleSaveError,
  isRoleFormDirty,
  setKeysChecked,
  validateRoleForm,
} from "../roleForm";
import PermissionGroups from "./PermissionGroups";

const FORM_ID = "role-form";

// "المستخدمين على الدور: ahmed، sara" (or "لا يوجد").
function RoleUsers({ users }) {
  return (
    <p className="text-sm text-slate-700">
      <span className="font-medium text-slate-500">المستخدمين على الدور: </span>
      {users.length === 0
        ? "لا يوجد"
        : users.map((user, index) => (
            <span key={user.id}>
              {index > 0 && "، "}
              <bdi dir="ltr">{user.username}</bdi>
            </span>
          ))}
    </p>
  );
}

function RoleFormModal({ role, groups, onClose, onSaved }) {
  const isEdit = Boolean(role);
  const [initialForm] = useState(() => getInitialRoleForm(role, groups));
  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isDirty = isRoleFormDirty(form, initialForm);
  const totalKeys = getAllKeys(groups).length;

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    setFieldErrors({ ...fieldErrors, [name]: "" });
  }

  function handleToggle(keys, checked) {
    setForm({ ...form, permissions: setKeysChecked(groups, form.permissions, keys, checked) });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const errors = validateRoleForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const saved = isEdit ? await updateRole(role.id, form) : await createRole(form);
      onSaved(saved);
    } catch (err) {
      // Keep the typed data: name errors go under the name, the others in the Alert.
      const saveError = getRoleSaveError(err);
      if (saveError.field) setFieldErrors({ [saveError.field]: saveError.message });
      else setError(saveError.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      size="xl"
      title={isEdit ? "تعديل الدور" : "إضافة دور"}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="اسم الدور"
            name="name"
            value={form.name}
            onChange={handleChange}
            error={fieldErrors.name}
            maxLength={NAME_MAX}
            autoComplete="off"
            required
            autoFocus
          />
          <Textarea
            label="الوصف"
            name="description"
            value={form.description}
            onChange={handleChange}
            error={fieldErrors.description}
            maxLength={DESCRIPTION_MAX}
            rows={1}
          />
        </div>

        {isEdit && <RoleUsers users={role.users ?? []} />}

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">الصلاحيات</h3>
            <span className="text-sm text-slate-500">
              الصلاحيات المختارة: {form.permissions.length} من {totalKeys}
            </span>
          </div>
          {form.permissions.length === 0 && (
            <Alert type="warning" className="mb-3">
              الدور ده من غير أي صلاحية: المستخدم هيشوف الرئيسية بس
            </Alert>
          )}
          <PermissionGroups groups={groups} checked={form.permissions} onToggle={handleToggle} disabled={saving} />
        </div>
      </form>
    </Modal>
  );
}

export default RoleFormModal;
