// All backend calls of the Roles page (الأدوار والصلاحيات). Every endpoint needs roles.manage.
// Docs: ../backend/doc/week5/roles.txt + FRONTEND_WEEK5_READ_FIRST.txt PART 3.
// Lists are plain arrays (no pagination). The system administrator's role (isSuperAdmin) can't be edited / deleted.
import api from "../../services/api";
import { optionalField } from "../../utils/body";

// Every active role, the system administrator's first: { id, name, description, isSuperAdmin, permissions, usersCount }.
export async function getRoles() {
  const response = await api.get("/roles");
  return response.data.data;
}

// The permissions in display order: [{ group, items: [{ key, label }] }] (Week 7: 79 keys in 10 groups; never hard-coded).
export async function getPermissions() {
  const response = await api.get("/permissions");
  return response.data.data;
}

// One role + its active users: { ..., users: [{ id, username }] }.
export async function getRole(id) {
  const response = await api.get(`/roles/${id}`);
  return response.data.data;
}

// { name, description, permissions } only (never isSuperAdmin / usersCount / timestamps).
// description: left out on create when empty, null on edit (clears it). permissions = ALWAYS the full list of
// checked keys (PATCH replaces the whole list).
function toRoleBody(form, isEdit) {
  return {
    name: form.name.trim(),
    description: optionalField(form.description, isEdit),
    permissions: [...form.permissions],
  };
}

export async function createRole(form) {
  const response = await api.post("/roles", toRoleBody(form, false));
  return response.data.data;
}

export async function updateRole(id, form) {
  const response = await api.patch(`/roles/${id}`, toRoleBody(form, true));
  return response.data.data;
}

export async function deleteRole(id) {
  await api.delete(`/roles/${id}`);
}
