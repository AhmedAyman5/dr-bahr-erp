// "الخزن والفلوس" (only when the answer has "money": reports.daily): every cash account's balance, then إجمالي الخزن
// (bold), لينا عند العملاء, علينا للموردين — the server's strings, up to the END of the chosen day (a minus kept, ltr).
import { Wallet } from "lucide-react";
import Button from "../../../components/ui/Button";
import { formatMoney } from "../../../utils/format";
import DashboardCard from "./DashboardCard";

function MoneyRow({ label, value, strong = false }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1.5 text-sm ${strong ? "font-bold text-slate-900" : ""}`}>
      <dt className={strong ? "" : "text-slate-600"}>{label}</dt>
      <dd dir="ltr" className={`whitespace-nowrap ${strong ? "" : "font-semibold text-slate-900"}`}>
        {formatMoney(value)}
      </dd>
    </div>
  );
}

function MoneyCard({ money }) {
  return (
    <DashboardCard
      title="الخزن والفلوس"
      note="لحد آخر اليوم المختار"
      icon={Wallet}
      color="money"
      action={
        <Button to="/reports/daily" variant="ghost" size="sm">
          التقرير اليومي
        </Button>
      }
    >
      <dl>
        {money.cash.length === 0 && <p className="py-1.5 text-sm text-slate-600">مفيش حركة على الخزن</p>}
        {money.cash.map((account) => (
          <MoneyRow key={account.accountId} label={account.name} value={account.balance} />
        ))}
        <div className="mt-1 border-t border-slate-200 pt-1">
          <MoneyRow label="إجمالي الخزن" value={money.cashTotal} strong />
        </div>
        <div className="mt-1 border-t border-slate-200 pt-1">
          <MoneyRow label="لينا عند العملاء" value={money.receivables} />
          <MoneyRow label="علينا للموردين" value={money.payables} />
        </div>
      </dl>
    </DashboardCard>
  );
}

export default MoneyCard;
