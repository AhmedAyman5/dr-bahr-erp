// All backend calls of the purchase cost pages (مصاريف الشراء, LC): list, details, form, actions + their dropdowns.
// Docs: ../backend/doc/week10/purchase-costs.txt + week10flow.txt (W10-1 … W10-8, §6, §8, §10, §11).
// The server gives the code, the status, the branch / warehouse (= the invoice's), the total (the sum of the lines)
// and the allocations (saved on every save); posting fills onHandShare / stockCost / cogsCost and writes the entry.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { toMoneyNumber } from "../../utils/money";
import { filledCostLines } from "./costForm";

// The request body (POST and PATCH), documented fields only — NEVER code / status / branchId / warehouseId /
// totalAmount / allocations (400 "property X should not exist").
// - Exactly ONE of cashAccountId («نقدي») / supplierId («آجل»): on PATCH the server clears the other by itself.
// - lines: the filled rows only, ALWAYS the full list (PATCH replaces every line); a line's empty notes left out.
// - reference / notes: create → left out when empty; edit → null (clears it).
function toCostBody(form, isEdit) {
  const body = {
    costDate: form.costDate,
    purchaseInvoiceId: form.purchaseInvoiceId,
    allocationMethod: form.allocationMethod,
    reference: optionalField(form.reference, isEdit),
    notes: optionalField(form.notes, isEdit),
    lines: filledCostLines(form.lines).map((line) => {
      const lineBody = { type: line.type, amount: toMoneyNumber(line.amount) };
      if (line.notes.trim()) lineBody.notes = line.notes.trim();
      return lineBody;
    }),
  };
  if (form.payment === "CREDIT") body.supplierId = form.supplierId;
  else body.cashAccountId = form.cashAccountId;
  return body;
}

// One page of purchase costs, newest costDate first → { items, meta }. Receives { page, pageSize, ...filters } from
// usePaginatedData (empty ones removed). costDate is a DATE-ONLY column: dateFrom / dateTo are plain "YYYY-MM-DD".
// supplierId = the PAYEE (paid on credit to him, «المدفوع له»), NOT the goods' supplier. search = part of the code
// or the reference. An item: the header + purchaseInvoice { id, code } + branch / warehouse + cashAccount / supplier.
export async function getPurchaseCosts({
  page,
  pageSize,
  status,
  purchaseInvoiceId,
  supplierId,
  branchId,
  dateFrom,
  dateTo,
  search,
}) {
  const response = await api.get("/purchase-costs", {
    params: { page, pageSize, status, purchaseInvoiceId, supplierId, branchId, dateFrom, dateTo, search },
  });
  return response.data.data;
}

// One document: + purchaseInvoice { id, code, invoiceDate, supplier }, lines, allocations, the users.
// 404 = missing / deleted / another branch's.
export async function getPurchaseCost(id) {
  const response = await api.get(`/purchase-costs/${id}`);
  return response.data.data;
}

// A new DRAFT (LC-…). Returns the document (with its allocations).
export async function createPurchaseCost(form) {
  const response = await api.post("/purchase-costs", toCostBody(form, false));
  return response.data.data;
}

// DRAFT only. PATCH sends the whole form (the server merges, checks and allocates again).
export async function updatePurchaseCost(id, form) {
  const response = await api.patch(`/purchase-costs/${id}`, toCostBody(form, true));
  return response.data.data;
}

// DRAFT only (soft delete; the number is not reused).
export async function deletePurchaseCost(id) {
  await api.delete(`/purchase-costs/${id}`);
}

// DRAFT → POSTED (no body): the average of the goods still in the warehouse goes up (LANDED_COST), the rest → 5101,
// one journal entry. Returns the whole document with the allocations filled.
export async function postPurchaseCost(id) {
  const response = await api.post(`/purchase-costs/${id}/post`);
  return response.data.data;
}

// POSTED → CANCELLED (no body): what is still in the warehouse comes off the average (LANDED_COST_CANCEL), the entry
// is reversed (the rest → 5102). The allocations stay as posted.
export async function cancelPurchaseCost(id) {
  const response = await api.post(`/purchase-costs/${id}/cancel`);
  return response.data.data;
}

// ---- Dropdowns (week10flow §8) ----

// The invoice picker: the newest 100 POSTED purchase invoices (purchase-invoices.view). Items have supplier.
export async function getPostedInvoices() {
  const response = await api.get("/purchase-invoices", { params: { status: "POSTED", page: 1, pageSize: 100 } });
  return response.data.data.items;
}

// The chosen invoice with its lines (the allocation preview: product.itemType, baseQuantity, stockUnitCost — a cost
// key, absent without cost.view) and its date (the cost date can't be before it).
export async function getPurchaseInvoice(id) {
  const response = await api.get(`/purchase-invoices/${id}`);
  return response.data.data;
}

// The cash boxes, the banks and the vans' custody accounts (accounts.view or receipt- / payment-vouchers.create);
// the form keeps the cash boxes and banks only (costForm.payableCashAccounts).
export async function getCashAccounts() {
  const response = await api.get("/accounts/cash");
  return response.data.data;
}

// Every supplier (suppliers.view): the shipping company, the clearance agent … (آجل) and the list's «المدفوع له».
export async function getSuppliers() {
  const response = await api.get("/supplier");
  return response.data.data;
}

// Every branch (the list's الفرع filter).
export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}
