// All backend calls of the Employees page.
// Docs: ../backend/doc/week1/employees.txt
import api from "../../services/api";
import { optionalField } from "../../utils/body";

export async function getEmployees() {
  const response = await api.get("/employees");
  return response.data.data;
}

// Branches: for the branch names in the table, the filter and the form Select.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// One employee + "balance" (Week 7, FRONTEND_WEEK7_READ_FIRST 0.15: his balance on 1107 سلف وعهد الموظفين, a string
// with 2 decimals: + he owes us, − we owe him). Only this answer has it (not the list, not create / update).
export async function getEmployee(id) {
  const response = await api.get(`/employees/${id}`);
  return response.data.data;
}

// Only the documented fields. branchId goes in the URL (create only), never in the body.
// Optional fields: left out on create when empty; null on edit when emptied (null clears them).
// nationalId is UNIQUE, so it is never sent as "" (many employees can have none).
function toEmployeeBody(form, isEdit) {
  return {
    fullName: form.fullName.trim(),
    nationalId: optionalField(form.nationalId, isEdit),
    jobTitle: optionalField(form.jobTitle, isEdit),
    // hireDate comes from DateInput as "YYYY-MM-DD".
    hireDate: optionalField(form.hireDate, isEdit),
    // Week 7 (0.7): the driving licence (a vehicle's driver), both optional; the expiry as "YYYY-MM-DD".
    drivingLicenseNumber: optionalField(form.drivingLicenseNumber, isEdit),
    drivingLicenseExpiry: optionalField(form.drivingLicenseExpiry, isEdit),
  };
}

export async function createEmployee(branchId, form) {
  const response = await api.post(`/employees/branch/${branchId}`, toEmployeeBody(form, false));
  return response.data.data;
}

// The branch of an employee cannot be changed: branchId is never sent.
export async function updateEmployee(id, form) {
  const response = await api.patch(`/employees/${id}`, toEmployeeBody(form, true));
  return response.data.data;
}

export async function deleteEmployee(id) {
  await api.delete(`/employees/${id}`);
}

// ---- Week 11: the salary data (بيانات المرتب, hr.txt A) ----
// Confidential: on its OWN endpoint (payroll.view / payroll.create), never in the employee's answers or PATCH body.

// GET /employees/:id/salary → { employee: { id, code, fullName }, basicSalary: "3000.00", allowance: "300.00",
// insuranceDeduction: "250.00" } ("0.00" three times for a new employee). Another branch's (scoped user) = 404.
export async function getEmployeeSalary(id) {
  const response = await api.get(`/employees/${id}/salary`);
  return response.data.data;
}

// PATCH /employees/:id/salary with ONLY the changed numbers ({ basicSalary: 3000 }: each ≥ 0, 2 decimals, never null).
// Returns the same shape as GET.
export async function updateEmployeeSalary(id, changes) {
  const response = await api.patch(`/employees/${id}/salary`, changes);
  return response.data.data;
}
