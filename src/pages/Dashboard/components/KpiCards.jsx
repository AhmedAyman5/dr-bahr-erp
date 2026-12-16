// The Dashboard's top row: مبيعات النهارده · مبيعات الشهر · 🔒 مجمل الربح (ONLY when the answer has "profit": cost.view)
// · الخزن (ONLY when it has "money": reports.daily). A card the answer has no key for is NOT drawn (never a "0").
// Every amount is the server's string; sales are before tax (the small "قبل الضريبة" note).
// Prompt 103: each card has a big IconBadge (xl) and a light tint of its MEANING color (utils/sectionColors.js):
// the sales cards emerald, مجمل الربح gold ("profit"), الخزن blue ("money": the same as the «الخزن والفلوس» card).
// The amounts stay dark and big (profit keeps its green / red).
import { ReceiptText, TrendingUp, Coins, Wallet } from "lucide-react";
import IconBadge from "../../../components/ui/IconBadge";
import { dayToText } from "../../../utils/dates";
import { formatCount, formatMoney } from "../../../utils/format";
import { tintStyle } from "../../../utils/sectionColors";
import { dayWord, isNonZero, shortDay } from "../dashboardRows";

function Money({ value }) {
  return <span dir="ltr">{formatMoney(value)}</span>;
}

// tone = the big amount's color class (profit: green / red). icon + color = the badge and the card's tint.
function KpiCard({ title, amount, icon, color, tone = "text-slate-900", children }) {
  return (
    <section aria-label={title} className="rounded-card border shadow-card p-4" style={tintStyle(color, 7)}>
      <div className="flex items-center gap-3">
        <IconBadge icon={icon} color={color} size="xl" />
        <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
      </div>
      <p className={`mt-3 text-2xl font-bold ${tone}`}>
        <Money value={amount} />
      </p>
      <div className="mt-1 space-y-0.5 text-xs text-slate-600">{children}</div>
    </section>
  );
}

// grossProfit green when ≥ 0, red when < 0 (selling below cost is allowed). green-800: green-700 is under 4.5:1 for
// the small "الشهر" line on the tinted card.
function profitTone(value) {
  return Number(value) < 0 ? "text-red-700" : "text-green-800";
}

function KpiCards({ data, today }) {
  const day = dayWord(data.date, today);
  const { month } = data;

  return (
    <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard title={`مبيعات ${day}`} amount={data.today.netSales} icon={ReceiptText} color="sales">
        <p>قبل الضريبة</p>
        <p>
          {formatCount(data.today.invoicesCount, "فاتورة", "فواتير")} · بالضريبة <Money value={data.today.totalWithTax} />
        </p>
        {isNonZero(data.today.returnsAmount) && (
          <p>
            مرتجعات <Money value={data.today.returnsAmount} />
          </p>
        )}
      </KpiCard>

      <KpiCard title="مبيعات الشهر" amount={month.netSales} icon={TrendingUp} color="sales">
        <p>قبل الضريبة</p>
        <p title={`${dayToText(month.from)} – ${dayToText(month.to)}`}>
          من {shortDay(month.from)} لـ {shortDay(month.to)}
        </p>
      </KpiCard>

      {data.profit && (
        <KpiCard
          title="مجمل الربح"
          amount={data.profit.today.grossProfit}
          icon={Coins}
          color="profit"
          tone={profitTone(data.profit.today.grossProfit)}
        >
          <p>{day} · قبل الضريبة</p>
          <p>
            الشهر:{" "}
            <span className={`font-semibold ${profitTone(data.profit.month.grossProfit)}`}>
              <Money value={data.profit.month.grossProfit} />
            </span>
          </p>
        </KpiCard>
      )}

      {data.money && (
        <KpiCard title="الخزن" amount={data.money.cashTotal} icon={Wallet} color="money">
          <p>إجمالي رصيد الخزن والبنوك لحد آخر {day}</p>
        </KpiCard>
      )}
    </div>
  );
}

export default KpiCards;
