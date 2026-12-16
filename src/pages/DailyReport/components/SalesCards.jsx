// "المبيعات" of the daily report: 4 cards (بيع نقدي · بيع آجل · مرتجعات البيع · صافي المبيعات) with the server's
// amounts (before tax, + the tax and the total with tax), then 🔒 a full-width "الربح" card ONLY when profitShown
// (cost.view AND the cost keys are in the answer; nothing at all otherwise). Nothing is summed here.
// Each card is a region named by its title (screen readers + tests).
import { ReceiptText } from "lucide-react";
import CardTitle from "../../../components/ui/CardTitle";
import { formatCount, formatMoney } from "../../../utils/format";

function Money({ value }) {
  return <span dir="ltr">{formatMoney(value)}</span>;
}

function SmallLine({ label, value }) {
  return (
    <p className="flex justify-between gap-2 text-sm">
      <span className="text-slate-600">{label}</span>
      <span className="font-medium text-slate-800">
        <Money value={value} />
      </span>
    </p>
  );
}

// count = "N فاتورة" / "N مرتجع" (none for the net). emphasized = the net card.
function SalesCard({ title, part, countText, paid = false, emphasized = false }) {
  const box = emphasized ? "border-primary bg-primary-soft" : "border-surface-border bg-surface";
  return (
    <section aria-label={title} className={`rounded-card border p-4 shadow-card ${box}`}>
      <h3 className={`text-sm font-semibold ${emphasized ? "text-primary" : "text-slate-700"}`}>{title}</h3>
      <p className={`mt-1 text-2xl font-bold ${emphasized ? "text-primary" : "text-slate-900"}`}>
        <Money value={part.amount} />
      </p>
      <p className="text-xs text-slate-600">
        قبل الضريبة{countText && <> · {countText}</>}
      </p>
      <div className="mt-3 space-y-1 border-t border-slate-200 pt-2">
        <SmallLine label="بالضريبة" value={part.totalWithTax} />
        <SmallLine label="الضريبة" value={part.taxValue} />
        {paid && <SmallLine label="المدفوع منه" value={part.paidAmount} />}
      </div>
    </section>
  );
}

function ProfitItem({ label, children }) {
  return (
    <div>
      <p className="text-xs text-slate-600">{label}</p>
      <p className="mt-0.5 text-lg font-bold">{children}</p>
    </div>
  );
}

// grossProfit / grossMargin green when ≥ 0, red when < 0 (selling below cost is allowed).
function ProfitCard({ profit }) {
  const profitClass = Number(profit.grossProfit) < 0 ? "text-red-700" : "text-green-800";
  return (
    <section aria-label="الربح" className="rounded-card border border-surface-border bg-surface shadow-card p-4 sm:col-span-2 lg:col-span-4">
      <h3 className="mb-2 text-sm font-semibold text-slate-700">الربح</h3>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <ProfitItem label="صافي المبيعات">
          <span className="text-slate-900">
            <Money value={profit.netSales} />
          </span>
        </ProfitItem>
        <ProfitItem label="التكلفة">
          <span className="text-slate-900">
            <Money value={profit.totalCost} />
          </span>
        </ProfitItem>
        <ProfitItem label="مجمل الربح">
          <span className={profitClass}>
            <Money value={profit.grossProfit} />
          </span>
        </ProfitItem>
        <ProfitItem label="نسبة الربح">
          <span dir="ltr" className={profitClass}>
            {profit.grossMargin}%
          </span>
        </ProfitItem>
      </div>
      <p className="mt-3 text-xs text-slate-500">مجمل الربح = صافي المبيعات (قبل الضريبة) − تكلفة البضاعة المباعة</p>
    </section>
  );
}

function SalesCards({ sales, profit, profitShown }) {
  return (
    <section className="mb-6">
      <CardTitle icon={ReceiptText} className="mb-3">
        المبيعات
      </CardTitle>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SalesCard title="بيع نقدي" part={sales.cash} countText={formatCount(sales.cash.count, "فاتورة", "فواتير")} />
        <SalesCard title="بيع آجل" part={sales.credit} countText={formatCount(sales.credit.count, "فاتورة", "فواتير")} paid />
        <SalesCard title="مرتجعات البيع" part={sales.returns} countText={formatCount(sales.returns.count, "مرتجع", "مرتجعات")} />
        <SalesCard title="صافي المبيعات" part={sales.net} emphasized />
        {profitShown && <ProfitCard profit={profit} />}
      </div>
    </section>
  );
}

export default SalesCards;
