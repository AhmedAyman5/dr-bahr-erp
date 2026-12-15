// The totals of the sales return form (a live preview): the invoice's discount SHARE and every line at its invoice
// line's rate (Week 9: read only, "من الفاتورة"; «الضريبة» = one rate or «متعددة» + the taxes table), amounts in the
// invoice's currency, + "المبلغ المردود للعميل" (≥ 0, ≤ the preview net; empty = 0).
// onChange(changes) = ReturnEditor's changeHeader. Week 7 (0.12): the invoice's warehouse is a van's
// (vanWarehouseIds) → an amber note: the refund comes out of the van's custody. Week 8 (0.8): a DAMAGED return's
// refund always comes from the branch's cash box (also for a van's sale): its own note instead, when a refund is typed.
import TotalsBox from "../../../components/documents/TotalsBox";
import Alert from "../../../components/ui/Alert";
import { DAMAGED_REFUND_HINT } from "../returnForm";

const REFUND_HINT = "اتركه 0 لو سيُخصم المرتجع من حساب العميل";

function ReturnTotals({ form, errors, preview, invoice, defaultCurrency, vanWarehouseIds, saving, blocked, onChange }) {
  const damaged = form.condition === "DAMAGED";
  const fromVan = !damaged && Boolean(invoice?.warehouseId) && vanWarehouseIds.includes(invoice.warehouseId);
  const damagedRefund = damaged && Number(form.refundAmount) > 0;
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
      {damagedRefund && (
        <Alert type="warning" className="mb-4">
          {DAMAGED_REFUND_HINT}
        </Alert>
      )}
      <TotalsBox
        subTotal={preview.subTotal}
        discountValue={preview.discountValue}
        discountPercent={invoice?.discountPercent}
        taxValue={preview.taxValue}
        taxPercent={preview.taxPercent}
        taxes={preview.taxes}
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
