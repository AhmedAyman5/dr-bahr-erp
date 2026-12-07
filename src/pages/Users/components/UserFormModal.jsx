// Add + edit form for a user account (مستخدم), in one modal.
// Usage (render it only while open, so the form starts fresh every time):
//   {formOpen && (
//     <UserFormModal user={userToEdit} users={users} roles={roles} employees={employees} branches={branches}
//       currentUserId={sessionUser?.id} canGiveSuperAdmin={sessionUser?.role?.isSuperAdmin === true}
//       onClose={closeForm} onSaved={handleSaved} onRefreshLists={refresh} />
//   )}
//   user = null → add mode, user = object → edit mode.
//   onSaved(message, savedUser) runs after a successful save.
//   onRefreshLists() reloads the employee / branch lists silently (called when a chosen one was deleted).
//
// Rules:
// - Add: password + confirmation required. Edit: both optional, sent only when typed.
// - Choosing an employee sets the branch to the employee's branch and locks the branch Select.
// - The employee Select lists only employees without an active user (+ this user's own employee).
// - The logged-in user cannot change their own role.
// - الدور = GET /roles; a non system administrator does not see the system administrator's role (userRules.js).
// - A role without "branches.all" (not the system administrator) needs a branch: الفرع* + a client error when there is
//   neither a branch nor an employee. Server errors on roleId / branchId go under their field, others in the Alert.
import { useState } from "react";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Modal from "../../../components/ui/Modal";
import Select from "../../../components/ui/Select";
import { createUser, updateUser } from "../usersApi";
import {
  BRANCH_REQUIRED_TEXT,
  ROLE_REQUIRED_TEXT,
  getRoleOptions,
  getUserSaveError,
  roleNeedsBranch,
} from "../userRules";
import PasswordInput from "./PasswordInput";

const FORM_ID = "user-form";
const MIN_PASSWORD_LENGTH = 6;
// Same rule as the backend (../backend/doc/week1/users.txt), checked after trim(): 3 to 30 characters,
// only English letters, digits, dot, underscore and dash (no spaces, no Arabic, no "@").
// The Login page does NOT use it: old accounts must still be able to log in.
const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,30}$/;
// Simple shape check (something@something.something); the backend checks it fully.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function UserFormModal({
  user,
  users,
  roles,
  employees,
  branches,
  currentUserId,
  canGiveSuperAdmin,
  onClose,
  onSaved,
  onRefreshLists,
}) {
  const isEdit = Boolean(user);
  const isSelf = isEdit && user.id === currentUserId;

  // If the user's employee still exists, the branch always follows the employee's branch.
  const savedEmployee = employees.find((employee) => employee.id === user?.employeeId);
  const initialForm = {
    username: user?.username ?? "",
    password: "",
    confirmPassword: "",
    roleId: user?.roleId ?? "",
    email: user?.email ?? "",
    employeeId: user?.employeeId ?? "",
    branchId: savedEmployee ? savedEmployee.branchId : (user?.branchId ?? ""),
  };

  const [form, setForm] = useState(initialForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isDirty = Object.keys(initialForm).some((key) => form[key] !== initialForm[key]);

  // Employees that already have an active user cannot get a second one.
  const takenEmployeeIds = users
    .filter((other) => other.employeeId && other.id !== user?.id)
    .map((other) => other.employeeId);
  const employeeOptions = employees
    .filter((employee) => !takenEmployeeIds.includes(employee.id))
    .map((employee) => ({ value: employee.id, label: `${employee.fullName} (${employee.code})` }));
  // Edit mode: the saved employee / branch may have been deleted since.
  if (form.employeeId && !employeeOptions.some((option) => option.value === form.employeeId)) {
    employeeOptions.push({ value: form.employeeId, label: "موظف محذوف" });
  }
  // The saved role (deleted since → "<name> (محذوف)"), only while it is still the chosen one.
  const savedRole = user?.role && form.roleId === user.roleId ? user.role : null;
  const roleOptions = getRoleOptions(roles, { canGiveSuperAdmin, savedRole });
  const roleDeleted = Boolean(form.roleId) && !roles.some((role) => role.id === form.roleId);
  const branchRequired = roleNeedsBranch(roles.find((role) => role.id === form.roleId));

  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }));
  if (form.branchId && !branchOptions.some((option) => option.value === form.branchId)) {
    branchOptions.push({ value: form.branchId, label: "فرع محذوف" });
  }

  const selectedEmployee = employees.find((employee) => employee.id === form.employeeId);
  const branchLocked = Boolean(selectedEmployee);
  // A linked employee / branch that no longer exists: shown as "موظف محذوف" / "فرع محذوف" in gray.
  const employeeDeleted = Boolean(form.employeeId) && !selectedEmployee;
  const branchDeleted = Boolean(form.branchId) && !branches.some((branch) => branch.id === form.branchId);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    // Another role may not need a branch: its old error goes too.
    setFieldErrors({ ...fieldErrors, [name]: "", ...(name === "roleId" && { branchId: "" }) });
  }

  // With an employee: the branch becomes the employee's branch.
  // "بدون موظف": the branch is editable again and keeps its current value.
  function handleEmployeeChange(event) {
    const employeeId = event.target.value;
    const employee = employees.find((item) => item.id === employeeId);
    setForm({ ...form, employeeId, branchId: employee ? employee.branchId : form.branchId });
    setFieldErrors({ ...fieldErrors, employeeId: "", branchId: "" });
  }

  function validate() {
    const errors = {};

    const username = form.username.trim();
    if (!username) {
      errors.username = "اسم المستخدم مطلوب";
    } else if (!USERNAME_PATTERN.test(username)) {
      errors.username = "اسم المستخدم من 3 إلى 30 حرفًا: حروف إنجليزية وأرقام و . _ - فقط بدون مسافات";
    }

    // Add: the password is required. Edit: empty = keep the current password.
    if (!isEdit && !form.password) {
      errors.password = "كلمة المرور مطلوبة";
    } else if (form.password && form.password.length < MIN_PASSWORD_LENGTH) {
      errors.password = `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} أحرف`;
    }
    if ((form.password || form.confirmPassword) && form.confirmPassword !== form.password) {
      errors.confirmPassword = "كلمتا المرور غير متطابقتين";
    }

    if (!form.roleId) errors.roleId = ROLE_REQUIRED_TEXT;
    // With an employee the server copies the employee's branch.
    if (branchRequired && !form.branchId && !form.employeeId) errors.branchId = BRANCH_REQUIRED_TEXT;

    const email = form.email.trim();
    if (email && !EMAIL_PATTERN.test(email)) errors.email = "البريد الإلكتروني غير صحيح";

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!validate()) return;

    setSaving(true);
    try {
      const savedUser = isEdit ? await updateUser(user.id, form, initialForm) : await createUser(form);
      onSaved(isEdit ? "تم تعديل المستخدم بنجاح" : "تمت إضافة المستخدم بنجاح", savedUser);
    } catch (err) {
      // Keep the typed data so the user can fix it and try again. roleId / branchId errors go under the field.
      const saveError = getUserSaveError(err);
      if (saveError.field) {
        setFieldErrors({ [saveError.field]: saveError.message });
      } else {
        setError(saveError.message);
      }
      // The chosen role / employee / branch was deleted meanwhile: clear that choice and reload the lists,
      // so the deleted one disappears from the Select.
      const { code, field } = err.response?.data || {};
      if (code === "DOES_NOT_EXIST" && ["roleId", "employeeId", "branchId"].includes(field)) {
        setForm({ ...form, [field]: "" });
        onRefreshLists();
      }
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={isEdit ? "تعديل المستخدم" : "إضافة مستخدم"}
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

      {/* Two columns on desktop / tablet, one on small screens. */}
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="اسم المستخدم"
          name="username"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          value={form.username}
          onChange={handleChange}
          error={fieldErrors.username}
          required
          autoFocus
        />
        <div>
          <Select
            label="الدور"
            name="roleId"
            value={form.roleId}
            onChange={handleChange}
            options={roleOptions}
            placeholder="اختر الدور"
            error={fieldErrors.roleId}
            required
            readOnly={isSelf}
            selectClassName={roleDeleted ? "text-slate-400" : ""}
          />
          {isSelf && <p className="mt-1 text-xs text-slate-500">لا يمكنك تغيير الدور الخاص بك</p>}
        </div>

        <PasswordInput
          label={isEdit ? "كلمة مرور جديدة" : "كلمة المرور"}
          name="password"
          value={form.password}
          onChange={handleChange}
          error={fieldErrors.password}
          required={!isEdit}
        />
        <PasswordInput
          label={isEdit ? "تأكيد كلمة المرور الجديدة" : "تأكيد كلمة المرور"}
          name="confirmPassword"
          value={form.confirmPassword}
          onChange={handleChange}
          error={fieldErrors.confirmPassword}
          required={!isEdit}
        />
        {isEdit && (
          <p className="-mt-2 text-xs text-slate-500 sm:col-span-2">اتركها فارغة للإبقاء على كلمة المرور الحالية</p>
        )}

        <Input
          label="البريد الإلكتروني"
          name="email"
          type="email"
          dir="ltr"
          autoComplete="off"
          value={form.email}
          onChange={handleChange}
          error={fieldErrors.email}
        />
        <Select
          label="الموظف"
          name="employeeId"
          value={form.employeeId}
          onChange={handleEmployeeChange}
          options={employeeOptions}
          placeholder="بدون موظف"
          selectClassName={employeeDeleted ? "text-slate-400" : ""}
        />
        <div>
          <Select
            label="الفرع"
            name="branchId"
            value={form.branchId}
            onChange={handleChange}
            options={branchOptions}
            placeholder="بدون فرع"
            readOnly={branchLocked}
            required={branchRequired}
            error={fieldErrors.branchId}
            selectClassName={branchDeleted ? "text-slate-400" : ""}
          />
          {branchLocked && <p className="mt-1 text-xs text-slate-500">الفرع يتحدد من فرع الموظف</p>}
        </div>
      </form>
    </Modal>
  );
}

export default UserFormModal;
