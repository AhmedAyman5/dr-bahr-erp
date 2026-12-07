// Plain helpers of the role form (no React, no API): starting values, the checked keys, checks and error texts.
// groups = GET /permissions: [{ group, items: [{ key, label }] }]. The checked keys are kept in that display order.
import { getErrorMessage, isNotFoundError } from "../../utils/errors";

export const NAME_MAX = 50;
export const DESCRIPTION_MAX = 250;
export const ROLE_NOT_FOUND_TEXT = "الدور غير موجود أو محذوف";
export const SUPER_ADMIN_ROLE_TEXT = "دور مدير النظام لا يمكن تعديله أو حذفه";

const NAME_TEXT = `اسم الدور مطلوب، وبحد أقصى ${NAME_MAX} حرفًا`;
const DESCRIPTION_TEXT = `الوصف بحد أقصى ${DESCRIPTION_MAX} حرفًا`;

// Every key of GET /permissions, in display order.
export function getAllKeys(groups) {
  return groups.flatMap((group) => group.items.map((item) => item.key));
}

// The keys of `selected` (an array or a Set) in display order; keys unknown to GET /permissions are dropped.
function inDisplayOrder(groups, selected) {
  const chosen = new Set(selected);
  return getAllKeys(groups).filter((key) => chosen.has(key));
}

// role = null (add) or GET /roles/:id (edit).
export function getInitialRoleForm(role, groups) {
  return {
    name: role?.name ?? "",
    description: role?.description ?? "",
    permissions: inDisplayOrder(groups, role?.permissions ?? []),
  };
}

// Ticks (checked = true) or unticks some keys: one item, or a whole group ("تحديد الكل").
export function setKeysChecked(groups, permissions, keys, checked) {
  const next = new Set(permissions);
  for (const key of keys) {
    if (checked) next.add(key);
    else next.delete(key);
  }
  return inDisplayOrder(groups, next);
}

export function isRoleFormDirty(form, initialForm) {
  return (
    form.name !== initialForm.name ||
    form.description !== initialForm.description ||
    form.permissions.join(",") !== initialForm.permissions.join(",")
  );
}

// → { name?, description? } (empty object = valid). Zero permissions is allowed (only a hint).
export function validateRoleForm(form) {
  const errors = {};
  const name = form.name.trim();
  if (!name || name.length > NAME_MAX) errors.name = NAME_TEXT;
  if (form.description.trim().length > DESCRIPTION_MAX) errors.description = DESCRIPTION_TEXT;
  return errors;
}

// Save errors: "<code>:<field>" → { field, message }. field null = the form's Alert.
const SAVE_ERRORS = {
  "ALREADY_EXISTS:name": { field: "name", message: "اسم الدور مستخدم قبل كده" },
  // A deleted role keeps its name: it can't be reused.
  "BELONGS_TO_DELETED:name": { field: "name", message: "اسم الدور مستخدم قبل كده" },
  "VALIDATION_FAILED:name": { field: "name", message: NAME_TEXT },
  "VALIDATION_FAILED:description": { field: "description", message: DESCRIPTION_TEXT },
  "BAD_REQUEST:id": { field: null, message: SUPER_ADMIN_ROLE_TEXT },
};

export function getRoleSaveError(err) {
  const { code, field } = err?.response?.data || {};
  const known = SAVE_ERRORS[`${code}:${field}`];
  if (known) return known;
  if (isNotFoundError(err)) return { field: null, message: ROLE_NOT_FOUND_TEXT };
  return { field: null, message: getErrorMessage(err) };
}

// Delete: BAD_REQUEST id = the role has active users OR it is the system administrator's role.
export function getRoleDeleteError(err) {
  const { code, field } = err?.response?.data || {};
  if (code === "BAD_REQUEST" && field === "id") return "لا يمكن حذف الدور: عليه مستخدمين أو هو دور مدير النظام";
  if (isNotFoundError(err)) return ROLE_NOT_FOUND_TEXT;
  return getErrorMessage(err);
}
