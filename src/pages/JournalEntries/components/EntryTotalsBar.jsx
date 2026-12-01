// The live totals under the lines of the manual entry form: إجمالي المدين · إجمالي الدائن · الفرق + the state:
// green "متوازن ✓" (equal and > 0), amber "غير متوازن: الفرق …" (different), gray "—" (nothing typed).
// totals = entryForm.getTotals(lines) (whole CENTS: no float errors). The server checks the balance again on save.
import { formatMoney } from "../../../utils/format";

function money(cents) {
  return (
    <span dir="ltr" className="font-semibold text-slate-900">
      {formatMoney(cents / 100)}
    </span>
  );
}

function BalanceState({ debitCents, creditCents, differenceCents }) {
  if (debitCents === 0 && creditCents === 0) return <span className="text-slate-500">—</span>;
  if (differenceCents === 0) {
    return (
      <span className="rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-sm font-medium text-green-700">
        متوازن ✓
      </span>
    );
  }
  return (
    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-sm font-medium text-amber-700">
      غير متوازن: الفرق <span dir="ltr">{formatMoney(Math.abs(differenceCents) / 100)}</span>
    </span>
  );
}

function EntryTotalsBar({ totals }) {
  return (
    <div
      data-testid="entry-totals"
      className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
    >
      <span>إجمالي المدين: {money(totals.debitCents)}</span>
      <span>إجمالي الدائن: {money(totals.creditCents)}</span>
      <span>الفرق: {money(Math.abs(totals.differenceCents))}</span>
      <span className="ms-auto" role="status">
        <BalanceState {...totals} />
      </span>
    </div>
  );
}

export default EntryTotalsBar;
