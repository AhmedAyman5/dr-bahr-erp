// All backend calls of تقارير الأسطول (/reports/fleet). Docs: ../backend/doc/week7/fleet-reports.txt 1 - 3,
// FRONTEND_WEEK7_READ_FIRST PART 4, week7flow 11.5. Read only (reports.fleet), no pagination, branch-scoped by the
// server (a user without branches.all sends no branchId: the server uses his branch). Empty filters are left out
// (an empty "?branchId=" is a 400). Money / litres = strings with 2 decimals, km / counts = numbers, null = «—».
import api from "../../services/api";

// The filter lists (any logged-in user / vehicles.view): the FULL lists, for names.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

export async function getVehicles() {
  const response = await api.get("/vehicles");
  return response.data.data;
}

// GET /reports/fleet-costs?dateFrom&dateTo&branchId&vehicleId (dates = plain days, inclusive)
// → { filters: { dateFrom, dateTo, branchId, vehicleId }, rows: [{ vehicle, branch, driver | null, fuel, maintenance,
//     licenses, other, totalExpenses, km, liters, fuelPer100Km, costPerKm, netSales, invoicesCount }], totals: {…} }
export async function getFleetCosts({ dateFrom, dateTo, branchId, vehicleId }) {
  const params = {};
  if (dateFrom) params.dateFrom = dateFrom;
  if (dateTo) params.dateTo = dateTo;
  if (branchId) params.branchId = branchId;
  if (vehicleId) params.vehicleId = vehicleId;
  const response = await api.get("/reports/fleet-costs", { params });
  return response.data.data;
}

// GET /reports/fleet-alerts?days&km&branchId (whole numbers: days 1 - 3650, km 1 - 1,000,000)
// → { filters: { today, days, km, branchId }, count, rows: [{ kind, vehicle, driver, documentType, documentNumber,
//     dueDate, daysLeft, nextServiceKm, currentOdometer, kmLeft, expired }] } (the most urgent first).
export async function getFleetAlerts({ days, km, branchId }) {
  const params = { days: Number(days), km: Number(km) };
  if (branchId) params.branchId = branchId;
  const response = await api.get("/reports/fleet-alerts", { params });
  return response.data.data;
}

// GET /reports/fleet-drivers?asOf&branchId → { filters: { asOf, branchId }, rows: [{ employee, branch, balance }],
// total } — every employee whose 1107 balance is not 0 at the end of asOf (+ = he owes us), by name.
export async function getFleetDrivers({ asOf, branchId }) {
  const params = { asOf };
  if (branchId) params.branchId = branchId;
  const response = await api.get("/reports/fleet-drivers", { params });
  return response.data.data;
}
