// All backend calls of the Audit log page (سجل العمليات). Read only: the server writes the lines itself.
// Docs: ../backend/doc/week5/audit.txt + FRONTEND_WEEK5_READ_FIRST.txt PART 6.
import api from "../../services/api";

// One page of lines, NEWEST first → data = { items, meta }. Every filter is an EXACT match.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed); the params are
// named one by one (an unknown param → 400). dateFrom / dateTo are plain "YYYY-MM-DD" days: the API reads them as
// CAIRO days on createdAt (both included), so the local-day helpers of utils/dates.js are NOT used here.
export async function getAuditLogs({
  page,
  pageSize,
  action,
  userId,
  entityType,
  entityId,
  entityCode,
  branchId,
  dateFrom,
  dateTo,
}) {
  const response = await api.get("/audit-logs", {
    params: { page, pageSize, action, userId, entityType, entityId, entityCode, branchId, dateFrom, dateTo },
  });
  return response.data.data;
}

// Branches: the filter + the branch name of each line (any logged-in user).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// Users: the "المستخدم" filter (users.manage only: the page calls it only then).
export async function getUsers() {
  const response = await api.get("/users");
  return response.data.data;
}

// The permission groups (roles.manage only): the Arabic labels of a role's added / removed permissions.
export async function getPermissions() {
  const response = await api.get("/permissions");
  return response.data.data;
}
