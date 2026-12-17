// All backend calls of the attendance page (الحضور والانصراف). Docs: ../backend/doc/week11/hr.txt B +
// FRONTEND_WEEK11_READ_FIRST PART 1 B, week11flow.txt W11-3.
// Only the EXCEPTIONS are saved: ONE record per employee and day (حاضر with late / overtime minutes, غياب, إجازة
// مدفوعة, إجازة من غير مرتب). A day without a record = a normal present day.
import api from "../../services/api";

const MAX_PAGE_SIZE = 100;

// ---- Lists ----

// Every branch (for the الفرع Select and the names): any logged-in user.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// Every active employee of EVERY branch (employees.view or users.manage): the السجل tab's الموظف filter.
export async function getEmployees() {
  const response = await api.get("/employees");
  return response.data.data;
}

// The active employees of ONE branch (employees.view or users.manage): the rows of the day's table.
export async function getBranchEmployees(branchId) {
  const response = await api.get(`/employees/branch/${branchId}`);
  return response.data.data;
}

// ---- Attendance ----

// The records of ONE day in one branch (GET /attendance?dateFrom=D&dateTo=D&branchId, pageSize 100, every page).
// → [record] = { id, employeeId, date, status, lateMinutes, overtimeMinutes, notes, employee: { id, code, fullName } }
export async function getDayAttendance(day, branchId) {
  const records = [];
  for (let page = 1; ; page += 1) {
    const response = await api.get("/attendance", {
      params: { dateFrom: day, dateTo: day, branchId, page, pageSize: MAX_PAGE_SIZE },
    });
    const { items, meta } = response.data.data;
    records.push(...items);
    if (page >= meta.totalPages) return records;
  }
}

// One page of the history (سجل الحضور), the OLDEST day first, then by name → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed). date is a DATE-ONLY
// column: dateFrom / dateTo are the plain "YYYY-MM-DD" (both inclusive); branchId = the employee's branch.
export async function getAttendanceList({ page, pageSize, employeeId, branchId, status, dateFrom, dateTo }) {
  const response = await api.get("/attendance", {
    params: { page, pageSize, employeeId, branchId, status, dateFrom, dateTo },
  });
  return response.data.data;
}

// POST /attendance { date, records: [{ employeeId, status, lateMinutes, overtimeMinutes, notes }] } (1 – 200 records,
// each employee once). The same employee and day again REPLACES his record (a field not sent goes back to its
// default): the page always sends the WHOLE row. All or nothing. → { created, updated, records }
export async function saveAttendance(day, records) {
  const response = await api.post("/attendance", { date: day, records });
  return response.data.data;
}

// DELETE /attendance/:id: a REAL delete, the day is a normal present day again.
export async function deleteAttendance(id) {
  await api.delete(`/attendance/${id}`);
}

// «ملخص الشهر» (payroll.txt C): GET /attendance/summary?month&branchId (not paginated, by name) → { month, branchId,
// employees: [{ employee: { id, code, fullName, branchId }, absentDays, paidLeaveDays, unpaidLeaveDays, lateMinutes,
// overtimeMinutes, bonuses: { amount, days }, penalties: { amount, days } }] }. Every active employee of the branch
// (also the ones with nothing recorded or no salary). branchId left out = the user's branch, or every branch for a
// user who sees them all. The bonuses / penalties are AS ENTERED (the amounts and the days apart, no money from days).
export async function getAttendanceSummary(month, branchId) {
  const response = await api.get("/attendance/summary", { params: { month, branchId: branchId || undefined } });
  return response.data.data;
}
