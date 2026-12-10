// All backend calls of the voucher pages (سندات القبض / سندات الصرف): list, details and the form.
// Docs: ../backend/doc/week4/vouchers.txt + week4flow.txt (W4-7 … W4-12, §6.3, §8 dropdowns).
// Every voucher call takes the type config (voucherTypes.js): its apiPath is /receipt-vouchers or /payment-vouchers
// (same 7 endpoints, same bodies). The server gives the code, the status and, on post, the journal entry.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { toMoneyNumber } from "../../utils/money";
import { PARTY_FIELD } from "./voucherFormHelpers";

// The request body (POST and PATCH), documented fields only — NEVER voucherType (the URL decides it: 400).
// Only the ONE party id of the chosen partyType (EMPLOYEE → employeeId, Week 7): sending another one → 400 (on PATCH the server clears the old
// party's id itself when partyType changes). reference / notes: create → only when typed; edit → null clears them.
// PATCH sends every field (simple, and the server checks the merged voucher again anyway).
function toVoucherBody(form, isEdit) {
  const partyField = PARTY_FIELD[form.partyType];
  return {
    voucherDate: form.voucherDate,
    branchId: form.branchId,
    cashAccountId: form.cashAccountId,
    partyType: form.partyType,
    [partyField]: form[partyField],
    amount: toMoneyNumber(form.amount),
    reference: optionalField(form.reference, isEdit),
    notes: optionalField(form.notes, isEdit),
  };
}

// One page of vouchers, newest voucherDate first → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// voucherDate is a DATE-ONLY column: dateFrom / dateTo are the plain "YYYY-MM-DD" (both inclusive).
// search = part of the code, the reference or the notes. Items: the voucher + branch, cashAccount, customer /
// supplier / account, journalEntry (no user objects).
export async function getVouchers(
  config,
  { page, pageSize, search, status, partyType, cashAccountId, branchId, customerId, supplierId, accountId, dateFrom, dateTo },
) {
  const response = await api.get(config.apiPath, {
    params: {
      page,
      pageSize,
      search,
      status,
      partyType,
      cashAccountId,
      branchId,
      customerId,
      supplierId,
      accountId,
      dateFrom,
      dateTo,
    },
  });
  return response.data.data;
}

// One voucher with every object (+ the users). A voucher of the OTHER type is 404 too.
export async function getVoucher(config, id) {
  const response = await api.get(`${config.apiPath}/${id}`);
  return response.data.data;
}

// A new DRAFT (RV-… / PV-…). form = the voucher form (voucherFormHelpers.js). Returns the voucher.
export async function createVoucher(config, form) {
  const response = await api.post(config.apiPath, toVoucherBody(form, false));
  return response.data.data;
}

// DRAFT only. Returns the voucher.
export async function updateVoucher(config, id, form) {
  const response = await api.patch(`${config.apiPath}/${id}`, toVoucherBody(form, true));
  return response.data.data;
}

// DRAFT → POSTED: the server writes the journal entry (every rule is checked again). Returns the voucher.
export async function postVoucher(config, id) {
  const response = await api.post(`${config.apiPath}/${id}/post`);
  return response.data.data;
}

// POSTED → CANCELLED: the entry is reversed with the same date. Returns the voucher.
export async function cancelVoucher(config, id) {
  const response = await api.post(`${config.apiPath}/${id}/cancel`);
  return response.data.data;
}

// DRAFT only (soft delete; its number is never reused).
export async function deleteVoucher(config, id) {
  await api.delete(`${config.apiPath}/${id}`);
}

// ---- Dropdowns (week4flow §8) ----

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// The active LEAF accounts with isCash (الخزنة / البنك), in code order.
export async function getCashAccounts() {
  const response = await api.get("/accounts/cash");
  return response.data.data;
}

// Plain arrays, each with its current "balance".
export async function getCustomers() {
  const response = await api.get("/customer");
  return response.data.data;
}

export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}

// Week 7: the employees (party «موظف»): the active ones, a plain array { id, code, fullName, branchId, … }.
// Needs employees.view or users.manage (the form asks only then).
export async function getEmployees() {
  const response = await api.get("/employees");
  return response.data.data;
}

// The leaf accounts (partyType ACCOUNT); the form hides the ones the server refuses.
export async function getLeafAccounts() {
  const response = await api.get("/accounts", { params: { flat: true, leafOnly: true } });
  return response.data.data;
}

// The party's CURRENT balance on the details page: GET /customer/:id or /supplier/:id (with "balance").
export async function getCustomer(id) {
  const response = await api.get(`/customer/${id}`);
  return response.data.data;
}

export async function getSupplier(id) {
  const response = await api.get(`/supplier/${id}`);
  return response.data.data;
}

// All currencies (one has isDefault: true): vouchers are in the default one (the printed symbol + the amount in
// words).
export async function getCurrencies() {
  const response = await api.get("/currency");
  return response.data.data;
}
