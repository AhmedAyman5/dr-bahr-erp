// Fake records for the mocked Week 5 specs (the answers of mockGet, permission-fixtures.js): one branch, warehouse,
// currency, customer, supplier, product (+ units, item card), sales / purchase invoice and manual entry, plus the
// lists a document details page / the item card loads.
import { mockGet } from "./permission-fixtures";

export const BRANCH = { id: "b1", code: "branch-1", name: "فرع القاهرة" };
export const WAREHOUSE = { id: "w1", name: "مخزن العبور", branchId: "b1" };
export const EGP = { id: "cur1", code: "EGP", name: "جنيه مصري", symbol: "ج.م", isDefault: true };
export const AUDIT_FIELDS = {
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  createdByUser: { id: "u1", username: "admin" },
};

export const CUSTOMER = {
  id: "c1",
  code: "CUS-000001",
  name: "صيدلية الاختبار",
  phone: null,
  taxNumber: null,
  creditLimit: "0",
  openingBalance: "0",
  balance: "500",
  ...AUDIT_FIELDS,
};

export const SUPPLIER = {
  id: "s1",
  code: "SUP-000001",
  name: "مورد الاختبار",
  balance: "800",
  ...AUDIT_FIELDS,
};

const TOTALS = {
  subTotal: "1000",
  discountPercent: "0",
  discountValue: "0",
  taxPercent: "0",
  taxValue: "0",
  netTotal: "1000",
};

// A sales invoice (status DRAFT / POSTED), no lines, with one return row (a POSTED one blocks nothing here: DRAFT).
export function salesInvoice(status) {
  return {
    id: "si1",
    code: "SI-2026-000001",
    status,
    invoiceDate: "2026-12-01T00:00:00.000Z",
    customerId: "c1",
    customer: { id: "c1", code: CUSTOMER.code, name: CUSTOMER.name },
    branchId: "b1",
    branch: BRANCH,
    warehouseId: "w1",
    warehouse: WAREHOUSE,
    paymentType: "CREDIT",
    dueDate: null,
    currencyId: "cur1",
    currency: EGP,
    exchangeRate: "1",
    ...TOTALS,
    paidAmount: "200",
    remainingAmount: "800",
    notes: null,
    lines: [],
    convertedFromQuotation: { id: "sq1", code: "SQ-2026-000001" },
    salesReturns:
      status === "DRAFT"
        ? []
        : [{ id: "sr1", code: "SR-2026-000001", status: "CANCELLED", returnDate: "2026-12-02T00:00:00.000Z", netTotal: "100" }],
    ...AUDIT_FIELDS,
  };
}

export function purchaseInvoice(status) {
  return {
    id: "pi1",
    code: "PI-2026-000001",
    status,
    invoiceDate: "2026-12-01T00:00:00.000Z",
    supplierId: "s1",
    supplier: { id: "s1", code: SUPPLIER.code, name: SUPPLIER.name },
    supplierInvoiceNumber: null,
    branchId: "b1",
    branch: BRANCH,
    warehouseId: "w1",
    warehouse: WAREHOUSE,
    paymentType: "CREDIT",
    dueDate: null,
    currencyId: "cur1",
    currency: EGP,
    exchangeRate: "1",
    ...TOTALS,
    paidAmount: "0",
    remainingAmount: "1000",
    notes: null,
    lines: [],
    convertedFromQuotation: null,
    purchaseReturns: [],
    ...AUDIT_FIELDS,
  };
}

export const MANUAL_ENTRY = {
  id: "je1",
  code: "JE-2026-000001",
  status: "DRAFT",
  sourceType: "MANUAL",
  sourceId: null,
  sourceCode: null,
  isReversal: false,
  entryDate: "2026-12-01T00:00:00.000Z",
  description: "قيد اختبار",
  branchId: null,
  branch: null,
  totalDebit: "100",
  totalCredit: "100",
  lines: [
    { id: "l1", accountId: "acc-1101", account: { id: "acc-1101", code: "1101", name: "الخزنة الرئيسية" }, debit: "100", credit: "0", description: null },
    { id: "l2", accountId: "acc-3101", account: { id: "acc-3101", code: "3101", name: "رأس المال" }, debit: "0", credit: "100", description: null },
  ],
  ...AUDIT_FIELDS,
};

export const PRODUCT = {
  id: "p1",
  code: "PRD-000001",
  name: "صنف الاختبار",
  barcode: null,
  itemType: "STOCK",
  categoryId: "cat1",
  category: { id: "cat1", name: "تصنيف" },
  primaryItemUnitId: "unit1",
  primaryItemUnit: { id: "unit1", name: "قطعة" },
  retailPrice: "15",
  wholesalePrice: "12",
  bulkWholesalePrice: "10",
  reorderLimit: "0",
  hasExpiryDate: false,
  ...AUDIT_FIELDS,
};

export const PRODUCT_UNITS = [
  { id: "pu1", productId: "p1", itemUnitId: "unit1", itemUnit: { id: "unit1", name: "قطعة" }, factor: "1", isPrimary: true, barcode: null, retailPrice: "15" },
  { id: "pu2", productId: "p1", itemUnitId: "unit2", itemUnit: { id: "unit2", name: "كرتونة" }, factor: "12", isPrimary: false, barcode: null, retailPrice: "170" },
];

// The item card of PRODUCT in WAREHOUSE: a purchase (PI) then a purchase return (PR).
export const ITEM_CARD = {
  product: { id: "p1", code: PRODUCT.code, name: PRODUCT.name },
  warehouse: { id: "w1", name: WAREHOUSE.name },
  quantity: "5",
  avgCost: "10",
  movements: [
    {
      id: "m1",
      type: "PURCHASE",
      sourceType: "PI",
      sourceId: "pi1",
      sourceCode: "PI-2026-000001",
      quantity: "10",
      balanceAfter: "10",
      avgCostAfter: "10",
      reason: null,
      movementDate: "2026-12-01T10:00:00.000Z",
      createdByUser: { id: "u1", username: "admin" },
    },
    {
      id: "m2",
      type: "PURCHASE_RETURN",
      sourceType: "PR",
      sourceId: "pr1",
      sourceCode: "PR-2026-000001",
      quantity: "-5",
      balanceAfter: "5",
      avgCostAfter: "10",
      reason: null,
      movementDate: "2026-12-02T10:00:00.000Z",
      createdByUser: { id: "u1", username: "admin" },
    },
  ],
};

// The lists every document details page loads.
export async function mockDetailsLists(page) {
  await mockGet(page, "/currency", [EGP]);
  await mockGet(page, "/products", [PRODUCT]);
  await mockGet(page, "/product-inventory/inventory/w1", []);
  await mockGet(page, "/customer/c1", CUSTOMER);
  await mockGet(page, "/supplier/s1", SUPPLIER);
}

export async function mockItemCardLists(page) {
  await mockGet(page, "/products", [PRODUCT]);
  await mockGet(page, "/inventory", [WAREHOUSE]);
  await mockGet(page, "/branch", [BRANCH]);
  await mockGet(page, "/stock-movements/item-card", ITEM_CARD);
}
