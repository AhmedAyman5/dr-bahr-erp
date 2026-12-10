// All backend calls of the vehicle expense pages (مصروفات العربيات, VX): list, details, form, actions.
// Docs: ../backend/doc/week7/vehicle-expenses.txt + week7flow.txt (W7-5 … W7-9, §6.2, §8, §11.3).
// The server gives the code, the status, the branch (= the vehicle's) and, on post, the journal entry.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { toMoneyNumber } from "../../utils/money";
import { typeFields } from "./expenseForm";

// "" → null, "650" → 650 (a whole km or a money text; validated before).
const numberOrNull = (text) => (String(text ?? "").trim() === "" ? null : Number(String(text).trim()));

// The request body (POST and PATCH), documented fields only — NEVER branchId / code / status (400).
// - The type's own fields only (expenseForm.typeFields): a field the type can't have is never sent; on PATCH the
//   server clears it by itself when the type changes (vehicle-expenses.txt 4). Create: only the filled ones;
//   edit: an emptied one = null.
// - Exactly ONE of cashAccountId («مدفوع») / supplierId («آجل على مورد»); on PATCH the server clears the other.
// - driverId: sent only when the user may pick it (sendDriver: the driver list was loaded); "" = null (no driver).
//   Not sent = the vehicle's driver.
function toExpenseBody(form, isEdit, sendDriver) {
  const fields = typeFields(form.type);
  const body = {
    vehicleId: form.vehicleId,
    expenseDate: form.expenseDate,
    type: form.type,
    amount: toMoneyNumber(form.amount),
    reference: optionalField(form.reference, isEdit),
    notes: optionalField(form.notes, isEdit),
  };
  for (const key of ["liters", "odometer", "nextServiceKm"]) {
    if (!fields[key]) continue;
    const value = numberOrNull(form[key]);
    if (value !== null || isEdit) body[key] = value;
  }
  if (fields.nextServiceDate && (form.nextServiceDate || isEdit)) body.nextServiceDate = form.nextServiceDate || null;
  if (form.payment === "CREDIT") body.supplierId = form.supplierId;
  else body.cashAccountId = form.cashAccountId;
  if (sendDriver) body.driverId = form.driverId || null;
  return body;
}

// One page of expenses, newest expenseDate first → { items, meta }. Receives { page, pageSize, ...filters } from
// usePaginatedData (empty ones removed). expenseDate is a DATE-ONLY column: dateFrom / dateTo are plain
// "YYYY-MM-DD". search = part of the code / reference (رقم الإيصال) / notes.
export async function getVehicleExpenses({
  page,
  pageSize,
  vehicleId,
  driverId,
  type,
  status,
  branchId,
  supplierId,
  dateFrom,
  dateTo,
  search,
}) {
  const response = await api.get("/vehicle-expenses", {
    params: { page, pageSize, vehicleId, driverId, type, status, branchId, supplierId, dateFrom, dateTo, search },
  });
  return response.data.data;
}

// One expense with every object (+ the users). 404 = missing / deleted / another branch's.
export async function getVehicleExpense(id) {
  const response = await api.get(`/vehicle-expenses/${id}`);
  return response.data.data;
}

// A new DRAFT (VX-…). form = the expense form (expenseForm.js). Returns the expense.
export async function createVehicleExpense(form, { sendDriver }) {
  const response = await api.post("/vehicle-expenses", toExpenseBody(form, false, sendDriver));
  return response.data.data;
}

// DRAFT only. PATCH sends the whole form (the server checks the merged expense again anyway).
export async function updateVehicleExpense(id, form, { sendDriver }) {
  const response = await api.patch(`/vehicle-expenses/${id}`, toExpenseBody(form, true, sendDriver));
  return response.data.data;
}

// DRAFT → POSTED: the journal entry is written and the vehicle's odometer goes up (no body).
export async function postVehicleExpense(id) {
  const response = await api.post(`/vehicle-expenses/${id}/post`);
  return response.data.data;
}

// POSTED → CANCELLED: the entry is reversed with the same date (the odometer stays).
export async function cancelVehicleExpense(id) {
  const response = await api.post(`/vehicle-expenses/${id}/cancel`);
  return response.data.data;
}

// DRAFT only (soft delete; the number is not reused).
export async function deleteVehicleExpense(id) {
  await api.delete(`/vehicle-expenses/${id}`);
}

// ---- Dropdowns (week7flow §8) ----

// Every vehicle in the user's scope (vehicles.view), a plain array by plate.
export async function getVehicles() {
  const response = await api.get("/vehicles");
  return response.data.data;
}

// The cash boxes, the bank and the vans' custody accounts (accounts.view or receipt- / payment-vouchers.create).
export async function getCashAccounts() {
  const response = await api.get("/accounts/cash");
  return response.data.data;
}

// The workshops (suppliers.view).
export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}

// The employees of one branch (the driver: employees.view or users.manage).
export async function getBranchEmployees(branchId) {
  const response = await api.get(`/employees/branch/${branchId}`);
  return response.data.data;
}

// Every branch (the list's الفرع filter).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}
