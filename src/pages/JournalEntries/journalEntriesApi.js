// All backend calls of the Journal Entries pages (القيود اليومية): list, details and the manual entry form.
// Docs: ../backend/doc/week4/journal-entries.txt + week4flow.txt (§6.1 / 6.2 state machines, §7 links, §10 lists).
// Every entry is written by the server: the automatic ones (sourceType PI / SI / … ) when a document is posted /
// cancelled, the manual ones (MANUAL) from the form. Totals, code, status and the reversing entry come from the server.
import api from "../../services/api";
import { filledEntryIndexes, needsCustomer, needsEmployee, needsSupplier } from "./entryForm";

// The request body (POST and PATCH): documented fields only. PATCH sends everything too: the FULL lines array
// REPLACES the saved lines. branchId: create → only when chosen; edit → the id or null (clears it).
// A line: one side only (the one > 0), customerId only on 1103, supplierId only on 2101, employeeId only on 1107
// (Week 7), vehicleId when chosen (the form keeps it only on an EXPENSE account), description when typed.
function toEntryBody(form, isEdit) {
  const body = { entryDate: form.entryDate, description: form.description.trim() };
  if (form.branchId) body.branchId = form.branchId;
  else if (isEdit) body.branchId = null;

  body.lines = filledEntryIndexes(form.lines).map((index) => {
    const line = form.lines[index];
    const sent = { accountId: line.accountId };
    if (Number(line.debit || 0) > 0) sent.debit = Number(line.debit);
    if (Number(line.credit || 0) > 0) sent.credit = Number(line.credit);
    if (needsCustomer(line.accountId)) sent.customerId = line.customerId;
    if (needsSupplier(line.accountId)) sent.supplierId = line.supplierId;
    if (needsEmployee(line.accountId)) sent.employeeId = line.employeeId;
    if (line.vehicleId) sent.vehicleId = line.vehicleId;
    const description = line.description.trim();
    if (description) sent.description = description;
    return sent;
  });
  return body;
}

// One page of entries (manual AND automatic), newest entryDate first → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// entryDate is a DATE-ONLY column: dateFrom / dateTo are the plain "YYYY-MM-DD" (both inclusive).
// sourceCode = the EXACT document number ("SI-2026-000003"); accountId = entries with a line on that account;
// search = part of the code or the description.
// Items: the header + branch { id, code, name } + _count.lines (NO lines).
export async function getEntries({
  page,
  pageSize,
  search,
  sourceType,
  sourceCode,
  accountId,
  status,
  dateFrom,
  dateTo,
}) {
  const response = await api.get("/journal-entries", {
    params: { page, pageSize, search, sourceType, sourceCode, accountId, status, dateFrom, dateTo },
  });
  return response.data.data;
}

// One entry with its lines (in lineNo order: account, customer, supplier, warehouse), the users and the links
// reversalOf (on a reversing entry) / reversedBy (on a CANCELLED entry): { id, code, entryDate, status }.
export async function getEntry(id) {
  const response = await api.get(`/journal-entries/${id}`);
  return response.data.data;
}

// A new MANUAL entry → DRAFT (number JE-…). form = the manual entry form (entryForm.js). Returns the entry.
export async function createEntry(form) {
  const response = await api.post("/journal-entries", toEntryBody(form, false));
  return response.data.data;
}

// MANUAL DRAFT only. Sends everything: the FULL lines array REPLACES the saved lines. Returns the entry.
export async function updateEntry(id, form) {
  const response = await api.patch(`/journal-entries/${id}`, toEntryBody(form, true));
  return response.data.data;
}

// MANUAL DRAFT → POSTED (the lines are checked again). Returns the entry.
export async function postEntry(id) {
  const response = await api.post(`/journal-entries/${id}/post`);
  return response.data.data;
}

// MANUAL POSTED (not a reversal) → CANCELLED + a reversing entry. Returns the ORIGINAL entry with reversedBy.
export async function cancelEntry(id) {
  const response = await api.post(`/journal-entries/${id}/cancel`);
  return response.data.data;
}

// MANUAL DRAFT only (soft delete; its number is never reused).
export async function deleteEntry(id) {
  await api.delete(`/journal-entries/${id}`);
}

// The leaf accounts (the ones that receive lines): the list's "الحساب" filter and the form's account dropdown
// (the form hides 1104 المخزون: a manual entry can never use it).
export async function getLeafAccounts() {
  const response = await api.get("/accounts", { params: { flat: true, leafOnly: true } });
  return response.data.data;
}

// The form's dropdowns (week4flow §8): customers (on 1103 lines), suppliers (on 2101 lines), branches. Plain arrays.
export async function getCustomers() {
  const response = await api.get("/customer");
  return response.data.data;
}

export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// Week 7: «الموظف» on 1107 lines (GET /employees: employees.view or users.manage) and «العربية» on expense lines
// (GET /vehicles: vehicles.view, a plain array by plate). The form asks for each only with its key.
export async function getEmployees() {
  const response = await api.get("/employees");
  return response.data.data;
}

export async function getVehicles() {
  const response = await api.get("/vehicles");
  return response.data.data;
}
