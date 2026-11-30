// The math of a return LINKED to an invoice (one row per invoice line, the user types a quantity). Used by
// pages/PurchaseReturns (the "من فاتورة شراء" kind: returnForm.js, returnStock.js, InvoiceReturnLines) and
// pages/SalesReturns (always linked: returnForm.js, InvoiceReturnLines). Plain functions, no React, no API calls.
//
// form.quantities = { [invoiceLineId]: { quantity, notes, notesOpen } } (typed text). invoice = GET /<x>-invoices/:id.
// The formulas are the server's (week2flow §9, week3flow §9 "Sales return"); the server computes the real totals.
import { calcLineTotal, roundHalfUp, toNumber } from "./documentTotals";

function isBlank(text) {
  return String(text ?? "").trim() === "";
}

// The saved lines of a linked return → { [invoiceLineId]: { quantity, notes, notesOpen } }. Two saved lines on the
// same invoice line (possible through the API) are added together: the form has one row per invoice line.
// lineIdField: "purchaseInvoiceLineId" (purchase returns) | "salesInvoiceLineId" (sales returns).
export function quantitiesFromLines(lines, lineIdField) {
  const quantities = {};
  for (const line of lines) {
    const id = line[lineIdField];
    if (!id) continue;
    const old = quantities[id];
    const quantity = old ? roundHalfUp(Number(old.quantity) + Number(line.quantity), 4) : Number(line.quantity);
    const notes = old?.notes || line.notes || "";
    quantities[id] = { quantity: String(quantity), notes, notesOpen: Boolean(notes) };
  }
  return quantities;
}

// The return price of one invoice line: its total after the LINE discount / its quantity, 4 decimals
// (the server: round4(lineTotal / quantity)).
export function invoiceUnitCost(invoiceLine) {
  const quantity = Number(invoiceLine.quantity);
  return quantity > 0 ? roundHalfUp(Number(invoiceLine.lineTotal) / quantity, 4) : 0;
}

// The typed quantity of a row as a number (> 0), or null (empty / not a number).
export function rowQuantity(form, lineId) {
  const quantity = toNumber(form.quantities[lineId]?.quantity);
  return quantity !== null && quantity > 0 ? quantity : null;
}

// The invoice line ids, in order, whose row has a quantity: the lines that are SENT. The server's "lines.N" is
// sentLineIds(...)[N].
export function sentLineIds(form, invoice) {
  return (invoice?.lines ?? [])
    .map((line) => line.id)
    .filter((lineId) => !isBlank(form.quantities[lineId]?.quantity));
}

// The invoice's discount as a SHARE of this return (the server: round2(subTotal × invoice discountValue /
// invoice subTotal), 0 when the invoice subTotal is 0).
export function discountShare(subTotal, invoice) {
  const invoiceSubTotal = Number(invoice.subTotal);
  if (!(invoiceSubTotal > 0)) return 0;
  return roundHalfUp((subTotal * Number(invoice.discountValue)) / invoiceSubTotal, 2);
}

// The live preview of a linked return: the invoice's discount share + the invoice's tax %.
// → { subTotal, discountValue, taxValue, netTotal, lineTotals: { [invoiceLineId]: total | null } }.
export function getLinkedPreview(form, invoice) {
  const lineTotals = {};
  let sum = 0;
  for (const line of invoice?.lines ?? []) {
    const quantity = rowQuantity(form, line.id);
    const total =
      quantity === null
        ? null
        : calcLineTotal({ quantity: String(quantity), price: String(invoiceUnitCost(line)), discount: "" });
    lineTotals[line.id] = total;
    if (total !== null) sum += total;
  }
  const subTotal = roundHalfUp(sum, 2);
  if (!invoice) return { subTotal, discountValue: 0, taxValue: 0, netTotal: subTotal, lineTotals };
  const discountValue = discountShare(subTotal, invoice);
  const taxValue = roundHalfUp(((subTotal - discountValue) * Number(invoice.taxPercent)) / 100, 2);
  const netTotal = roundHalfUp(subTotal - discountValue + taxValue, 2);
  return { subTotal, discountValue, taxValue, netTotal, lineTotals };
}
