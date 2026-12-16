// A balance in a table cell (customers, suppliers, accounts), all visible — no tooltip:
//   line 1: the amount WITHOUT its sign + a small "مدين" / "دائن" badge
//   line 2: the plain meaning in small gray text, e.g. "على العميل لنا" (none for an account)
// 0 → "0.00" with no badge. Each side has its own solid color so they are told apart at a glance:
// مدين = the debit token, دائن = the credit token (index.css: sky-700 in every theme and the print, ≥ 4.5:1 with white /
// violet-600; «بنفسجي ليلي» has a rose credit, the print keeps violet), white bold text (reserved for debit / credit only). Never red / green: debit / credit is a
// direction, not good or bad.
//
// Usage (a DataTable column):
//   { key: "openingBalance", label: "الرصيد الافتتاحي",
//     render: (row) => <BalanceCell value={row.openingBalance} party="customer" /> }
//   An account (the side depends on its type, see getBalanceSide):
//   <BalanceCell value={account.balance} party="account" accountType={account.type} />
//   showMeaning={false} hides the gray meaning line (a statement's running balance: one line per row; the header
//   of the statement says the meaning once). large = a bigger amount (the balance at the top of a statement).
import { formatMoney } from "../../utils/format";
import { getBalanceSide } from "../../utils/labels";

const BADGE_COLORS = {
  مدين: "bg-debit text-white",
  دائن: "bg-credit text-white",
};

function BalanceCell({ value, party, accountType, showMeaning = true, large = false }) {
  const side = getBalanceSide(value, party, accountType);

  return (
    <div>
      <div className="flex items-center gap-2">
        <span dir="ltr" className={large ? "text-xl font-bold" : "text-sm font-semibold"}>
          {formatMoney(Math.abs(Number(value)))}
        </span>
        {side && (
          <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${BADGE_COLORS[side.label]}`}>
            {side.label}
          </span>
        )}
      </div>
      {showMeaning && side?.meaning && <p className="mt-0.5 text-xs text-slate-500">{side.meaning}</p>}
    </div>
  );
}

export default BalanceCell;
