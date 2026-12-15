// The math of a return LINKED to an invoice (one row per invoice line, the user types a quantity). Used by
// pages/PurchaseReturns (the "من فاتورة شراء" kind: returnForm.js, returnStock.js, InvoiceReturnLines) and
// pages/SalesReturns (always linked: returnForm.js, InvoiceReturnLines). Plain functions, no React, no API calls.
//
// form.quantities = { [invoiceLineId]: { quantity, notes, notesOpen } } (typed text). invoice = GET /<x>-invoices/:id.
// The formulas are the server's (week2flow §9, week3flow §9 "Sales return"); the server computes the real totals.
import { calcDocumentTotals, calcLineTotal, roundHalfUp, toNumber } from "./documentTotals";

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

// The live preview of a linked return: the invoice's discount share + every returned line at ITS invoice line's rate
// (Week 9, decision 6: lines[].taxPercent of GET /<x>-invoices/:id; a line without one = the invoice's header rate,
// what the migration gave every old line). → { subTotal, discountValue, taxValue, netTotal, taxPercent (one rate) |
// null, taxes, lineTotals: { [invoiceLineId]: total | null } } (utils/documentTotals.js calcDocumentTotals).
export function getLinkedPreview(form, invoice) {
  const lineTotals = {};
  const rows = [];
  for (const line of invoice?.lines ?? []) {
    const quantity = rowQuantity(form, line.id);
    const total =
      quantity === null
        ? null
        : calcLineTotal({ quantity: String(quantity), price: String(invoiceUnitCost(line)), discount: "" });
    lineTotals[line.id] = total;
    if (total !== null) rows.push({ lineTotal: total, taxPercent: invoiceLineRate(line, invoice) });
  }
  // The share is taken from the return's own subTotal (the same exact sum calcDocumentTotals makes).
  const { subTotal } = calcDocumentTotals(rows, { discountValue: 0 });
  const discountValue = invoice ? discountShare(subTotal, invoice) : 0;
  return { ...calcDocumentTotals(rows, { discountValue }), lineTotals };
}

// An invoice line's rate (the return line takes it): its own taxPercent, else the invoice's header rate.
export function invoiceLineRate(invoiceLine, invoice) {
  return invoiceLine.taxPercent ?? invoice?.taxPercent ?? 0;
}
