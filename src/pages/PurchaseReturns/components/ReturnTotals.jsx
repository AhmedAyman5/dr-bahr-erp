// The totals of the return form (a live preview) + "المبلغ المسترد نقدًا" (≥ 0, ≤ the preview net; empty = 0):
// - linked: the invoice's discount SHARE and the invoice lines' rates (read only, "من الفاتورة"), amounts in the
//   invoice's currency;
// - not linked: the discount input (نسبة % / مبلغ), like an invoice (the rates are on the lines).
// Both: «الضريبة» = the preview's one rate or «متعددة» + its taxes table (Week 9).
// onChange(changes) = ReturnEditor's changeHeader.
import TotalsBox from "../../../components/documents/TotalsBox";

const REFUND_HINT = "اتركه 0 لو سيُخصم المرتجع من حساب المورد";

function ReturnTotals({ form, errors, preview, invoice, defaultCurrency, saving, blocked, onChange }) {
  const refundRow = {
    key: "refund",
    label: "المبلغ المسترد نقدًا",
    input: {
      value: form.refundAmount,
      onChange: (refundAmount) => onChange({ refundAmount }),
      error: errors.refundAmount,
      disabled: saving || blocked,
      hint: REFUND_HINT,
    },
  };

  if (form.kind === "linked") {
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
        taxPercent={preview.taxPercent}
        taxes={preview.taxes}
        netTotal={preview.netTotal}
        preview
        ratesNote="من الفاتورة"
        extraRows={[refundRow]}
        currencyCaption={currencyCaption}
      />
    );
  }

  return (
    <TotalsBox
      subTotal={preview.subTotal}
      discountValue={preview.discountValue}
      taxValue={preview.taxValue}
      netTotal={preview.netTotal}
      taxPercent={preview.taxPercent}
      taxes={preview.taxes}
      editor={{
        discountType: form.discountType,
        discount: form.discount,
        errors: { discount: errors.discount },
        disabled: saving,
        onDiscountTypeChange: (discountType) => onChange({ discountType, discount: "0" }),
        onDiscountChange: (discount) => onChange({ discount }),
      }}
      extraRows={[refundRow]}
    />
  );
}

export default ReturnTotals;
