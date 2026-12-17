// Plain helpers of the day's attendance table (no React, no API). One ROW per employee of the branch:
//   { employeeId, code, fullName, recordId (null = nothing saved = a normal present day), status, late, overtime,
//     notes, missing (true = a record of an employee who is not in the active list: read only) }
// late / overtime / notes are the TYPED text. The saved rows (from the server) are kept next to the typed ones:
// a row is "changed" when it differs from its saved copy.
import { getErrorMessage } from "../../utils/errors";
import { toDay } from "../../utils/dates";

const MAX_MINUTES = 600;
export const MAX_NOTES = 250;
export const MAX_RECORDS = 200;

const MINUTES_ERROR = `من 0 لـ ${MAX_MINUTES} دقيقة (رقم صحيح)`;
export const FUTURE_DAY_ERROR = "ماينفعش تسجل حضور ليوم لسه ماجاش";
export const MONTH_LOCKED = "رواتب الشهر ده اتصرفت للفرع: الغي المسير الأول";

// "" and "0" mean the same (no minutes).
function minutesText(text) {
  const value = String(text ?? "").trim();
  return value === "" ? "0" : value;
}

// The saved records + the branch's employees (null = the user can't list employees: the records only) → rows,
// by name. An employee hired AFTER the day is left out (the server refuses a record before the hire date).
export function buildRows(employees, records, day) {
  const byEmployee = new Map(records.map((record) => [record.employeeId, record]));
  const rows = [];
  for (const employee of employees ?? []) {
    if (employee.hireDate && toDay(employee.hireDate) > day && !byEmployee.has(employee.id)) continue;
    rows.push(toRow(employee, byEmployee.get(employee.id), false));
    byEmployee.delete(employee.id);
  }
  // Records left: an employee deleted / moved since (or no employees list): shown from the record itself.
  for (const record of byEmployee.values()) rows.push(toRow(record.employee, record, employees !== null));
  return rows.sort((a, b) => a.fullName.localeCompare(b.fullName, "ar"));
}

function toRow(employee, record, missing) {
  return {
    employeeId: employee.id,
    code: employee.code,
    fullName: employee.fullName,
    recordId: record?.id ?? null,
    status: record?.status ?? "PRESENT",
    late: String(record?.lateMinutes ?? 0),
    overtime: String(record?.overtimeMinutes ?? 0),
    notes: record?.notes ?? "",
    missing,
  };
}

// A normal present day: nothing to save for it (a saved record of it is DELETED).
export function isPlainRow(row) {
  return (
    row.status === "PRESENT" &&
    minutesText(row.late) === "0" &&
    minutesText(row.overtime) === "0" &&
    row.notes.trim() === ""
  );
}

export function isRowChanged(row, saved) {
  return (
    row.status !== saved.status ||
    minutesText(row.late) !== minutesText(saved.late) ||
    minutesText(row.overtime) !== minutesText(saved.overtime) ||
    row.notes.trim() !== saved.notes.trim()
  );
}

// A status other than حاضر has no minutes: they go back to 0 (the inputs are disabled).
export function changeRow(row, changes) {
  const next = { ...row, ...changes };
  if (next.status !== "PRESENT") return { ...next, late: "0", overtime: "0" };
  return next;
}

// The checks before saving (changed rows only) → { [employeeId]: { late?, overtime? } }.
export function validateRows(rows) {
  const errors = {};
  for (const row of rows) {
    const rowErrors = {};
    for (const field of ["late", "overtime"]) {
      const text = minutesText(row[field]);
      if (!/^\d+$/.test(text) || Number(text) > MAX_MINUTES) rowErrors[field] = MINUTES_ERROR;
    }
    if (Object.keys(rowErrors).length > 0) errors[row.employeeId] = rowErrors;
  }
  return errors;
}

// The WHOLE row (a record REPLACES the saved one: a field not sent goes back to its default).
export function toRecord(row) {
  const record = { employeeId: row.employeeId, status: row.status };
  if (row.status === "PRESENT") {
    record.lateMinutes = Number(minutesText(row.late));
    record.overtimeMinutes = Number(minutesText(row.overtime));
  }
  const notes = row.notes.trim();
  if (notes) record.notes = notes;
  return record;
}

// ---- Server errors (hr.txt B1) ----

const RECORD_FIELDS = { lateMinutes: "late", overtimeMinutes: "overtime", notes: "notes", status: "status" };
const RECORD_TEXTS = {
  "BAD_REQUEST:lateMinutes": "التأخير والإضافي للحاضر بس",
  "BAD_REQUEST:overtimeMinutes": "التأخير والإضافي للحاضر بس",
  "BAD_REQUEST:employeeId": "الموظف متكرر في نفس اليوم",
  "FORBIDDEN:employeeId": "الموظف ده مش في فرعك",
  "DOES_NOT_EXIST:employeeId": "الموظف غير موجود أو محذوف",
  "VALIDATION_FAILED:lateMinutes": MINUTES_ERROR,
  "VALIDATION_FAILED:overtimeMinutes": MINUTES_ERROR,
  "VALIDATION_FAILED:notes": `الملاحظات ${MAX_NOTES} حرف بالكتير`,
  "VALIDATION_FAILED:status": "اختار الحالة",
};

// The month lock (decision 10): 400 BAD_REQUEST field "date" (attendance) / "month" (bonuses / penalties)
// "The payroll of 2026-11 for this branch is POSTED: cancel it first" (a stable message, CLAUDE.md §3 rule 9).
export function isMonthLocked(err, field) {
  const { code, field: errorField, message } = err.response?.data || {};
  return code === "BAD_REQUEST" && errorField === field && String(message).includes("POSTED");
}

// «افتح المسير» of a month lock: the POSTED payroll of that branch and month (the payrolls list reads the query).
export function lockedPayrollPath(branchId, day) {
  const params = new URLSearchParams({ branchId, month: day.slice(0, 7), status: "POSTED" });
  return `/payrolls?${params}`;
}

// A save error → { message (the Alert), employeeId + field (under that row's input) | null, locked (the month lock:
// the Alert links to the payroll) }.
// "records.N.<field>": N = the N-th SENT record (`sentRows`).
export function getSaveError(err, sentRows) {
  const { code, field, message } = err.response?.data || {};
  const match = /^records\.(\d+)\.(\w+)$/.exec(field ?? "");
  if (match) {
    const row = sentRows[Number(match[1])];
    const text = RECORD_TEXTS[`${code}:${match[2]}`] ?? getErrorMessage(err);
    return { message: row ? `${row.fullName}: ${text}` : text, employeeId: row?.employeeId, field: RECORD_FIELDS[match[2]] };
  }
  if (isMonthLocked(err, "date")) return { message: MONTH_LOCKED, locked: true };
  if (code === "BAD_REQUEST" && field === "date") {
    const text = String(message);
    if (text.includes("after today")) return { message: FUTURE_DAY_ERROR };
    if (text.includes("hire date")) return { message: "التاريخ قبل تاريخ تعيين موظف من اللي اتسجلوا: غيّر التاريخ أو سيب الموظف ده حاضر" };
  }
  if (code === "VALIDATION_FAILED" && field === "records") {
    return { message: `ماينفعش تحفظ أكتر من ${MAX_RECORDS} موظف مرة واحدة` };
  }
  return { message: getErrorMessage(err) };
}
