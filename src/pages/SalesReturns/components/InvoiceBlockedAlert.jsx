// The amber alert of a sales return whose invoice can't be used (deleted, or no longer POSTED). ReturnEditor shows it
// when useReturnFormData says `blocked` (حفظ is disabled then).
// - edit: the saved draft can only be deleted (INVOICE_NOT_POSTED);
// - new (the invoice from ?invoice=<id> or the picker): why + "عرض الفاتورة".
import Alert from "../../../components/ui/Alert";
import PageLink from "../../../components/ui/PageLink";
import { DOCUMENT_STATUSES, getLabel } from "../../../utils/labels";
import { INVOICE_NOT_POSTED } from "../returnForm";

function InvoiceBlockedAlert({ isEdit, invoiceId, invoice, invoiceMissing }) {
  if (isEdit) {
    return (
      <Alert type="warning" className="mb-4">
        {INVOICE_NOT_POSTED}
      </Alert>
    );
  }
  const invoiceLink = (
    <PageLink to={`/sales-invoices/${invoiceId}`} className="ms-1 font-medium underline" fallback={null}>
      عرض الفاتورة
    </PageLink>
  );
  return (
    <Alert type="warning" className="mb-4">
      {invoiceMissing ? (
        "فاتورة البيع غير موجودة أو محذوفة"
      ) : (
        <>
          لا يمكن عمل مرتجع من فاتورة البيع <span dir="ltr">{invoice.code}</span> لأن حالتها «
          {getLabel(DOCUMENT_STATUSES, invoice.status)}»؛ المرتجع يكون من فاتورة بيع مُرحّلة فقط.
          {invoiceLink}
        </>
      )}
    </Alert>
  );
}

export default InvoiceBlockedAlert;
