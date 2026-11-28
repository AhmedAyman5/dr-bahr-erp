// The duplicate supplier bill check of the invoice form (a warning only: it never blocks saving).
// On leaving رقم فاتورة المورد (or choosing the supplier) the server is asked whether this supplier already has an
// invoice with this number (?supplierId=&search=, then an EXACT match: invoiceForm.findDuplicateInvoice). Every answer
// is kept per supplier + number, so the warning shows whenever the current pair was found before. A failed check
// shows nothing.
//
// Usage (components/InvoiceEditor):
//   const bill = useDuplicateBill(form, invoice?.id);
//   bill.duplicate                   // the other invoice for the CURRENT supplier + number, or null
//   bill.checkIfNew(nextForm);       // blur / supplier change: asks unless this pair was asked before
//   if (bill.isUnchecked(form)) {    // saving a pair never asked (Enter in the field):
//     const found = await bill.check(form); // → the other invoice or null
//   }
import { useState } from "react";
import { searchSupplierInvoices } from "./purchaseInvoicesApi";
import { findDuplicateInvoice } from "./invoiceForm";

// The pair the check looks at, e.g. "s1|nile-778" ("" when one of them is empty).
function billKey(form) {
  const number = form.supplierInvoiceNumber.trim().toLowerCase();
  return form.supplierId && number ? `${form.supplierId}|${number}` : "";
}

function useDuplicateBill(form, invoiceId) {
  // { [billKey]: the other invoice or null }
  const [billChecks, setBillChecks] = useState({});
  const duplicate = billChecks[billKey(form)] ?? null;

  // Asks the server for the supplier's invoices with this number (exact match kept). Answer stored by key.
  async function check(nextForm) {
    const key = billKey(nextForm);
    if (!key) return null;
    try {
      const invoices = await searchSupplierInvoices(nextForm.supplierId, nextForm.supplierInvoiceNumber.trim());
      const found = findDuplicateInvoice(invoices, nextForm.supplierInvoiceNumber, invoiceId);
      setBillChecks((old) => ({ ...old, [key]: found }));
      return found;
    } catch {
      return null;
    }
  }

  // A pair (supplier + number) that was never asked.
  function isUnchecked(nextForm) {
    const key = billKey(nextForm);
    return Boolean(key) && !(key in billChecks);
  }

  function checkIfNew(nextForm) {
    if (isUnchecked(nextForm)) check(nextForm);
  }

  return { duplicate, check, checkIfNew, isUnchecked };
}

export default useDuplicateBill;
