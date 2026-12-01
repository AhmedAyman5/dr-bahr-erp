// All backend calls of the Journal Entries pages (القيود اليومية): list and details.
// Docs: ../backend/doc/week4/journal-entries.txt + week4flow.txt (§6.1 / 6.2 state machines, §7 links, §10 lists).
// Every entry is written by the server: the automatic ones (sourceType PI / SI / … ) when a document is posted /
// cancelled, the manual ones (MANUAL) from the form. Totals, code, status and the reversing entry come from the server.
import api from "../../services/api";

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

// The leaf accounts (the ones that receive lines) for the "الحساب" filter, by code.
export async function getLeafAccounts() {
  const response = await api.get("/accounts", { params: { flat: true, leafOnly: true } });
  return response.data.data;
}
