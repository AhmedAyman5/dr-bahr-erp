// The totals of the sales return form (a live preview): the invoice's discount SHARE and tax % (read only, "من
// الفاتورة"), amounts in the invoice's currency, + "المبلغ المردود للعميل" (≥ 0, ≤ the preview net; empty = 0).
// onChange(changes) = ReturnEditor's changeHeader.
import TotalsBox from "../../../components/documents/TotalsBox";

const REFUND_HINT = "اتركه 0 لو سيُخصم المرتجع من حساب العميل";

function ReturnTotals({ form, errors, preview, invoice, defaultCurrency, saving, blocked, onChange }) {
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
  );
}

export default ReturnTotals;
