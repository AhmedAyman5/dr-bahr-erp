// All backend calls of the bonuses / penalties page (المكافآت والجزاءات). Docs: ../backend/doc/week11/hr.txt C +
// FRONTEND_WEEK11_READ_FIRST PART 1 C. An adjustment = an employee + a MONTH ("2026-11") + BONUS / PENALTY + an
// amount OR a number of days (× his day rate when the payroll is computed) + a reason.
import api from "../../services/api";

// ---- Lists ----

// Every branch (the الفرع filter): any logged-in user.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// Every active employee (employees.view or users.manage): the الموظف filter + the form's Select.
export async function getEmployees() {
  const response = await api.get("/employees");
  return response.data.data;
}

// Every user (users.manage only): the «بواسطة» column (the list item has only the createdBy id).
export async function getUsers() {
  const response = await api.get("/users");
  return response.data.data;
}

// ---- Adjustments ----

// One page, the NEWEST month first → data = { items, meta }. An item = { id, employeeId, month, type, amount ("200" |
// null), days ("1" | null), reason, createdBy (a user id), createdDate, employee: { id, code, fullName, branchId } }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
export async function getAdjustments({ page, pageSize, employeeId, branchId, month, type }) {
  const response = await api.get("/employee-adjustments", {
    params: { page, pageSize, employeeId, branchId, month, type },
  });
  return response.data.data;
}

// { employeeId, month, type, amount | days, reason }: EXACTLY one of amount / days (a number), never both.
// The same body on edit: PATCH merges it, and sending amount clears the saved days (and the other way round).
export function toAdjustmentBody(form) {
  const body = { employeeId: form.employeeId, month: form.month, type: form.type, reason: form.reason.trim() };
  if (form.mode === "days") body.days = Number(form.value);
  else body.amount = Number(form.value);
  return body;
}

export async function createAdjustment(form) {
  const response = await api.post("/employee-adjustments", toAdjustmentBody(form));
  return response.data.data;
}

export async function updateAdjustment(id, form) {
  const response = await api.patch(`/employee-adjustments/${id}`, toAdjustmentBody(form));
  return response.data.data;
}

// A soft delete.
export async function deleteAdjustment(id) {
  await api.delete(`/employee-adjustments/${id}`);
}
