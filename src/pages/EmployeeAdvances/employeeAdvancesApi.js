// All backend calls of the employee advance pages (سلف الموظفين, EA): the list, the form and the details.
// Docs: ../backend/doc/week11/hr.txt D + FRONTEND_WEEK11_READ_FIRST PART 2. DRAFT → POSTED (paid: 1107 debit, the
// cash box credit) → CANCELLED (the entry reversed). The payroll takes it back in monthly installments.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { toMoneyNumber } from "../../utils/money";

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

// The cash boxes and banks (accounts.view or receipt- / payment-vouchers.create): «اتصرفت من». Each has
// parentId (a vehicle's custody = acc-1106: never offered here).
export async function getCashAccounts() {
  const response = await api.get("/accounts/cash");
  return response.data.data;
}

// ---- Advances ----

// One page, the newest first → data = { items, meta }. Receives { page, pageSize, ...filters } from usePaginatedData
// (empty ones removed). advanceDate is a date-only column: dateFrom / dateTo = plain "YYYY-MM-DD", inclusive.
export async function getAdvances({ page, pageSize, employeeId, branchId, status, dateFrom, dateTo }) {
  const response = await api.get("/employee-advances", {
    params: { page, pageSize, employeeId, branchId, status, dateFrom, dateTo },
  });
  return response.data.data;
}

// One advance (+ createdByUser … cancelledByUser, deducted, remaining, journalEntry). 404 when deleted / another
// branch's (scoped user).
export async function getAdvance(id) {
  const response = await api.get(`/employee-advances/${id}`);
  return response.data.data;
}

// The body from the form (create + PATCH: the same fields, PATCH merges them). Never branchId / code / status.
// notes: left out on create when empty, null on edit (clears it). Money as numbers.
export function toAdvanceBody(form, isEdit) {
  return {
    advanceDate: form.advanceDate,
    employeeId: form.employeeId,
    amount: toMoneyNumber(form.amount),
    installmentAmount: toMoneyNumber(form.installmentAmount),
    startMonth: form.startMonth,
    cashAccountId: form.cashAccountId,
    notes: optionalField(form.notes, isEdit),
  };
}

export async function createAdvance(form) {
  const response = await api.post("/employee-advances", toAdvanceBody(form, false));
  return response.data.data;
}

export async function updateAdvance(id, form) {
  const response = await api.patch(`/employee-advances/${id}`, toAdvanceBody(form, true));
  return response.data.data;
}

// DRAFT only (soft delete).
export async function deleteAdvance(id) {
  await api.delete(`/employee-advances/${id}`);
}

// صرف السلفة (no body) → the POSTED advance.
export async function postAdvance(id) {
  const response = await api.post(`/employee-advances/${id}/post`);
  return response.data.data;
}

// إلغاء السلفة (no body) → the CANCELLED advance. Refused while a POSTED payroll took an installment.
export async function cancelAdvance(id) {
  const response = await api.post(`/employee-advances/${id}/cancel`);
  return response.data.data;
}
