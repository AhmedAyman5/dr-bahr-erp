// What each printed document says (the props of components/print/PrintDocument and PrintVoucher), built from the
// document its details page already loaded. Plain functions: no React, no API.
//
// Usage (a details page):
//   <PrintDocument {...getSalesInvoicePrint(invoice, { party: data.customer })} />
//   <PrintVoucher {...getVoucherPrint(voucher, "RECEIPT", data.defaultCurrency)} />
//   const customer = await loadForPrint(() => getCustomer(id));   // in the page loader: any failure → null
//
// party = the FULL customer / supplier record (GET /customer/:id or /supplier/:id, for phone / address / tax number)
// or null (no permission, deleted, failed): the name / code then come from the document itself.
// A quotation never says "فاتورة" (it is a price offer, not a tax invoice) and never gets the invoice footer.
// Never a cost / profit / balance: those keys are not read here.
import { dayToText } from "./dates";
import { PAYMENT_TYPES, getLabel } from "./labels";

const DRAFT_STAMP = "مسودة — غير معتمدة";
const CANCELLED_STAMP = "ملغاة";
const QUOTATION_DISCLAIMER = "عرض سعر — ليس فاتورة ضريبية";
const QUOTATION_FOOTER = "الأسعار سارية حتى تاريخ الصلاحية المذكور";

// An invoice / return / voucher status → its stamp (POSTED: none).
function getPrintStamp(status) {
  if (status === "DRAFT") return DRAFT_STAMP;
  if (status === "CANCELLED") return CANCELLED_STAMP;
  return null;
}

// A print-only extra (the full party record, the default currency), or null on ANY failure (403, 404, network):
// the print never blocks the page.
export async function loadForPrint(load) {
  try {
    return await load();
  } catch {
    return null;
  }
}

// A customer's address: its address, else the ETA address parts (Week 5: building, street, city, governorate).
function partyAddress(record) {
  if (record?.address) return record.address;
  const parts = [record?.buildingNumber, record?.street, record?.city, record?.governorate].filter(Boolean);
  return parts.join("، ");
}

// { label, name, code, phone, address, taxNumber } of the party box.
function toParty(label, summary, record) {
  return {
    label,
    name: record?.name ?? summary?.name ?? "",
    code: record?.code ?? summary?.code ?? "",
    phone: record?.phone || "",
    address: partyAddress(record),
    taxNumber: record?.taxNumber || "",
  };
}

// The server's totals as they are (Week 9: taxPercent may be null = «متعددة»; taxes = one row per rate).
function totalsOf(doc) {
  const { subTotal, discountValue, discountPercent, taxValue, taxPercent, taxes, netTotal } = doc;
  return { subTotal, discountValue, discountPercent, taxValue, taxPercent, taxes: taxes ?? [], netTotal };
}

// Payment + due date + branch + the quotation it came from (sales and purchase invoices).
function invoiceInfo(invoice) {
  const info = [{ label: "طريقة الدفع", value: getLabel(PAYMENT_TYPES, invoice.paymentType) }];
  if (invoice.paymentType === "CREDIT" && invoice.dueDate) info.push({ label: "تاريخ الاستحقاق", value: dayToText(invoice.dueDate) });
  if (invoice.branch?.name) info.push({ label: "الفرع", value: invoice.branch.name });
  if (invoice.convertedFromQuotation) {
    info.push({ label: "من عرض السعر", value: invoice.convertedFromQuotation.code });
  }
  return info;
}

// POSTED credit invoice: what was paid with it and what was left AT POSTING (the screen's labels).
function paymentTotals(invoice) {
  if (invoice.status !== "POSTED" || invoice.paymentType !== "CREDIT") return [];
  return [
    { label: "المدفوع مع الفاتورة", value: invoice.paidAmount },
    { label: "المتبقي وقت الترحيل", value: invoice.remainingAmount },
  ];
}

function quotationPrint(quotation, title, party, currency) {
  return {
    title,
    disclaimer: QUOTATION_DISCLAIMER,
    code: quotation.code,
    date: quotation.quotationDate,
    extraInfo: quotation.validUntil ? [{ label: "صالح حتى", value: dayToText(quotation.validUntil) }] : [],
    party,
    lines: quotation.lines,
    totals: totalsOf(quotation),
    discountLabel: "خصم العرض",
    currency,
    notes: quotation.notes,
    footer: quotation.validUntil ? QUOTATION_FOOTER : null,
    stamp: null,
  };
}

// Quotations are in the default currency (currency = the default one, for the symbol and the words).
export function getSalesQuotationPrint(quotation, { party, currency }) {
  return quotationPrint(quotation, "عرض سعر", toParty("العميل", quotation.customer, party), currency);
}

export function getPurchaseQuotationPrint(quotation, { party, currency }) {
  return quotationPrint(quotation, "عرض سعر شراء", toParty("المورد", quotation.supplier, party), currency);
}

export function getSalesInvoicePrint(invoice, { party }) {
  return {
    title: "فاتورة بيع",
    code: invoice.code,
    date: invoice.invoiceDate,
    extraInfo: invoiceInfo(invoice),
    party: toParty("العميل", invoice.customer, party),
    lines: invoice.lines,
    totals: totalsOf(invoice),
    discountLabel: "خصم الفاتورة",
    extraTotals: paymentTotals(invoice),
    currency: invoice.currency,
    notes: invoice.notes,
    companyFooter: true,
    stamp: getPrintStamp(invoice.status),
  };
}

// Week 10 (FRONTEND_WEEK10_READ_FIRST 0.7 + PART 4): «مصاريف الشراء» of a purchase invoice (screen + print). Shown
// only on a POSTED / CANCELLED invoice whose header landedCost is not 0 (the key is ABSENT without cost.view: the
// screen and the print ALSO check canViewCost, one check per screen). Never added to the invoice total: the costs
// were paid to others (shipping, customs), the supplier is still owed netTotal.
export const LANDED_TEXTS = {
  total: "مصاريف الشراء",
  share: "نصيب المصاريف",
  unitCost: "التكلفة الواصلة للقطعة",
  unitCostHint: "القطعة من الفاتورة دي كلفتني كام لحد ما دخلت المخزن. البيع بيتحسب بمتوسط المخزن مش بالرقم ده",
  notOwed: "المصاريف دي اتدفعت لجهات تانية، مش للمورد",
};

export function hasLandedCost(invoice) {
  return invoice.status !== "DRAFT" && invoice.landedCost !== undefined && Number(invoice.landedCost) !== 0;
}

// The purchase price is the lines' unitCost (hidden without cost.view: PrintDocument checks it).
// defaultCurrency: the landed cost is in it (stock costs), whatever the invoice's currency.
export function getPurchaseInvoicePrint(invoice, { party, defaultCurrency }) {
  const info = invoiceInfo(invoice);
  if (invoice.supplierInvoiceNumber) {
    info.unshift({ label: "رقم فاتورة المورد", value: invoice.supplierInvoiceNumber });
  }
  return {
    title: "فاتورة شراء",
    code: invoice.code,
    date: invoice.invoiceDate,
    extraInfo: info,
    party: toParty("المورد", invoice.supplier, party),
    lines: invoice.lines,
    priceKey: "unitCost",
    totals: totalsOf(invoice),
    discountLabel: "خصم الفاتورة",
    extraTotals: paymentTotals(invoice),
    currency: invoice.currency,
    notes: invoice.notes,
    stamp: getPrintStamp(invoice.status),
    landed: hasLandedCost(invoice)
      ? { total: invoice.landedCost, symbol: defaultCurrency?.symbol || defaultCurrency?.code || "" }
      : null,
  };
}

function returnInfo(ret) {
  const info = [];
  if (ret.reason) info.push({ label: "سبب الإرجاع", value: ret.reason });
  if (ret.branch?.name) info.push({ label: "الفرع", value: ret.branch.name });
  return info;
}

function refundTotals(label, ret) {
  return Number(ret.refundAmount) > 0 ? [{ label, value: ret.refundAmount }] : [];
}

// currency = the linked invoice's currency (returns store none), else the default one.
export function getSalesReturnPrint(ret, { party, currency }) {
  const invoiceCode = ret.salesInvoice?.code;
  return {
    title: "مرتجع بيع",
    subtitle: invoiceCode ? `عن الفاتورة ${invoiceCode}` : null,
    code: ret.code,
    date: ret.returnDate,
    extraInfo: returnInfo(ret),
    party: toParty("العميل", ret.customer, party),
    lines: ret.lines,
    totals: totalsOf(ret),
    extraTotals: refundTotals("المبلغ المردود للعميل", ret),
    currency,
    notes: ret.notes,
    stamp: getPrintStamp(ret.status),
  };
}

export function getPurchaseReturnPrint(ret, { party, currency }) {
  const invoiceCode = ret.purchaseInvoice?.code;
  return {
    title: "مرتجع شراء",
    subtitle: invoiceCode ? `عن الفاتورة ${invoiceCode}` : null,
    code: ret.code,
    date: ret.returnDate,
    extraInfo: returnInfo(ret),
    party: toParty("المورد", ret.supplier, party),
    lines: ret.lines,
    priceKey: "unitCost",
    totals: totalsOf(ret),
    extraTotals: refundTotals("المبلغ المسترد", ret),
    currency,
    notes: ret.notes,
    stamp: getPrintStamp(ret.status),
  };
}

// The voucher's party as the screen shows it: its customer / supplier / account, or (Week 7) its employee
// ({ id, fullName } → the name, no code).
function voucherParty(voucher) {
  if (voucher.partyType === "CUSTOMER") return voucher.customer;
  if (voucher.partyType === "SUPPLIER") return voucher.supplier;
  if (voucher.partyType === "EMPLOYEE") return voucher.employee ? { name: voucher.employee.fullName, code: "" } : null;
  return voucher.account;
}

// type = "RECEIPT" | "PAYMENT"; currency = the default currency (vouchers are in it only).
// Signatures: receipt = المحاسب (received the money) / المُسلِّم (who paid it); payment = المستلم / المحاسب.
export function getVoucherPrint(voucher, type, currency) {
  const receipt = type === "RECEIPT";
  const party = voucherParty(voucher);
  const cash = voucher.cashAccount;
  return {
    title: receipt ? "سند قبض" : "سند صرف",
    code: voucher.code,
    date: voucher.voucherDate,
    partyLabel: receipt ? "استلمنا من" : "صرفنا إلى",
    partyName: party?.name ?? "",
    partyCode: party?.code ?? "",
    amount: voucher.amount,
    currency,
    cashLabel: receipt ? "في خزنة / بنك" : "من خزنة / بنك",
    cashName: cash ? `${cash.code} — ${cash.name}` : "",
    notes: voucher.notes,
    reference: voucher.reference,
    branchName: voucher.branch?.name,
    stamp: getPrintStamp(voucher.status),
    signatures: receipt ? ["المحاسب", "المُسلِّم"] : ["المستلم", "المحاسب"],
  };
}
