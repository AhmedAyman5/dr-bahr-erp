// Week 9 (Prompt 91), mocked (no backend): a tax rate per document LINE on the screens.
// - a form: no header tax box, «الضريبة %» per line filled from the product (editable, «معفي» at 0), the preview
//   «الضريبة (متعددة)» + the taxes table, the body = lines[].taxPercent and NO header taxPercent (create + PATCH);
// - an old draft keeps its lines' stored rates; the server's VALIDATION_FAILED lines.N.taxPercent → under the cell;
// - a sales return: the invoice lines' rates read only, the preview per rate;
// - details + print: the «الضريبة %» column and the taxes table from the ANSWER (nothing computed there).
// The numbers are week9flow's (SI-8 / SR-3) and a small 830 quotation (180 @14 + 650 @0, 5 % off).
import { test, expect, API_URL } from "./helpers";
import { CORS, mockGet, openMocked } from "./permission-fixtures";
import {
  AUDIT_FIELDS,
  BRANCH,
  CUSTOMER,
  EGP,
  PRODUCT,
  SUPPLIER,
  WAREHOUSE,
  mockDetailsLists,
  purchaseInvoice,
  salesInvoice,
} from "./fake-records";

test.use({ allowedConsoleErrors: [/status of (400|404)/] });

const LINE_TAX_ERROR = "نسبة الضريبة في السطر لازم تكون من 0 لـ 100 (رقمين عشريين بالكتير)";
const PIECE = { id: "unit1", name: "قطعة" };

function product(id, name, taxPercent, wholesalePrice) {
  return { ...PRODUCT, id, code: `PRD-${id}`, name, taxPercent, wholesalePrice, retailPrice: wholesalePrice };
}
const BRUSH = product("p14", "فرشة", "14", "180");
const PASTE = product("p15", "معجون نعناع", "14", "35");
const ELECTRIC = product("p0", "فرشة كهربائية", "0", "650");
const FEE = { ...product("p9", "أجرة صيانة", "14", "150"), itemType: "SERVICE" };

function unitsOf(item) {
  return [
    { id: null, productId: item.id, itemUnitId: PIECE.id, itemUnit: PIECE, factor: "1", isPrimary: true, barcode: null, retailPrice: item.retailPrice },
  ];
}

// A saved line of a sales document (GET :id).
function savedLine(id, item, quantity, unitPrice, lineTotal, taxPercent) {
  return {
    id,
    productId: item.id,
    product: { id: item.id, code: item.code, name: item.name, itemType: item.itemType },
    itemUnitId: PIECE.id,
    itemUnit: PIECE,
    unitFactor: "1",
    quantity,
    baseQuantity: quantity,
    unitPrice,
    discountPercent: null,
    discountValue: null,
    lineTotal,
    taxPercent,
    notes: null,
  };
}

const tax = (taxPercent, taxableAmount, taxValue) => ({ taxPercent, taxableAmount, taxValue });

// SI-8 of week9flow: 1,120 / 56 / 42.56 / 1,106.56, header null, taxes 760.00 @0 + 304.00 @14.
const SI8 = {
  ...salesInvoice("POSTED"),
  id: "si8",
  code: "SI-2026-000008",
  subTotal: "1120",
  discountPercent: "5",
  discountValue: "56",
  taxPercent: null,
  taxValue: "42.56",
  netTotal: "1106.56",
  paidAmount: "0",
  remainingAmount: "1106.56",
  convertedFromQuotation: null,
  salesReturns: [],
  lines: [
    savedLine("il1", BRUSH, "1", "180", "180", "14"),
    savedLine("il2", PASTE, "4", "35", "140", "14"),
    savedLine("il3", ELECTRIC, "1", "650", "650", "0"),
    savedLine("il4", FEE, "1", "150", "150", "0"),
  ],
  taxes: [tax("0", "760.00", "0.00"), tax("14", "304.00", "42.56")],
};

// Records the bodies of one method on one path; answers with answer(body, index) → { status, json }.
async function captureWrites(page, method, pathname, answer) {
  const bodies = [];
  await page.route(
    (url) => url.origin === API_URL && url.pathname === pathname,
    async (route) => {
      if (route.request().method() !== method) return route.fallback();
      const body = route.request().postDataJSON();
      bodies.push(body);
      const { status, json } = answer(body, bodies.length - 1);
      return route.fulfill({ status, headers: CORS, json });
    },
  );
  return bodies;
}

async function pickProduct(page, n, item) {
  await page.getByRole("combobox", { name: `الصنف — البند ${n}` }).fill(item.name);
  await page.getByRole("listbox").getByRole("option", { name: new RegExp(item.name) }).first().click();
}

test("sales quotation: rates from the products, «معفي», «متعددة» + the taxes table, the create body; details from the answer", async ({
  page,
}) => {
  const saved = {
    id: "sq9",
    code: "SQ-2026-000009",
    quotationDate: "2026-12-07T00:00:00.000Z",
    validUntil: null,
    status: "DRAFT",
    customerId: "c1",
    customer: { id: "c1", code: CUSTOMER.code, name: CUSTOMER.name },
    branchId: "b1",
    branch: BRANCH,
    warehouseId: null,
    warehouse: null,
    subTotal: "830",
    discountPercent: "5",
    discountValue: "41.5",
    taxPercent: null,
    taxValue: "23.94",
    netTotal: "812.44",
    isExpired: false,
    notes: null,
    convertedToInvoiceId: null,
    lines: [savedLine("q1", BRUSH, "1", "180", "180", "14"), savedLine("q2", ELECTRIC, "1", "650", "650", "0")],
    taxes: [tax("0", "617.50", "0.00"), tax("14", "171.00", "23.94")],
    ...AUDIT_FIELDS,
  };
  let bodies;
  await openMocked(page, "/sales-quotations/new", async () => {
    await mockGet(page, "/customer", [CUSTOMER]);
    await mockGet(page, "/branch", [BRANCH]);
    await mockGet(page, "/inventory", [WAREHOUSE]);
    await mockGet(page, "/currency", [EGP]);
    await mockGet(page, "/products", [BRUSH, ELECTRIC]);
    await mockGet(page, `/products/${BRUSH.id}/units`, unitsOf(BRUSH));
    await mockGet(page, `/products/${ELECTRIC.id}/units`, unitsOf(ELECTRIC));
    await mockGet(page, "/customer/c1", CUSTOMER);
    await mockGet(page, "/sales-quotations/sq9", saved);
    bodies = await captureWrites(page, "POST", "/sales-quotations", () => ({
      status: 201,
      json: { message: "Sales quotation created successfully", data: saved },
    }));
  });
  await expect(page.getByRole("heading", { name: "عرض سعر بيع جديد" })).toBeVisible();
  // No header tax box any more.
  await expect(page.getByLabel("نسبة الضريبة %")).toHaveCount(0);

  await page.getByRole("combobox", { name: "العميل" }).fill(CUSTOMER.name);
  await page.getByRole("listbox").getByRole("option", { name: new RegExp(CUSTOMER.name) }).click();
  await page.getByLabel("الفرع").selectOption(BRANCH.id);

  // Each line takes its product's rate when the product is picked.
  await pickProduct(page, 1, BRUSH);
  await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("14");
  await page.getByLabel("الكمية — البند 1").fill("1");
  await page.getByLabel("سعر البيع — البند 1").fill("180");
  await page.getByRole("button", { name: "إضافة بند" }).click();
  await pickProduct(page, 2, ELECTRIC);
  await expect(page.getByLabel("الضريبة % — البند 2")).toHaveValue("0");
  await expect(page.getByText("معفي", { exact: true })).toBeVisible();
  await page.getByLabel("الكمية — البند 2").fill("1");
  await page.getByLabel("سعر البيع — البند 2").fill("650");
  await page.getByLabel("نسبة الخصم %").fill("5");

  // The preview: 830 − 41.50 = 788.50; 0 %: 788.50 × 650 / 830 = 617.50; 14 %: the rest 171.00 → 23.94 → 812.44.
  const totals = page.getByRole("group", { name: "الإجماليات" });
  await expect(totals).toContainText(/الإجمالي\s*830.00/);
  await expect(totals).toContainText("41.50");
  await expect(totals).toContainText(/الضريبة \(متعددة\)\s*23.94/);
  await expect(totals).toContainText(/الصافي\s*812.44/);
  const taxesTable = totals.getByRole("table", { name: "الضريبة حسب النسبة" });
  await expect(taxesTable.locator("thead")).toContainText("النسبة");
  await expect(taxesTable.locator("thead")).toContainText("الخاضع للضريبة");
  await expect(taxesTable.locator("thead")).toContainText("قيمة الضريبة");
  await expect(taxesTable.locator("tbody tr")).toHaveCount(2);
  await expect(taxesTable.locator("tbody tr").nth(0)).toContainText(/معفي \(0%\)\s*617.50\s*0.00/);
  await expect(taxesTable.locator("tbody tr").nth(1)).toContainText(/14%\s*171.00\s*23.94/);

  // A rate out of range → the line's error, nothing sent; a changed product refills the rate.
  await page.getByLabel("الضريبة % — البند 1").fill("100.5");
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page.getByText(LINE_TAX_ERROR)).toBeVisible();
  await expect(page.getByLabel("الضريبة % — البند 1")).toHaveAttribute("aria-invalid", "true");
  expect(bodies).toHaveLength(0);
  await page.getByLabel("الضريبة % — البند 1").fill("14");

  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page).toHaveURL(/\/sales-quotations\/sq9$/);
  expect(bodies).toHaveLength(1);
  const [body] = bodies;
  expect(body).not.toHaveProperty("taxPercent");
  expect(body.lines.map((line) => line.taxPercent)).toEqual([14, 0]);
  expect(body.lines[0]).toMatchObject({ productId: BRUSH.id, quantity: 1, unitPrice: 180, taxPercent: 14 });

  // Details: the server's taxes / taxValue, a «الضريبة %» column per line.
  const detailsTotals = page.getByRole("group", { name: "الإجماليات" });
  await expect(detailsTotals).toContainText(/الضريبة \(متعددة\)\s*23.94/);
  await expect(detailsTotals).not.toContainText("معاينة");
  const detailsTaxes = detailsTotals.getByRole("table", { name: "الضريبة حسب النسبة" });
  await expect(detailsTaxes.locator("tbody tr").nth(0)).toContainText(/معفي \(0%\)\s*617.50\s*0.00/);
  await expect(detailsTaxes.locator("tbody tr").nth(1)).toContainText(/14%\s*171.00\s*23.94/);
  const linesTable = page.locator("main table:visible").first();
  await expect(linesTable.locator("thead")).toContainText("الضريبة %");
  await expect(linesTable.locator("tbody tr").nth(0)).toContainText("14");
  await expect(linesTable.locator("tbody tr").nth(1)).toContainText("معفي");
});

test("purchase invoice edit: an old draft keeps its line's rate; PATCH = lines[].taxPercent, no header; the server's line error under the cell", async ({
  page,
}) => {
  const line = {
    id: "pl1",
    productId: PRODUCT.id,
    product: { id: PRODUCT.id, code: PRODUCT.code, name: PRODUCT.name, itemType: "STOCK", hasExpiryDate: false },
    itemUnitId: PIECE.id,
    itemUnit: PIECE,
    unitFactor: "1",
    quantity: "2",
    baseQuantity: "2",
    unitCost: "50",
    discountPercent: null,
    discountValue: null,
    lineTotal: "100",
    taxPercent: "5",
    batchNumber: null,
    expiryDate: null,
    notes: null,
  };
  const draft = {
    ...purchaseInvoice("DRAFT"),
    subTotal: "100",
    discountPercent: "0",
    discountValue: "0",
    taxPercent: "5",
    taxValue: "5",
    netTotal: "105",
    paidAmount: "0",
    remainingAmount: "105",
    lines: [line],
    taxes: [tax("5", "100.00", "5.00")],
  };
  let bodies;
  await openMocked(page, "/purchase-invoices/pi1/edit", async () => {
    await mockGet(page, "/supplier", [SUPPLIER]);
    await mockGet(page, "/branch", [BRANCH]);
    await mockGet(page, "/inventory", [WAREHOUSE]);
    await mockGet(page, "/currency", [EGP]);
    await mockGet(page, "/products", [{ ...PRODUCT, taxPercent: "14" }]);
    await mockGet(page, `/products/${PRODUCT.id}/units`, unitsOf(PRODUCT));
    await mockGet(page, "/supplier/s1", SUPPLIER);
    await mockGet(page, "/purchase-invoices/pi1", draft);
    bodies = await captureWrites(page, "PATCH", "/purchase-invoices/pi1", (body, index) =>
      index === 0
        ? {
            status: 400,
            json: {
              statusCode: 400,
              message: ["lines.0.taxPercent must not be greater than 100"],
              error: "Bad Request",
              code: "VALIDATION_FAILED",
              field: "lines.0.taxPercent",
            },
          }
        : { status: 200, json: { message: "Purchase invoice updated successfully", data: draft } },
    );
  });
  await expect(page.getByRole("heading", { name: /تعديل فاتورة الشراء/ })).toBeVisible();
  // The stored rate (5), not the product's (14); no header box.
  await expect(page.getByLabel("الضريبة % — البند 1")).toHaveValue("5");
  await expect(page.getByLabel("نسبة الضريبة %")).toHaveCount(0);
  await expect(page.getByRole("group", { name: "الإجماليات" })).toContainText(/الضريبة \(5%\)\s*5.00/);

  await page.getByLabel("الكمية — البند 1").fill("3");
  await page.getByRole("button", { name: "حفظ" }).click();
  // The server's VALIDATION_FAILED on lines.0.taxPercent → the Arabic text, the cell marked.
  await expect(page.getByText(LINE_TAX_ERROR).first()).toBeVisible();
  await expect(page.getByLabel("الضريبة % — البند 1")).toHaveAttribute("aria-invalid", "true");

  await page.getByRole("button", { name: "حفظ" }).click();
  await expect(page).toHaveURL(/\/purchase-invoices\/pi1$/);
  expect(bodies).toHaveLength(2);
  for (const body of bodies) {
    expect(body).not.toHaveProperty("taxPercent");
    expect(body.lines).toEqual([{ productId: PRODUCT.id, itemUnitId: PIECE.id, quantity: 3, unitCost: 50, taxPercent: 5 }]);
  }
});

test("sales return: each line shows its invoice line's rate read only; the preview per rate (SR-3: 693.31)", async ({ page }) => {
  await openMocked(page, "/sales-returns/new?invoice=si8", async () => {
    await mockGet(page, "/customer", [CUSTOMER]);
    await mockGet(page, "/currency", [EGP]);
    await mockGet(page, "/products", [BRUSH, PASTE, ELECTRIC, FEE]);
    await mockGet(page, "/sales-invoices", { items: [SI8], meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 } });
    await mockGet(page, "/sales-invoices/si8", SI8);
    await mockGet(page, "/sales-invoices/si8/returnable", {
      lines: SI8.lines.map((item) => ({ lineId: item.id, quantity: item.quantity, returnedQuantity: "0", remainingQuantity: item.quantity })),
    });
  });
  await expect(page.getByLabel("كمية المرتجع — البند 2")).toBeVisible();
  const rates = page.getByTestId("return-line-rate");
  await expect(rates).toHaveText(["14", "14", "معفي", "معفي"]);
  await expect(rates.locator("input")).toHaveCount(0);
  await expect(page.getByLabel(/^الضريبة % — البند/)).toHaveCount(0);

  await page.getByLabel("كمية المرتجع — البند 2").fill("2");
  await page.getByLabel("كمية المرتجع — البند 3").fill("1");
  // 70 @14 + 650 @0 = 720; share 720 × 56 / 1,120 = 36 → 684; 0 %: 617.50; 14 %: 66.50 → 9.31 → 693.31.
  const totals = page.getByRole("group", { name: "الإجماليات" });
  await expect(totals).toContainText(/الإجمالي\s*720.00/);
  await expect(totals).toContainText(/من الفاتورة\s*36.00/);
  await expect(totals).toContainText(/الضريبة \(متعددة\)\s*من الفاتورة\s*9.31/);
  await expect(totals).toContainText(/الصافي\s*693.31/);
  const taxesTable = totals.getByRole("table", { name: "الضريبة حسب النسبة" });
  await expect(taxesTable.locator("tbody tr").nth(0)).toContainText(/معفي \(0%\)\s*617.50\s*0.00/);
  await expect(taxesTable.locator("tbody tr").nth(1)).toContainText(/14%\s*66.50\s*9.31/);

  // Returning the 14 % line alone → one rate: «الضريبة (14%)».
  await page.getByLabel("كمية المرتجع — البند 3").fill("");
  await expect(totals).toContainText(/الضريبة \(14%\)\s*من الفاتورة\s*9.31/);
  await expect(taxesTable.locator("tbody tr")).toHaveCount(1);
});

test("sales invoice details + print: the «الضريبة %» column, «الضريبة (متعددة)» and the answer's taxes table", async ({ page }) => {
  await openMocked(page, "/sales-invoices/si8", async () => {
    await mockDetailsLists(page);
    await mockGet(page, "/products", [BRUSH, PASTE, ELECTRIC, FEE]);
    await mockGet(page, "/sales-invoices/si8", SI8);
  });
  await expect(page.getByRole("heading", { name: /فاتورة بيع SI-2026-000008/ })).toBeVisible();
  const totals = page.getByRole("group", { name: "الإجماليات" });
  await expect(totals).toContainText(/الضريبة \(متعددة\)\s*42.56/);
  await expect(totals).toContainText(/الصافي\s*1,106.56/);
  const taxesTable = totals.getByRole("table", { name: "الضريبة حسب النسبة" });
  await expect(taxesTable.locator("tbody tr").nth(0)).toContainText(/معفي \(0%\)\s*760.00\s*0.00/);
  await expect(taxesTable.locator("tbody tr").nth(1)).toContainText(/14%\s*304.00\s*42.56/);
  const linesTable = page.locator("main table:visible").first();
  await expect(linesTable.locator("thead")).toContainText("الضريبة %");

  await page.emulateMedia({ media: "print" });
  const printed = page.locator("[data-print-sheet]");
  await expect(printed).toBeVisible();
  await expect(printed.locator("thead").first()).toContainText("الضريبة %");
  const printedRows = printed.locator("table").first().locator("tbody tr");
  await expect(printedRows).toHaveCount(4);
  await expect(printedRows.nth(0)).toContainText("14");
  await expect(printedRows.nth(2)).toContainText("معفي");
  await expect(printed).toContainText("الضريبة (متعددة)");
  const printedTaxes = printed.getByRole("table", { name: "الضريبة حسب النسبة" });
  for (const header of ["النسبة", "الخاضع للضريبة", "قيمة الضريبة"]) await expect(printedTaxes).toContainText(header);
  await expect(printedTaxes.locator("tbody tr").nth(0)).toContainText(/معفي \(0%\)\s*760.00 ج.م\s*0.00 ج.م/);
  await expect(printedTaxes.locator("tbody tr").nth(1)).toContainText(/14%\s*304.00 ج.م\s*42.56 ج.م/);
  await expect(printed).toContainText("1,106.56 ج.م");
});
