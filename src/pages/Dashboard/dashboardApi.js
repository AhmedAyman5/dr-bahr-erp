// All backend calls of the Dashboard (لوحة المتابعة, shown on the home page "/"). Docs: ../backend/doc/week6/dashboard.txt,
// system.txt section 4), FRONTEND_WEEK6_READ_FIRST PART 6.2 + 7.3, week6flow 11.3 + 11.10.
// Read only. Every param is named one by one and an EMPTY value is LEFT OUT (an empty "?branchId=" is a 400).
// A scoped user's page sends no branchId (the server uses his branch).
import api from "../../services/api";

// Any logged-in user: the الفرع filter.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// GET /dashboard?date&branchId (dashboard.view; branch-scoped by the server). date = "YYYY-MM-DD" (always sent by the
// page); branchId "" = every branch (or his own for a scoped user).
// → { date, branch: { id, code, name } | null,
//     today: { invoicesCount, netSales, totalWithTax, returnsAmount },
//     month: { from, to, netSales },
//     topProducts: [{ productId, name, quantity (pieces), netSales }]   (up to 5),
//     salesChart: [{ date, netSales }]   (ALWAYS 30 points, oldest first, the last one = date),
//     profit?:   { today: { grossProfit }, month: { grossProfit } }       (cost.view only),
//     money?:    { cash: [{ accountId, code, name, balance }], cashTotal, receivables, payables }   (reports.daily only),
//     lowStock?: { count, items: [{ productName, warehouseName, quantity, reorderLimit, shortage }] (up to 10) }
//                (stock.view only) }
// A block the user may not see is ABSENT (not null). Every amount is a string with 2 decimals, base currency.
export async function getDashboard({ date, branchId }) {
  const params = {};
  if (date) params.date = date;
  if (branchId) params.branchId = branchId;
  const response = await api.get("/dashboard", { params });
  return response.data.data;
}

// GET /system/status (backup.manage ONLY: the page never calls it for anyone else) → { version, database, lastBackupAt,
// lastBackupFile, lastBackupSize, backupCopyOk, backupDir, backupCopyDir, lastError, backupWarning }. The Dashboard
// reads backupWarning only (the red bar at the top).
export async function getSystemStatus() {
  const response = await api.get("/system/status");
  return response.data.data;
}
