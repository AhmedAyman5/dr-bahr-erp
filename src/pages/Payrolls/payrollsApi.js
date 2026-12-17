// All backend calls of the payroll pages (مسير الرواتب, PY): the list, «مسير جديد», the details and the payslip print.
// Docs: ../backend/doc/week11/payroll.txt B + FRONTEND_WEEK11_READ_FIRST PART 3 / 4, week11flow.txt W11-5 … W11-10.
// A payroll = a branch + a month, one line per employee with a basic salary, computed by the SERVER (a DRAFT never
// changes by itself: «احسب تاني»). DRAFT → POSTED (paid: ONE entry on payDate, the month locked) → CANCELLED.
import api from "../../services/api";

const MAX_PAGE_SIZE = 100;

// ---- Lists ----

// Every branch (the الفرع filter + the new payroll's Select): any logged-in user.
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// The cash boxes and banks (accounts.view or receipt- / payment-vouchers.create): «الصرف من». Each has parentId (a
// vehicle's custody = acc-1106: never offered here).
export async function getCashAccounts() {
  const response = await api.get("/accounts/cash");
  return response.data.data;
}

// ---- Payrolls ----

// One page, the NEWEST month first → data = { items, meta } (the header only: no lines, no "...ByUser").
// Receives { page, pageSize, ...filters } from usePaginatedData (empty filters already removed). month = "2026-11".
export async function getPayrolls({ page, pageSize, branchId, month, status }) {
  const response = await api.get("/payrolls", { params: { page, pageSize, branchId, month, status } });
  return response.data.data;
}

// One payroll with its lines (by employee name) + branch, cashAccount, the users, journalEntry. 404 when deleted /
// another branch's (a scoped user).
export async function getPayroll(id) {
  const response = await api.get(`/payrolls/${id}`);
  return response.data.data;
}

// POST /payrolls { branchId, month, payDate?, cashAccountId?, notes? } → the whole DRAFT, already computed.
// The 3 optional fields are left out when empty (no employee is ever picked: the server takes everyone of the
// branch with a basic salary).
export async function createPayroll(form) {
  const body = { branchId: form.branchId, month: form.month };
  if (form.payDate) body.payDate = form.payDate;
  if (form.cashAccountId) body.cashAccountId = form.cashAccountId;
  if (form.notes.trim()) body.notes = form.notes.trim();
  const response = await api.post("/payrolls", body);
  return response.data.data;
}

// PATCH /payrolls/:id with ONLY the changed fields of { payDate, cashAccountId, notes } (null clears one). The branch
// and the month never change (delete the draft and make another). The lines stay as they are.
export async function updatePayroll(id, changes) {
  const response = await api.patch(`/payrolls/${id}`, changes);
  return response.data.data;
}

// DRAFT only (soft delete).
export async function deletePayroll(id) {
  await api.delete(`/payrolls/${id}`);
}

// «احسب تاني» (no body): every line computed again from the data of now → the payroll (new line ids).
export async function recalculatePayroll(id) {
  const response = await api.post(`/payrolls/${id}/recalculate`);
  return response.data.data;
}

// «صرف الرواتب» (no body) → the POSTED payroll with journalEntry. Refused (400 field status) when anything changed
// since the last calculation: the page shows «احسب تاني», it NEVER recalculates and posts by itself.
export async function postPayroll(id) {
  const response = await api.post(`/payrolls/${id}/post`);
  return response.data.data;
}

// «إلغاء المسير» (no body) → the CANCELLED payroll: the entry reversed, the installments back, the month open.
export async function cancelPayroll(id) {
  const response = await api.post(`/payrolls/${id}/cancel`);
  return response.data.data;
}

// ---- The payslip print (extra, attendance.view only) ----

// The bonuses / penalties of one branch and month, every page (GET /employee-adjustments?branchId&month): their
// reasons on the payslips. An item = { employeeId, type, amount | days, reason, … }.
export async function getMonthAdjustments(branchId, month) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const response = await api.get("/employee-adjustments", {
      params: { branchId, month, page, pageSize: MAX_PAGE_SIZE },
    });
    const { items: pageItems, meta } = response.data.data;
    items.push(...pageItems);
    if (page >= meta.totalPages) return items;
  }
}
