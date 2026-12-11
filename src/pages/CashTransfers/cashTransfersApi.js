// All backend calls of the cash transfer pages (تحويل النقدية, CT): list, details and the form.
// Docs: ../backend/doc/week8/cash-transfers.txt + week8flow.txt (W8-2 … W8-4, §6.1, §8, §10).
// Money from one of OUR cash accounts (خزنة / بنك) to another: a deposit, a withdrawal, bank → bank. The server gives
// the code (CT-2026-000001), the status and, on post, the journal entry ("إلى" debit amount, 5207 debit the fee,
// "من" credit amount + fee).
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { toMoneyNumber } from "../../utils/money";

// The request body (POST and PATCH), documented fields only: never code / status / a journal entry.
// - reference / notes: create → only when typed; edit → null clears them.
// - feeAmount: optional but never null (400). Create → only when typed; edit → always (emptied = 0 clears it).
// PATCH sends every field (simple: the server checks the merged transfer again anyway).
function toTransferBody(form, isEdit) {
  const body = {
    transferDate: form.transferDate,
    branchId: form.branchId,
    fromAccountId: form.fromAccountId,
    toAccountId: form.toAccountId,
    amount: toMoneyNumber(form.amount),
    reference: optionalField(form.reference, isEdit),
    notes: optionalField(form.notes, isEdit),
  };
  const fee = String(form.feeAmount ?? "").trim();
  if (fee || isEdit) body.feeAmount = toMoneyNumber(fee);
  return body;
}

// One page of transfers, newest transferDate first → data = { items, meta }.
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed).
// transferDate is a DATE-ONLY column: dateFrom / dateTo are the plain "YYYY-MM-DD" (both inclusive).
// accountId = the transfers FROM or TO that account; search = part of the code, the reference or the notes.
// Items: the transfer + branch, fromAccount, toAccount, journalEntry (no user objects).
export async function getCashTransfers({ page, pageSize, search, status, branchId, accountId, dateFrom, dateTo }) {
  const response = await api.get("/cash-transfers", {
    params: { page, pageSize, search, status, branchId, accountId, dateFrom, dateTo },
  });
  return response.data.data;
}

// One transfer with every object (+ the users). Another branch's (scoped user) = 404.
export async function getCashTransfer(id) {
  const response = await api.get(`/cash-transfers/${id}`);
  return response.data.data;
}

// A new DRAFT. Returns the transfer.
export async function createCashTransfer(form) {
  const response = await api.post("/cash-transfers", toTransferBody(form, false));
  return response.data.data;
}

// DRAFT only. Returns the transfer.
export async function updateCashTransfer(id, form) {
  const response = await api.patch(`/cash-transfers/${id}`, toTransferBody(form, true));
  return response.data.data;
}

// DRAFT → POSTED: the server writes the entry (the accounts are checked again). Returns the transfer.
export async function postCashTransfer(id) {
  const response = await api.post(`/cash-transfers/${id}/post`);
  return response.data.data;
}

// POSTED → CANCELLED: the entry is reversed with the same date. Returns the transfer.
export async function cancelCashTransfer(id) {
  const response = await api.post(`/cash-transfers/${id}/cancel`);
  return response.data.data;
}

// DRAFT only (soft delete; its number is never reused).
export async function deleteCashTransfer(id) {
  await api.delete(`/cash-transfers/${id}`);
}

// ---- Dropdowns (week8flow §8) ----

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// The active LEAF accounts with isCash (خزنة / بنك), in code order, each with its "balance". Needs accounts.view or
// receipt- / payment-vouchers.create. The pages leave the vehicles' custodies out (parentId acc-1106: refused here).
export async function getCashAccounts() {
  const response = await api.get("/accounts/cash");
  return response.data.data;
}
