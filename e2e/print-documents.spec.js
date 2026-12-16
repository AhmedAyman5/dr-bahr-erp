// Prompt 55: printing the documents (window.print + print CSS). Each details page renders, next to its screen content
// (print:hidden), a printed sheet (hidden on screen, print:block): the company block with the LOGO, the title, the
// party, the lines, the server's totals, the amount in words, the footer. A quotation never looks like an invoice;
// nothing about cost / profit is printed. Mocked (no backend), print media emulated.
import { test, expect, FAKE_USER } from "./helpers";
import { SALES_USER, mockGet, openMocked } from "./permission-fixtures";
import { AUDIT_FIELDS, BRANCH, CUSTOMER, EGP, SUPPLIER, WAREHOUSE, mockDetailsLists, salesInvoice } from "./fake-records";

const LOGO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const SETTINGS = {
  id: "company",
  companyName: "شركة البحر للتجارة",
  companyNameEn: "Bahr Trading",
  logo: LOGO,
  phone: "0223456789",
  email: null,
  address: "15 شارع التحرير، القاهرة",
  taxNumber: "123-456-789",
  commercialRecord: null,
  defaultTaxPercent: "14",
  invoiceFooter: "البضاعة المباعة لا ترد بعد 14 يوم",
  etaActivityCode: null,
  updatedAt: "2026-12-01T10:00:00.000Z",
  updatedBy: null,
};
const FULL_CUSTOMER = { ...CUSTOMER, phone: "01001234567", address: "شارع النصر، المعادي", taxNumber: "300-111-222" };

function line(index, name, unit, quantity, unitPrice, discount, lineTotal) {
  return {
    id: `l${index}`,
    productId: `p${index}`,
    itemUnitId: `u${index}`,
    unitFactor: "1",
    quantity,
    baseQuantity: quantity,
    unitPrice,
    discountPercent: discount.percent ?? null,
    discountValue: discount.value ?? null,
    lineTotal,
    stockUnitCost: "10.5",
    lineCost: "630",
    notes: null,
    product: { id: `p${index}`, code: `PRD-00000${index}`, name, itemType: "STOCK" },
    itemUnit: { id: `u${index}`, code: `unit-${index}`, name: unit },
  };
}
const LINES = [
  line(1, "فرشة أسنان", "كرتونة", "5", "180", {}, "900"),
  line(2, "معجون نعناع", "قطعة", "10", "40", { percent: "10" }, "360"),
  line(3, "خيط أسنان", "قطعة", "6", "45", { value: "30" }, "240"),
];
const TOTALS = {
  subTotal: "1500",
  discountPercent: "5",
  discountValue: "75",
  taxPercent: "14",
  taxValue: "199.5",
  netTotal: "1624.5",
};
function invoiceWith(status) {
  return {
    ...salesInvoice(status),
    ...TOTALS,
    paidAmount: "500",
    remainingAmount: "1124.5",
    totalCost: "1890",
    grossProfit: "-465",
    salesReturns: [],
    lines: LINES,
  };
}
const QUOTATION = {
  id: "sq1",
  code: "SQ-2026-000004",
  quotationDate: "2026-12-01T00:00:00.000Z",
  validUntil: "2026-12-20T00:00:00.000Z",
  status: "ACCEPTED",
  customerId: "c1",
  customer: { id: "c1", code: CUSTOMER.code, name: CUSTOMER.name },
  branchId: "b1",
  branch: BRANCH,
  warehouseId: "w1",
  warehouse: WAREHOUSE,
  ...TOTALS,
  convertedToInvoiceId: null,
  notes: "عرض لشهر ديسمبر",
  lines: LINES,
  isExpired: false,
  ...AUDIT_FIELDS,
};
const VOUCHER = {
  id: "rv1",
  code: "RV-2026-000007",
  voucherType: "RECEIPT",
  voucherDate: "2026-12-03T00:00:00.000Z",
  status: "POSTED",
  branchId: "b1",
  branch: BRANCH,
  cashAccountId: "acc-1101",
  cashAccount: { id: "acc-1101", code: "1101", name: "الخزنة الرئيسية" },
  partyType: "CUSTOMER",
  customerId: "c1",
  customer: { id: "c1", code: CUSTOMER.code, name: CUSTOMER.name },
  supplierId: null,
  supplier: null,
  accountId: null,
  account: null,
  amount: "1539.88",
  reference: "إيصال 15",
  notes: "دفعة من حساب الصيدلية",
  journalEntry: { id: "je1", code: "JE-2026-000010" },
  ...AUDIT_FIELDS,
};

// The sheet that prints (hidden on screen).
function sheet(page) {
  return page.locator("[data-print-sheet]");
}

async function openSalesInvoice(page, status, user = FAKE_USER) {
  await openMocked(page, "/sales-invoices/si1", async () => {
    await mockDetailsLists(page);
    await mockGet(page, "/settings", SETTINGS);
    await mockGet(page, "/customer/c1", FULL_CUSTOMER);
    await mockGet(page, "/sales-invoices/si1", invoiceWith(status));
  }, user);
  await expect(page.getByRole("heading", { name: /فاتورة بيع SI-2026-000001/ })).toBeVisible();
}

test("a POSTED sales invoice prints with the logo, the party, the lines, the server's totals and no cost", async ({ page }) => {
  await openSalesInvoice(page, "POSTED");
  const printButton = page.getByRole("button", { name: "طباعة" });
  await expect(printButton).toBeEnabled();
  await expect(printButton).toHaveAttribute("title", "طباعة أو حفظ PDF");
  await expect(sheet(page)).toBeHidden();

  await page.emulateMedia({ media: "print" });
  const printed = sheet(page);
  await expect(printed).toBeVisible();
  await expect(printed.locator("img")).toHaveAttribute("src", LOGO);
  for (const text of [
    "شركة البحر للتجارة",
    "Bahr Trading",
    "الرقم الضريبي: 123-456-789",
    "فاتورة بيع",
    "SI-2026-000001",
    "01/12/2026",
    "آجل",
    "SQ-2026-000001",
    CUSTOMER.name,
    "01001234567",
    "شارع النصر، المعادي",
    "300-111-222",
    "فرشة أسنان",
    "PRD-000002",
    "10%",
    "30.00",
    "1,500.00 ج.م",
    "خصم الفاتورة (5%)",
    "75.00 ج.م",
    "الضريبة (14%)",
    "199.50 ج.م",
    "1,624.50 ج.م",
    "المدفوع مع الفاتورة",
    "المتبقي وقت الترحيل",
    "1,124.50 ج.م",
    "المبلغ بالحروف: ألف وستمائة وأربعة وعشرون جنيه مصري و 50/100",
    "البضاعة المباعة لا ترد بعد 14 يوم",
    "بواسطة e2e-admin",
  ]) {
    await expect(printed, text).toContainText(text);
  }
  await expect(printed.locator("tbody tr")).toHaveCount(3);
  // Never a cost / profit / balance, even for the admin (cost.view); no stamp on a POSTED invoice.
  for (const text of ["تكلفة", "ربح", "1,890", "رصيد", "10.50"]) await expect(printed).not.toContainText(text);
  await expect(printed.locator("[data-print-stamp]")).toHaveCount(0);
  // The screen content does not print.
  await expect(page.getByText("التكلفة والربح")).toBeHidden();
  await expect(page.getByRole("button", { name: "إلغاء الفاتورة" })).toBeHidden();
  await expect(page.getByRole("button", { name: "طباعة" })).toBeHidden();
});

for (const [status, stamp] of [
  ["DRAFT", "مسودة — غير معتمدة"],
  ["CANCELLED", "ملغاة"],
]) {
  test(`a ${status} sales invoice prints the stamp "${stamp}"`, async ({ page }) => {
    await openSalesInvoice(page, status);
    await page.emulateMedia({ media: "print" });
    await expect(sheet(page).locator("[data-print-stamp]")).toHaveText(stamp);
    await expect(sheet(page).locator("[data-print-stamp]")).toBeVisible();
  });
}

test("a sales quotation prints as a price offer, never as an invoice", async ({ page }) => {
  await openMocked(page, "/sales-quotations/sq1", async () => {
    await mockGet(page, "/settings", SETTINGS);
    await mockGet(page, "/currency", [EGP]);
    await mockGet(page, "/customer/c1", FULL_CUSTOMER);
    await mockGet(page, "/sales-quotations/sq1", QUOTATION);
  });
  await expect(page.getByRole("heading", { name: /عرض سعر بيع SQ-2026-000004/ })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  const printed = sheet(page);
  await expect(printed.getByRole("heading", { name: "عرض سعر", exact: true })).toBeVisible();
  await expect(printed.locator("img")).toHaveAttribute("src", LOGO);
  for (const text of ["عرض سعر — ليس فاتورة ضريبية", "صالح حتى", "20/12/2026", "خصم العرض (5%)", "1,624.50 ج.م",
    "الأسعار سارية حتى تاريخ الصلاحية المذكور", "عرض لشهر ديسمبر", "01001234567"]) {
    await expect(printed, text).toContainText(text);
  }
  // "فاتورة" appears ONLY in the disclaimer that says it is not one; no invoice footer, no stamp.
  const text = await printed.innerText();
  expect(text.replace("ليس فاتورة ضريبية", "")).not.toContain("فاتورة");
  expect(text).not.toContain(SETTINGS.invoiceFooter);
  await expect(printed.locator("[data-print-stamp]")).toHaveCount(0);
});

test("a receipt voucher prints the amount in words, the party and the cash box", async ({ page }) => {
  await openMocked(page, "/receipt-vouchers/rv1", async () => {
    await mockGet(page, "/settings", SETTINGS);
    await mockGet(page, "/currency", [EGP]);
    await mockGet(page, "/customer/c1", FULL_CUSTOMER);
    await mockGet(page, "/receipt-vouchers/rv1", VOUCHER);
  });
  await expect(page.getByRole("heading", { name: /سند قبض RV-2026-000007/ })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  const printed = sheet(page);
  await expect(printed.locator("img")).toHaveAttribute("src", LOGO);
  for (const text of [
    "سند قبض",
    "RV-2026-000007",
    "03/12/2026",
    `استلمنا من: ${CUSTOMER.name}`,
    "1,539.88 ج.م",
    "(فقط ألف وخمسمائة وتسعة وثلاثون جنيه مصري و 88/100 لا غير)",
    "في خزنة / بنك: 1101 — الخزنة الرئيسية",
    "وذلك عن: دفعة من حساب الصيدلية",
    "إيصال 15",
    "الفرع: فرع القاهرة",
    "المحاسب",
    "المُسلِّم",
  ]) {
    await expect(printed, text).toContainText(text);
  }
  await expect(printed).not.toContainText("رصيد");
});

// The other details pages: the "طباعة" button is there (enabled once the document loaded) and the sheet has the
// right title. Minimal answers: the lists those pages load + the document.
const PURCHASE_QUOTATION = {
  ...QUOTATION,
  id: "pq1",
  code: "PQ-2026-000002",
  customerId: undefined,
  customer: undefined,
  supplierId: "s1",
  supplier: { id: "s1", code: SUPPLIER.code, name: SUPPLIER.name },
};
const RETURN_BASE = {
  returnDate: "2026-12-04T00:00:00.000Z",
  status: "POSTED",
  reason: "تالف",
  branchId: "b1",
  branch: BRANCH,
  warehouseId: "w1",
  warehouse: WAREHOUSE,
  subTotal: "180",
  discountPercent: "0",
  discountValue: "0",
  taxPercent: "0",
  taxValue: "0",
  netTotal: "180",
  refundAmount: "0",
  notes: null,
  lines: [LINES[0]],
  ...AUDIT_FIELDS,
};
const SALES_RETURN = {
  ...RETURN_BASE,
  id: "sr1",
  code: "SR-2026-000003",
  customerId: "c1",
  customer: { id: "c1", code: CUSTOMER.code, name: CUSTOMER.name },
  salesInvoiceId: "si1",
  salesInvoice: { id: "si1", code: "SI-2026-000001", invoiceDate: "2026-12-01T00:00:00.000Z", status: "POSTED" },
};
const PURCHASE_RETURN = {
  ...RETURN_BASE,
  id: "pr1",
  code: "PR-2026-000005",
  supplierId: "s1",
  supplier: { id: "s1", code: SUPPLIER.code, name: SUPPLIER.name },
  purchaseInvoiceId: null,
  purchaseInvoice: null,
  lines: [{ ...LINES[0], unitCost: "180", unitPrice: undefined }],
};
const PAYMENT_VOUCHER = {
  ...VOUCHER,
  id: "pv1",
  code: "PV-2026-000002",
  voucherType: "PAYMENT",
  partyType: "ACCOUNT",
  customerId: null,
  customer: null,
  accountId: "acc-5201",
  account: { id: "acc-5201", code: "5201", name: "كهرباء" },
};
const OTHER_PAGES = [
  ["/purchase-invoices/pi1", "/purchase-invoices/pi1", { ...salesInvoice("POSTED"), id: "pi1", code: "PI-2026-000009",
    supplierId: "s1", supplier: { id: "s1", code: SUPPLIER.code, name: SUPPLIER.name }, supplierInvoiceNumber: "NILE-778",
    purchaseReturns: [], salesReturns: undefined }, "فاتورة شراء", "رقم فاتورة المورد"],
  ["/purchase-quotations/pq1", "/purchase-quotations/pq1", PURCHASE_QUOTATION, "عرض سعر شراء", "ليس فاتورة ضريبية"],
  ["/sales-returns/sr1", "/sales-returns/sr1", SALES_RETURN, "مرتجع بيع", "عن الفاتورة SI-2026-000001"],
  ["/purchase-returns/pr1", "/purchase-returns/pr1", PURCHASE_RETURN, "مرتجع شراء", "سبب الإرجاع"],
  ["/payment-vouchers/pv1", "/payment-vouchers/pv1", PAYMENT_VOUCHER, "سند صرف", "صرفنا إلى: كهرباء"],
];

for (const [path, apiPath, record, title, text] of OTHER_PAGES) {
  test(`${title}: the print button and the printed sheet`, async ({ page }) => {
    await openMocked(page, path, async () => {
      await mockDetailsLists(page);
      await mockGet(page, "/settings", SETTINGS);
      await mockGet(page, "/sales-invoices/si1", invoiceWith("POSTED"));
      await mockGet(page, apiPath, record);
    });
    await expect(page.getByRole("button", { name: "طباعة" })).toBeEnabled();
    await page.emulateMedia({ media: "print" });
    await expect(sheet(page).getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(sheet(page)).toContainText(text);
    await expect(sheet(page).locator("img")).toHaveAttribute("src", LOGO);
  });
}

test.describe("not found", () => {
  // GET /sales-invoices/missing answers 404 (the page's not-found state); dev StrictMode asks twice.
  test.use({ allowedConsoleErrors: [/status of 404/] });

  test("no document → the print button is disabled, nothing to print", async ({ page }) => {
    await openMocked(page, "/sales-invoices/missing", async () => {
      await mockDetailsLists(page);
    });
    await expect(page.getByText("فاتورة البيع غير موجودة أو محذوفة")).toBeVisible();
    await expect(page.getByRole("button", { name: "طباعة" })).toBeDisabled();
    await expect(sheet(page)).toHaveCount(0);
  });
});

test("a purchase invoice without cost.view prints no price column (the server hid unitCost)", async ({ page }) => {
  // SALES_USER has no purchase pages: an admin-like user without cost.view is enough here.
  const user = { ...SALES_USER, role: { ...SALES_USER.role, isSuperAdmin: false }, permissions: ["purchase-invoices.view"] };
  const invoice = { ...salesInvoice("POSTED"), id: "pi1", code: "PI-2026-000009", supplierId: "s1",
    supplier: { id: "s1", code: SUPPLIER.code, name: SUPPLIER.name }, purchaseReturns: [], lines: [{ ...LINES[0], unitPrice: undefined }] };
  await openMocked(page, "/purchase-invoices/pi1", async () => {
    await mockDetailsLists(page);
    await mockGet(page, "/settings", SETTINGS);
    await mockGet(page, "/purchase-invoices/pi1", invoice);
  }, user);
  await expect(page.getByRole("button", { name: "طباعة" })).toBeEnabled();
  await page.emulateMedia({ media: "print" });
  // Week 9: «الضريبة %» per line (no taxes table here: this answer has no "taxes").
  await expect(sheet(page).locator("thead th")).toHaveText(["م", "الصنف", "الوحدة", "الكمية", "الخصم", "الضريبة %", "الإجمالي"]);
});

// Week 10 (prompt 101): a POSTED purchase invoice with a POSTED purchase cost of 150 → 2 more columns «نصيب المصاريف» /
// «التكلفة الواصلة للقطعة» (a SERVICE line: empty) + the «مصاريف الشراء» box, never added to the server's net total.
test("a purchase invoice with a landed cost prints its columns and the «مصاريف الشراء» box (cost.view)", async ({ page }) => {
  const purchaseLine = (item, landedCost, landedUnitCost) => {
    const { unitPrice, ...rest } = item;
    return { ...rest, unitCost: unitPrice, landedCost, landedUnitCost };
  };
  const invoice = { ...salesInvoice("POSTED"), id: "pi1", code: "PI-2026-000009", supplierId: "s1",
    supplier: { id: "s1", code: SUPPLIER.code, name: SUPPLIER.name }, purchaseReturns: [], landedCost: "150",
    lines: [
      purchaseLine(LINES[0], "90", "198"),
      purchaseLine(LINES[1], "60", "42"),
      { ...purchaseLine(LINES[2], "0", null), product: { ...LINES[2].product, itemType: "SERVICE" } },
    ] };
  await openMocked(page, "/purchase-invoices/pi1", async () => {
    await mockDetailsLists(page);
    await mockGet(page, "/settings", SETTINGS);
    await mockGet(page, "/purchase-invoices/pi1", invoice);
  });
  await expect(page.getByRole("button", { name: "طباعة" })).toBeEnabled();
  await page.emulateMedia({ media: "print" });
  await expect(sheet(page).locator("thead th")).toHaveText([
    "م", "الصنف", "الوحدة", "الكمية", "السعر", "الخصم", "الضريبة %", "الإجمالي", "نصيب المصاريف", "التكلفة الواصلة للقطعة",
  ]);
  const rows = sheet(page).locator("tbody tr");
  await expect(rows.nth(0).locator("td").nth(8)).toHaveText("90.00");
  await expect(rows.nth(0).locator("td").nth(9)).toHaveText("198.00");
  await expect(rows.nth(2).locator("td").nth(9)).toHaveText("");
  await expect(sheet(page)).toContainText("مصاريف الشراء");
  await expect(sheet(page)).toContainText("150.00");
  await expect(sheet(page)).toContainText("المصاريف دي اتدفعت لجهات تانية، مش للمورد");
});

test("a stock report in print media still shows the company logo (PrintHeader → CompanyPrintBlock)", async ({ page }) => {
  await openMocked(page, "/reports/stock?tab=reorder", async () => {
    await mockGet(page, "/settings", SETTINGS);
    await mockGet(page, "/branch", [BRANCH]);
    await mockGet(page, "/inventory", [WAREHOUSE]);
    await mockGet(page, "/categories", []);
    await mockGet(page, "/reports/reorder", { rows: [], count: 0 });
  });
  await expect(page.getByRole("tab", { name: "حد الطلب" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  const header = page.locator("[data-print-header]");
  await expect(header).toBeVisible();
  await expect(header.locator("img")).toHaveAttribute("src", LOGO);
  await expect(header).toContainText("شركة البحر للتجارة");
  await expect(header).toContainText("الرقم الضريبي: 123-456-789");
});
