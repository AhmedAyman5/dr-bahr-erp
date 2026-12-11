// The live lines under the cash transfer form (a PREVIEW, integer cents: cashTransferHelpers.getTransferPreview):
//   هيتخصم من «بنك مصر»: 505.00  (المبلغ 500.00 + رسوم بنكية 5.00)
//   هيدخل «الخزنة الرئيسية»: 500.00
//   الرسوم بتتسجل على «مصروفات بنكية»
//   رصيد «بنك مصر» دلوقتي 5,000.00 ← بعد الترحيل 4,495.00   (amber when it goes below 0: a warning only)
// Nothing is moved before ترحيل (the details page). preview null (accounts / amount not chosen yet) → a gray hint.
import { formatMoney } from "../../../utils/format";

function Money({ value }) {
  return (
    <span dir="ltr" className="font-semibold text-slate-900">
      {formatMoney(value)}
    </span>
  );
}

function TransferPreview({ preview }) {
  if (!preview) {
    return <p className="mt-4 text-sm text-slate-500">اختار «من» و«إلى» واكتب المبلغ، وهتشوف هنا هيتخصم كام وهيدخل كام.</p>;
  }
  const hasFee = Number(preview.fee) > 0;
  const negative = preview.balanceAfter !== null && Number(preview.balanceAfter) < 0;
  return (
    <div className="mt-4 space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700" aria-live="polite">
      <p>
        هيتخصم من «{preview.from.name}»: <Money value={preview.out} />
        {hasFee && (
          <span className="text-slate-500">
            {" "}
            (المبلغ <span dir="ltr">{formatMoney(preview.in)}</span> + رسوم بنكية{" "}
            <span dir="ltr">{formatMoney(preview.fee)}</span>)
          </span>
        )}
      </p>
      <p>
        هيدخل «{preview.to.name}»: <Money value={preview.in} />
      </p>
      {hasFee && <p className="text-slate-500">الرسوم بتتسجل على «مصروفات بنكية».</p>}
      {preview.balanceAfter !== null && (
        <p className={negative ? "text-amber-700" : "text-slate-500"}>
          رصيد «{preview.from.name}» دلوقتي <span dir="ltr">{formatMoney(preview.from.balance)}</span> ← بعد الترحيل{" "}
          <span dir="ltr">{formatMoney(preview.balanceAfter)}</span>
          {negative && " (هيبقى بالسالب)"}
        </p>
      )}
      <p className="text-xs text-slate-500">ده حساب مبدئي: الفلوس مش بتتحرك غير لما تضغط «ترحيل».</p>
    </div>
  );
}

export default TransferPreview;
