// All backend calls of the vehicle day pages (يوميات العربيات, VD): the list, the open / edit modal, the day's page
// (summary, deliveries, close, cancel, delete) and their dropdowns.
// Docs: ../backend/doc/week7/vehicle-days.txt + week7flow.txt (W7-10 … W7-21, §6.3, §8, §11.4) + FRONTEND_WEEK7 PART 3.
// The server gives the code, the status, the branch (= the vehicle's), the summary and, on close, the settlement
// entry. EVERY write answers the whole day again (deliveries + summary): the page shows that answer as it is.
import api from "../../services/api";
import { toMoneyNumber } from "../../utils/money";

// "" → null, "50240" → 50240 (a whole km, checked before).
const kmOrNull = (text) => (String(text ?? "").trim() === "" ? null : Number(String(text).trim()));

// One page of days, newest dayDate first → { items, meta } (no summary / deliveries in the list). Receives
// { page, pageSize, ...filters } from usePaginatedData (empty ones removed). dayDate is a DATE-ONLY column: dateFrom /
// dateTo are plain "YYYY-MM-DD".
export async function getVehicleDays({ page, pageSize, vehicleId, driverId, status, branchId, dateFrom, dateTo }) {
  const response = await api.get("/vehicle-days", {
    params: { page, pageSize, vehicleId, driverId, status, branchId, dateFrom, dateTo },
  });
  return response.data.data;
}

// One day + deliveries + summary (+ the users). 404 = missing / deleted / another branch's.
export async function getVehicleDay(id) {
  const response = await api.get(`/vehicle-days/${id}`);
  return response.data.data;
}

// Open a day (DRAFT). form = { vehicleId, dayDate, driverId, odometerStart, notes } (dayForm.js).
// driverId: sent only when the user may pick it (sendDriver) and picked one: not sent = the vehicle's driver.
// odometerStart / notes: left out when empty.
export async function openVehicleDay(form, { sendDriver }) {
  const body = { vehicleId: form.vehicleId, dayDate: form.dayDate };
  if (sendDriver && form.driverId) body.driverId = form.driverId;
  const odometerStart = kmOrNull(form.odometerStart);
  if (odometerStart !== null) body.odometerStart = odometerStart;
  if (form.notes.trim()) body.notes = form.notes.trim();
  const response = await api.post("/vehicle-days", body);
  return response.data.data;
}

// DRAFT only. changes = the changed fields only (dayForm.getEditChanges / getCloseChanges), already in the API's shape
// (numbers, null = cleared). vehicleId / dayDate never change (400).
export async function updateVehicleDay(id, changes) {
  const response = await api.patch(`/vehicle-days/${id}`, changes);
  return response.data.data;
}

// The close dialog's fields, always all four: handedAmount (a number), cashAccountId ("" = null = the branch's cash
// box), goodsShortageAmount (a number, 0 when empty: never null → 400), odometerEnd ("" = null).
export async function saveCloseFields(id, form) {
  return updateVehicleDay(id, {
    handedAmount: toMoneyNumber(form.handedAmount),
    cashAccountId: form.cashAccountId || null,
    goodsShortageAmount: toMoneyNumber(form.goodsShortageAmount),
    odometerEnd: kmOrNull(form.odometerEnd),
  });
}

// قفل اليومية: DRAFT → POSTED, the settlement entry (no body).
export async function closeVehicleDay(id) {
  const response = await api.post(`/vehicle-days/${id}/post`);
  return response.data.data;
}

// POSTED → CANCELLED: the settlement entry is reversed (only the vehicle's LAST closed day).
export async function cancelVehicleDay(id) {
  const response = await api.post(`/vehicle-days/${id}/cancel`);
  return response.data.data;
}

// DRAFT only (soft delete, its deliveries go with it; the number is not reused).
export async function deleteVehicleDay(id) {
  await api.delete(`/vehicle-days/${id}`);
}

// REPLACES the whole deliveries list ([] clears it). deliveries = [{ salesInvoiceId, delivered, notes }].
export async function saveDeliveries(id, deliveries) {
  const body = {
    deliveries: deliveries.map((item) => ({
      salesInvoiceId: item.salesInvoiceId,
      delivered: item.delivered,
      notes: item.notes || null,
    })),
  };
  const response = await api.put(`/vehicle-days/${id}/deliveries`, body);
  return response.data.data;
}

// ---- Dropdowns (week7flow §8) ----

// The vehicles that may open a day (vehicles.view): ACTIVE only, by plate.
export async function getActiveVehicles() {
  const response = await api.get("/vehicles", { params: { status: "ACTIVE" } });
  return response.data.data;
}

// Every vehicle in the user's scope (the list's العربية filter).
export async function getVehicles() {
  const response = await api.get("/vehicles");
  return response.data.data;
}

// One vehicle (its warehouseId / custodyAccountId for the shortcut links): vehicles.view.
export async function getVehicle(id) {
  const response = await api.get(`/vehicles/${id}`);
  return response.data.data;
}

// The employees of the vehicle's branch (the driver: employees.view or users.manage).
export async function getBranchEmployees(branchId) {
  const response = await api.get(`/employees/branch/${branchId}`);
  return response.data.data;
}

// The cash boxes and banks (+ every van's custody: the close dialog leaves them out). accounts.view or
// receipt- / payment-vouchers.create.
export async function getCashAccounts() {
  const response = await api.get("/accounts/cash");
  return response.data.data;
}

// The POSTED sales invoices of the day's branch, newest first (the deliveries picker; sales-invoices.view).
export async function getPostedSalesInvoices(branchId) {
  const response = await api.get("/sales-invoices", { params: { status: "POSTED", branchId, page: 1, pageSize: 100 } });
  return response.data.data.items;
}

// Every branch (the list's الفرع filter).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}
