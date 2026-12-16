// The Dashboard's top row: مبيعات النهارده · مبيعات الشهر · 🔒 مجمل الربح (ONLY when the answer has "profit": cost.view)
// · الخزن (ONLY when it has "money": reports.daily). A card the answer has no key for is NOT drawn (never a "0").
// Every amount is the server's string; sales are before tax (the small "قبل الضريبة" note).
import { dayToText } from "../../../utils/dates";
import { formatCount, formatMoney } from "../../../utils/format";
import { dayWord, isNonZero, shortDay } from "../dashboardRows";

function Money({ value }) {
  return <span dir="ltr">{formatMoney(value)}</span>;
}

// tone = the big amount's color class (profit: green / red).
function KpiCard({ title, amount, tone = "text-slate-900", children }) {
  return (
    <section aria-label={title} className="rounded-card border border-surface-border bg-surface shadow-card p-4">
      <h2 className="text-sm font-semibold text-slate-700">{title}</h2>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>
        <Money value={amount} />
      </p>
      <div className="mt-1 space-y-0.5 text-xs text-slate-500">{children}</div>
    </section>
  );
}

// grossProfit green when ≥ 0, red when < 0 (selling below cost is allowed).
function profitTone(value) {
  return Number(value) < 0 ? "text-red-700" : "text-green-700";
}

function KpiCards({ data, today }) {
  const day = dayWord(data.date, today);
  const { month } = data;

  return (
    <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard title={`مبيعات ${day}`} amount={data.today.netSales}>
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

      <KpiCard title="مبيعات الشهر" amount={month.netSales}>
        <p>قبل الضريبة</p>
        <p title={`${dayToText(month.from)} – ${dayToText(month.to)}`}>
          من {shortDay(month.from)} لـ {shortDay(month.to)}
        </p>
      </KpiCard>

      {data.profit && (
        <KpiCard title="مجمل الربح" amount={data.profit.today.grossProfit} tone={profitTone(data.profit.today.grossProfit)}>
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
        <KpiCard title="الخزن" amount={data.money.cashTotal}>
          <p>إجمالي رصيد الخزن والبنوك لحد آخر {day}</p>
        </KpiCard>
      )}
    </div>
  );
}

export default KpiCards;
