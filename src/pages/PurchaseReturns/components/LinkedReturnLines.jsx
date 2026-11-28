// The البنود card's content of a LINKED return, around the lines table (children = <InvoiceReturnLines ... />):
// "اختر فاتورة الشراء" while none is chosen, the invoice's loading / error states, "تم إرجاع كل بنود هذه الفاتورة"
// when nothing is left to return; otherwise an amber note about the invoice's other DRAFT returns (the first one
// posted takes the quantity) + the lines table.
// Usage:
//   <LinkedReturnLines invoiceId={form.purchaseInvoiceId} invoiceLoad={invoiceLoad} invoice={invoice}
//     returnable={returnable} retId={ret?.id}>
//     <InvoiceReturnLines ... />
//   </LinkedReturnLines>
import { Link } from "react-router-dom";
import Alert from "../../../components/ui/Alert";
import Button from "../../../components/ui/Button";
import EmptyState from "../../../components/ui/EmptyState";
import ErrorState from "../../../components/ui/ErrorState";
import LoadingState from "../../../components/ui/LoadingState";

// Other DRAFT returns of the same invoice (not this one): the first one posted takes the quantity.
function OtherDraftsNote({ invoice, retId }) {
  const drafts = (invoice.purchaseReturns ?? []).filter((item) => item.status === "DRAFT" && item.id !== retId);
  if (drafts.length === 0) return null;
  return (
    <Alert type="warning" className="mb-3">
      توجد مرتجعات مسودة أخرى على هذه الفاتورة:{" "}
      {drafts.map((item, index) => (
        <span key={item.id}>
          {index > 0 && "، "}
          <Link to={`/purchase-returns/${item.id}`} dir="ltr" className="font-medium underline">
            {item.code}
          </Link>
        </span>
      ))}{" "}
      — أول مرتجع يُرحَّل يأخذ الكمية
    </Alert>
  );
}

function LinkedReturnLines({ invoiceId, invoiceLoad, invoice, returnable, retId, children }) {
  if (!invoiceId) return <p className="text-sm text-slate-500">اختر فاتورة الشراء لعرض بنودها</p>;
  if (invoiceLoad.loading) return <LoadingState message="جارٍ تحميل بنود الفاتورة..." />;
  if (invoiceLoad.error) return <ErrorState message={invoiceLoad.error} onRetry={invoiceLoad.reload} />;
  if (!invoice || !returnable) return null;
  const anyLeft = returnable.lines.some((line) => Number(line.remainingQuantity) > 0);
  if (!anyLeft) {
    return (
      <EmptyState
        message="تم إرجاع كل بنود هذه الفاتورة بالكامل، لا توجد كميات متاحة للإرجاع"
        action={
          <Button to={`/purchase-invoices/${invoice.id}`} variant="secondary">
            عرض الفاتورة
          </Button>
        }
      />
    );
  }
  return (
    <>
      <OtherDraftsNote invoice={invoice} retId={retId} />
      {children}
    </>
  );
}

export default LinkedReturnLines;
