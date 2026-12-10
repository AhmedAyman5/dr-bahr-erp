// The amber warnings on a DRAFT purchase invoice's details (like SalesInvoices/components/CreditLimitAlert):
// the lines without a required expiry date (+ a link to the edit page; ترحيل is disabled by invoiceActions.js) and a
// supplier bill number already used by another invoice of the same supplier (a warning only).
// Usage: <InvoiceDraftWarnings invoice={invoice} missingExpiry={[1, 3]} duplicate={data.duplicate} />
import Alert from "../../../components/ui/Alert";
import PageLink from "../../../components/ui/PageLink";

function InvoiceDraftWarnings({ invoice, missingExpiry, duplicate }) {
  return (
    <>
      {missingExpiry.length > 0 && (
        <Alert type="warning" className="mb-4">
          أدخل تاريخ الصلاحية للبنود: {missingExpiry.join("، ")} قبل الترحيل.{" "}
          <PageLink to={`/purchase-invoices/${invoice.id}/edit`} className="font-medium underline" fallback={null}>
            تعديل الفاتورة
          </PageLink>
        </Alert>
      )}
      {duplicate && (
        <Alert type="warning" className="mb-4">
          هذا الرقم مسجل بالفعل في الفاتورة <span dir="ltr">{duplicate.code}</span> لنفس المورد — تأكد قبل الترحيل
          حتى لا تُضاف الكميات مرتين.
        </Alert>
      )}
    </>
  );
}

export default InvoiceDraftWarnings;
