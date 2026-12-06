// Under the customer / supplier of a voucher form: its CURRENT balance and the balance after this voucher (a live
// preview, integer cents: voucherFormHelpers.getBalancePreview). Nothing for an ACCOUNT party.
//   receipt: a customer's balance goes down, a supplier's goes up · payment: the other way round.
// The final balance is the server's, when the voucher is posted.
import BalanceCell from "../../../components/ui/BalanceCell";
import { getBalancePreview } from "../voucherFormHelpers";

// party = the chosen customer / supplier record (with "balance"); kind = "customer" | "supplier".
function PartyBalancePreview({ party, kind, amount, sign }) {
  if (!party) return null;
  const preview = getBalancePreview(party.balance, amount, sign);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3" data-testid="party-balance-preview">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">الرصيد الحالي</p>
          <BalanceCell value={preview.before} party={kind} />
        </div>
        {preview.after !== null && (
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">الرصيد بعد السند</p>
            <BalanceCell value={preview.after} party={kind} />
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">معاينة — الرصيد النهائي يحسبه الخادم عند الترحيل</p>
    </div>
  );
}

export default PartyBalancePreview;
