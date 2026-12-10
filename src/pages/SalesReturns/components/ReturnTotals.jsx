// The totals of the sales return form (a live preview): the invoice's discount SHARE and tax % (read only, "من
// الفاتورة"), amounts in the invoice's currency, + "المبلغ المردود للعميل" (≥ 0, ≤ the preview net; empty = 0).
// onChange(changes) = ReturnEditor's changeHeader. Week 7 (0.12): the invoice's warehouse is a van's
// (vanWarehouseIds) → an amber note: the refund comes out of the van's custody.
import TotalsBox from "../../../components/documents/TotalsBox";
import Alert from "../../../components/ui/Alert";

const REFUND_HINT = "اتركه 0 لو سيُخصم المرتجع من حساب العميل";

function ReturnTotals({ form, errors, preview, invoice, defaultCurrency, vanWarehouseIds, saving, blocked, onChange }) {
  const fromVan = Boolean(invoice?.warehouseId) && vanWarehouseIds.includes(invoice.warehouseId);
  const refundRow = {
    key: "refund",
    label: "المبلغ المردود للعميل",
    input: {
      value: form.refundAmount,
      onChange: (refundAmount) => onChange({ refundAmount }),
      error: errors.refundAmount,
      disabled: saving || blocked,
      hint: REFUND_HINT,
    },
  };
  const invoiceCurrency = invoice?.currency;
  const currencyCaption =
    invoiceCurrency && invoiceCurrency.id !== defaultCurrency?.id
      ? `المبالغ بعملة الفاتورة: ${invoiceCurrency.name} (${invoiceCurrency.code})`
      : undefined;
  return (
    <>
      {fromVan && (
        <Alert type="warning" className="mb-4">
          المبلغ المردود للعميل هيتسجل على عهدة العربية
        </Alert>
      )}
      <TotalsBox
        subTotal={preview.subTotal}
        discountValue={preview.discountValue}
        discountPercent={invoice?.discountPercent}
        taxValue={preview.taxValue}
        taxPercent={invoice?.taxPercent}
        netTotal={preview.netTotal}
        preview
        ratesNote="من الفاتورة"
        extraRows={[refundRow]}
        currencyCaption={currencyCaption}
      />
    </>
  );
}

export default ReturnTotals;
