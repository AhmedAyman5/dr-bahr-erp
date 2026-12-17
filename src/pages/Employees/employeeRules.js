// Plain helpers of the employees page (no React, no API): the list's search and the delete refusals.
import { getErrorMessage } from "../../utils/errors";

// Case-insensitive search in code, name, national ID and job title.
export function matchesSearch(employee, search) {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  return [employee.code, employee.fullName, employee.nationalId, employee.jobTitle].some((value) =>
    (value || "").toLowerCase().includes(text),
  );
}

// DELETE 400 BAD_REQUEST field "id" (Week 7) has three meanings: the driver of a vehicle (0.6), a balance on 1107
// that is not 0 (0.10; Week 11: an open advance counts too) or a line in a payroll that is not cancelled (Week 11
// 0.7, a DRAFT counts). Reading `message` is allowed here only (CLAUDE.md §3 rule 9, stable texts):
// "Employee is the driver of vehicle VEH-… (plate)" / "Employee balance is 50.00: settle it before deleting" /
// "Employee is used by 1 payroll(s) and cannot be deleted".
export function getDeleteErrorMessage(err) {
  const { code, field, message } = err.response?.data || {};
  if (code !== "BAD_REQUEST" || field !== "id") return getErrorMessage(err);
  const text = String(message);
  if (text.includes("driver of vehicle")) return "الموظف ده سواق عربية: غيّر سواق العربية الأول";
  if (text.includes("payroll")) return "الموظف ده موجود في مسير رواتب، ماينفعش يتمسح";
  if (text.includes("Employee balance")) return "الموظف عليه (أو ليه) رصيد: لازم يتسوّى قبل المسح";
  return getErrorMessage(err);
}
