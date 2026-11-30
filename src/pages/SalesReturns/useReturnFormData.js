// What the sales return form (components/ReturnEditor) loads while it is filled in:
// - the chosen invoice + what is left to return (GET /sales-invoices/:id + /returnable), loaded again whenever the
//   invoice changes. blocked = that invoice can't be used (deleted, or no longer POSTED).
// - picker: a NEW return without ?invoice chooses its invoice from the newest 100 POSTED sales invoices (of one
//   customer when the picker's customer is chosen). A locked invoice (edit, ?invoice=<id>) needs no picker.
// No stock load: the goods come IN, there is nothing to check.
//
// Usage:
//   const { invoiceLoad, invoice, returnable, invoiceMissing, blocked, picker } = useReturnFormData(form, invoiceLocked);
//   invoiceLoad.refresh();   // the invoice changed meanwhile (a save error): load it again
import useLoadData from "../../hooks/useLoadData";
import { isNotFoundError } from "../../utils/errors";
import { getPostedInvoices, getReturnable, getSalesInvoice } from "./salesReturnsApi";

// The invoice + what is left to return, or { missing: true } (deleted / unknown id), or null (none chosen).
async function loadInvoiceData(invoiceId) {
  if (!invoiceId) return null;
  try {
    const [invoice, returnable] = await Promise.all([getSalesInvoice(invoiceId), getReturnable(invoiceId)]);
    return { invoice, returnable };
  } catch (err) {
    if (isNotFoundError(err)) return { missing: true };
    throw err;
  }
}

function useReturnFormData(form, invoiceLocked) {
  const invoiceLoad = useLoadData(() => loadInvoiceData(form.salesInvoiceId), [form.salesInvoiceId]);
  const invoiceData = invoiceLoad.loading ? null : invoiceLoad.data;
  const invoice = invoiceData?.invoice ?? null;
  const returnable = invoiceData?.returnable ?? null;
  const invoiceMissing = Boolean(invoiceData?.missing);
  const blocked = invoiceMissing || (Boolean(invoice) && invoice.status !== "POSTED");

  // The invoice picker (new return without ?invoice): the newest 100 POSTED invoices, of one customer when chosen.
  const pickerOn = !invoiceLocked;
  const pickerLoad = useLoadData(() => (pickerOn ? getPostedInvoices(form.filterCustomerId) : []), [
    pickerOn ? "on" : "off",
    form.filterCustomerId,
  ]);
  const picker = {
    invoices: pickerOn && !pickerLoad.loading ? (pickerLoad.data ?? []) : [],
    loading: pickerOn && pickerLoad.loading,
    error: pickerOn && pickerLoad.error,
  };

  return { invoiceLoad, invoice, returnable, invoiceMissing, blocked, picker };
}

export default useReturnFormData;
