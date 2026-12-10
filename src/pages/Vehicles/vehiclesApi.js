// All backend calls of the vehicles pages (العربيات): the list, the details page, the form modal and the documents.
// Docs: ../backend/doc/week7/vehicles.txt + week7flow.txt (W7-1 … W7-4, §6.1, §8, §11.2).
// A vehicle = a warehouse + a custody account made WITH it by the server: warehouseId / custodyAccountId / code are
// never sent (400). The body of a PATCH holds ONLY the changed fields (vehicleForm.getChangedFields).
import api from "../../services/api";

// Every vehicle in the user's scope (a plain array, by plate number; a scoped user gets his branch's only).
// The list page filters on the client (a small list, like the Week 1 lists).
export async function getVehicles() {
  const response = await api.get("/vehicles");
  return response.data.data;
}

// One vehicle + documents (the next to expire first), stock (its warehouse, quantity > 0; costPrice only with
// cost.view), custodyBalance (a string, 2 decimals) and the users. 404 = missing / deleted / another branch's.
export async function getVehicle(id) {
  const response = await api.get(`/vehicles/${id}`);
  return response.data.data;
}

// body = vehicleForm.toVehicleBody(form) (create) / getChangedFields(form, initial) (edit).
export async function createVehicle(body) {
  const response = await api.post("/vehicles", body);
  return response.data.data;
}

export async function updateVehicle(id, body) {
  const response = await api.patch(`/vehicles/${id}`, body);
  return response.data.data;
}

// Only a vehicle that never did anything (else 400 BAD_REQUEST field id "has activity").
export async function deleteVehicle(id) {
  await api.delete(`/vehicles/${id}`);
}

// «خلّيها متوقفة»: the answer to the "has activity" refusal.
export async function stopVehicle(id) {
  const response = await api.patch(`/vehicles/${id}`, { status: "INACTIVE" });
  return response.data.data;
}

// ---- Documents (رخصة / تأمين / فحص) ----

// body = { type, number?, issueDate?, expiryDate, notes? } (documentForm.toDocumentBody).
export async function createVehicleDocument(vehicleId, body) {
  const response = await api.post(`/vehicles/${vehicleId}/documents`, body);
  return response.data.data;
}

// The renewal (التجديد) = a new expiryDate on the same row.
export async function renewVehicleDocument(documentId, expiryDate) {
  const response = await api.patch(`/vehicle-documents/${documentId}`, { expiryDate });
  return response.data.data;
}

export async function deleteVehicleDocument(documentId) {
  await api.delete(`/vehicle-documents/${documentId}`);
}

// ---- The details page's extra list ----

// The vehicle's expenses (مصروفاتها), newest first: only with vehicle-expenses.view (the page asks only then).
export async function getVehicleExpenses(vehicleId) {
  const response = await api.get("/vehicle-expenses", { params: { vehicleId, page: 1, pageSize: 10 } });
  return response.data.data;
}

// The vehicle's days (يومياتها), newest first: only with vehicle-days.view (the page asks only then).
export async function getVehicleDays(vehicleId) {
  const response = await api.get("/vehicle-days", { params: { vehicleId, page: 1, pageSize: 10 } });
  return response.data.data;
}

// ---- Dropdowns ----

// Every branch (names + the form's الفرع; the form's options are scoped by scopeFormLists).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// The employees of ONE branch (the driver must work in the vehicle's branch): employees.view or users.manage.
export async function getBranchEmployees(branchId) {
  const response = await api.get(`/employees/branch/${branchId}`);
  return response.data.data;
}
