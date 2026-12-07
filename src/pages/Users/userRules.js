// Plain helpers of the Users page (no React, no API): the Week 5 role rules + the page's own error texts.
// Docs: ../backend/doc/week1/users.txt ("Rules since Week 5 Task 3") and FRONTEND_WEEK5_READ_FIRST.txt 0.7–0.13.
// The texts are built from code + field only (never the English message), and each is true for EVERY case its
// code + field can mean (e.g. BAD_REQUEST roleId = "your own role" OR "the last system administrator").
import { getErrorMessage } from "../../utils/errors";

export const SUPER_ADMIN_ONLY_TEXT = "مدير النظام بس اللي يقدر يعدّل أو يحذف مستخدم مدير نظام";
export const BRANCH_REQUIRED_TEXT = "اختر فرع المستخدم (الدور ده مش بيشوف كل الفروع)";
export const ROLE_REQUIRED_TEXT = "اختر الدور";

// A role that does not see every branch (not the system administrator, no "branches.all") needs a branch:
// the user's own branch, or the branch of the linked employee.
export function roleNeedsBranch(role) {
  if (!role || role.isSuperAdmin) return false;
  return !(role.permissions ?? []).includes("branches.all");
}

// The role Select: value = id, text = name. A non system administrator never sees the system administrator's role
// (the server refuses it: 403 roleId). A saved role that is no longer in the list (deleted) stays visible.
export function getRoleOptions(roles, { canGiveSuperAdmin, savedRole }) {
  const options = roles
    .filter((role) => canGiveSuperAdmin || !role.isSuperAdmin)
    .map((role) => ({ value: role.id, label: role.name }));
  if (savedRole && !options.some((option) => option.value === savedRole.id)) {
    const deleted = !roles.some((role) => role.id === savedRole.id);
    options.push({ value: savedRole.id, label: deleted ? `${savedRole.name} (محذوف)` : savedRole.name });
  }
  return options;
}

// Save (POST / PATCH /users) errors that have a page text: "<code>:<field>" → text.
const SAVE_ERRORS = {
  "VALIDATION_FAILED:roleId": ROLE_REQUIRED_TEXT,
  "DOES_NOT_EXIST:roleId": "الدور غير موجود أو محذوف",
  "BAD_REQUEST:roleId": "لا يمكن تغيير الدور: لا يمكنك تغيير دورك، ولازم يفضل مدير نظام واحد على الأقل",
  "FORBIDDEN:roleId": "دور مدير النظام يديه مدير النظام بس",
  // The employee's branch differs, OR a role without branches.all ends without a branch.
  "BAD_REQUEST:branchId": "تحقق من الفرع: لازم يطابق فرع الموظف، وإجباري للدور ده لو مفيش موظف",
  "FORBIDDEN:id": SUPER_ADMIN_ONLY_TEXT,
};

// Fields shown UNDER their input; every other error goes to the form's Alert.
const FORM_FIELDS = ["roleId", "branchId"];

// → { field, message }: field = "roleId" / "branchId" (under the input) or null (the Alert).
export function getUserSaveError(err) {
  const { code, field } = err?.response?.data || {};
  const message = SAVE_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
  return { field: FORM_FIELDS.includes(field) ? field : null, message };
}

// Delete (DELETE /users/:id): BAD_REQUEST id = your own user OR the last system administrator.
const DELETE_ERRORS = {
  "BAD_REQUEST:id": "لا يمكن حذف هذا المستخدم: لا يمكنك حذف نفسك، ولازم يفضل مدير نظام واحد على الأقل",
  "FORBIDDEN:id": SUPER_ADMIN_ONLY_TEXT,
};

export function getUserDeleteError(err) {
  const { code, field } = err?.response?.data || {};
  return DELETE_ERRORS[`${code}:${field}`] ?? getErrorMessage(err);
}
