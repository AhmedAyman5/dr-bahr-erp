// All backend calls of the maintenance order pages (أوامر الصيانة, MO): list, form and details.
// Docs: ../backend/doc/week8/maintenance-orders.txt + FRONTEND_WEEK8_READ_FIRST PART 3 + week8flow.txt (W8-8 … W8-15,
// §6.2, §8). A customer brings back a device WE sold. The server works the warranty out from the sales invoice (never
// sent). In warranty the spare parts are on the order and leave the stock ONLY on the delivery (entry 5104 مصروفات
// الضمان debit / 1104 المخزون credit); out of warranty a normal sales invoice (فاتورة الأجرة) is linked to the order.
import api from "../../services/api";
import { optionalField } from "../../utils/body";
import { filledLineIndexes } from "../../utils/documentLines";
import { toMoneyNumber } from "../../utils/money";

const DECIMALS_4 = { maxDecimals: 4 };

// One page of orders, newest receivedDate first → data = { items, meta }. Receives { page, pageSize, ...filters } from
// usePaginatedData (empty filters already removed). dateFrom / dateTo = the received date (DATE-ONLY: plain days);
// underWarranty "true" / "false"; search = part of the code, the serial number or the complaint.
// Items: the order + branch, customer, product, technician, _count.parts (no parts, no invoices, no daysOpen).
export async function getMaintenanceOrders({
  page,
  pageSize,
  status,
  branchId,
  customerId,
  productId,
  technicianId,
  underWarranty,
  dateFrom,
  dateTo,
  search,
}) {
  const response = await api.get("/maintenance-orders", {
    params: {
      page,
      pageSize,
      status,
      branchId,
      customerId,
      productId,
      technicianId,
      underWarranty,
      dateFrom,
      dateTo,
      search,
    },
  });
  return response.data.data;
}

// One order: every object + daysOpen, salesInvoice / chargeInvoice { id, code, invoiceDate, status, netTotal },
// journalEntry, parts (unitCost / totalCost after the delivery, ABSENT without cost.view) and the users.
// Another branch's order (scoped user) = 404.
export async function getMaintenanceOrder(id) {
  const response = await api.get(`/maintenance-orders/${id}`);
  return response.data.data;
}

// The form → the body of POST (order null) and PATCH (order = the saved one). ONE builder for both.
// - create: branchId, customerId, productId, receivedDate, complaint + the optional fields when filled.
// - edit (an open order): the optional fields always (emptied → null) + diagnosis; customerId / productId /
//   salesInvoiceId / receivedDate ONLY while RECEIVED (the server locks them after it: a different value → 409).
// - technicianId only when the user may list the employees (sendTechnician): else the saved one stays.
// - never branchId on edit (400), code, status, underWarranty, warrantyUntil (400), result or chargeInvoiceId (their
//   own actions).
function toOrderBody(form, order, { sendTechnician }) {
  const isEdit = Boolean(order);
  const body = {};
  if (!isEdit) body.branchId = form.branchId;
  if (!isEdit || order.status === "RECEIVED") {
    body.customerId = form.customerId;
    body.productId = form.productId;
    body.receivedDate = form.receivedDate;
    const invoice = optionalField(form.salesInvoiceId, isEdit);
    if (invoice !== undefined) body.salesInvoiceId = invoice;
  }
  body.complaint = form.complaint.trim();
  const optional = {
    serialNumber: optionalField(form.serialNumber, isEdit),
    expectedDate: optionalField(form.expectedDate, isEdit),
    notes: optionalField(form.notes, isEdit),
  };
  if (sendTechnician) optional.technicianId = optionalField(form.technicianId, isEdit);
  if (isEdit) optional.diagnosis = optionalField(form.diagnosis, true);
  for (const [key, value] of Object.entries(optional)) {
    if (value !== undefined) body[key] = value;
  }
  return body;
}

// استلام جهاز → 201 a RECEIVED order (the warranty worked out).
export async function createMaintenanceOrder(form, options) {
  const response = await api.post("/maintenance-orders", toOrderBody(form, null, options));
  return response.data.data;
}

// تعديل (RECEIVED / IN_REPAIR / READY).
export async function updateMaintenanceOrder(order, form, options) {
  const response = await api.patch(`/maintenance-orders/${order.id}`, toOrderBody(form, order, options));
  return response.data.data;
}

// ربط فاتورة الأجرة (out of warranty): a POSTED invoice of the same customer, not linked to another order. null unlinks.
export async function linkChargeInvoice(id, chargeInvoiceId) {
  const response = await api.patch(`/maintenance-orders/${id}`, { chargeInvoiceId });
  return response.data.data;
}

// RECEIVED only.
export async function deleteMaintenanceOrder(id) {
  await api.delete(`/maintenance-orders/${id}`);
}

// قطع الغيار (in warranty, before the delivery): REPLACES all the parts ([] clears them). The form's filled rows
// → { productId, itemUnitId, quantity, warehouseId } (no cost: set on the delivery; parts have no notes).
export async function saveParts(id, lines) {
  const body = {
    lines: filledLineIndexes(lines).map((index) => {
      const line = lines[index];
      return {
        productId: line.productId,
        itemUnitId: line.itemUnitId,
        quantity: toMoneyNumber(line.quantity, DECIMALS_4),
        warehouseId: line.warehouseId,
      };
    }),
  };
  const response = await api.put(`/maintenance-orders/${id}/parts`, body);
  return response.data.data;
}

// بدء الصيانة / رجّعه للصيانة { status: "IN_REPAIR", diagnosis? } · جاهز { status: "READY", result, diagnosis? }.
// diagnosis is sent only when typed (an empty box keeps the saved one).
export async function changeStatus(id, { status, result, diagnosis }) {
  const body = { status };
  if (result) body.result = result;
  const text = (diagnosis ?? "").trim();
  if (text) body.diagnosis = text;
  const response = await api.post(`/maintenance-orders/${id}/status`, body);
  return response.data.data;
}

// تسليم (READY → DELIVERED): the parts leave their warehouses, the entry is written when there are parts.
export async function deliverOrder(id, deliveredDate) {
  const response = await api.post(`/maintenance-orders/${id}/deliver`, { deliveredDate });
  return response.data.data;
}

// إلغاء (any status but CANCELLED). After the delivery the parts come back at the same cost and the entry is reversed.
// reason (optional, max 250) is kept in the audit log.
export async function cancelOrder(id, reason) {
  const text = (reason ?? "").trim();
  const response = await api.post(`/maintenance-orders/${id}/cancel`, text ? { reason: text } : {});
  return response.data.data;
}

// ─── Lists for the form, the parts and the filters (plain arrays unless said, week8flow §8) ────────────────────────

export async function getBranches() {
  const response = await api.get("/branch");
  return response.data.data;
}

// customers.view
export async function getCustomers() {
  const response = await api.get("/customer");
  return response.data.data;
}

// products.view: the device + the parts (both STOCK only on the screen).
export async function getProducts() {
  const response = await api.get("/products");
  return response.data.data;
}

export async function getProductUnits(productId) {
  const response = await api.get(`/products/${productId}/units`);
  return response.data.data;
}

// Every warehouse (the parts: the order's branch, without the damaged one).
export async function getInventories() {
  const response = await api.get("/inventory");
  return response.data.data;
}

// The technician filter of the list (employees.view or users.manage): every employee.
export async function getEmployees() {
  const response = await api.get("/employees");
  return response.data.data;
}

// «الفني» of the form: the employees of the order's branch (employees.view or users.manage).
export async function getBranchEmployees(branchId) {
  const response = await api.get(`/employees/branch/${branchId}`);
  return response.data.data;
}

// The POSTED sales invoices of one customer, newest first (sales-invoices.view): «فاتورة البيع» (the warranty) and
// «ربط فاتورة الأجرة». One page of 100 (the API's maximum).
export async function getCustomerInvoices(customerId) {
  const response = await api.get("/sales-invoices", {
    params: { customerId, status: "POSTED", page: 1, pageSize: 100 },
  });
  return response.data.data.items;
}

// One sales invoice with its lines: is the chosen device on it (the form checks before saving)?
export async function getSalesInvoice(id) {
  const response = await api.get(`/sales-invoices/${id}`);
  return response.data.data;
}

// The stock of one warehouse (the "المتاح في المخزن" hint under a part). 404 = deleted warehouse.
export async function getWarehouseStock(warehouseId) {
  const response = await api.get(`/product-inventory/inventory/${warehouseId}`);
  return response.data.data;
}
