// The shortcut links of an OPEN vehicle day (week7flow §11.4, decision 12): each opens the screen where that part of
// the day is made (each document is posted on its own screen: a DRAFT is not in the summary). A Button `to` renders
// nothing without that screen's permission.
// Pre-filled (the forms that read the query string; the date = the day's):
//   عهدة الصبح → a new payment voucher: party «حساب آخر» = the van's custody, the day's branch + date
//   تحصيل     → a new receipt voucher: the cash box = the van's custody, the day's branch + date
//   بنزين     → a new vehicle expense: the van, «بنزين / سولار», paid from its custody, the date
// Plain links (those forms read no query string): تحميل / تفريغ (a new stock transfer), بيع (a new sales invoice),
// جرد (the counts list: «فتح جرد جديد» is there).
// vehicle = GET /vehicles/:id (custodyAccountId) or null (no vehicles.view: the vouchers lose the custody prefill).
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Fuel, HandCoins, ReceiptText, Wallet } from "lucide-react";
import Button from "../../../components/ui/Button";
import CardTitle from "../../../components/ui/CardTitle";
import { toDay } from "../../../utils/dates";

function link(path, params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
  return query.toString() ? `${path}?${query}` : path;
}

function DayShortcuts({ day, vehicle }) {
  const date = toDay(day.dayDate);
  const custodyId = vehicle?.custodyAccountId ?? "";
  const shortcuts = [
    {
      key: "custody",
      label: "عهدة الصبح",
      icon: Wallet,
      to: link("/payment-vouchers/new", { account: custodyId, branch: day.branchId, date }),
    },
    { key: "load", label: "تحميل", icon: ArrowDownToLine, to: "/stock-transfers/new" },
    { key: "sell", label: "بيع", icon: ReceiptText, to: "/sales-invoices/new" },
    {
      key: "collect",
      label: "تحصيل",
      icon: HandCoins,
      to: link("/receipt-vouchers/new", { cash: custodyId, branch: day.branchId, date }),
    },
    {
      key: "fuel",
      label: "بنزين",
      icon: Fuel,
      to: link("/vehicle-expenses/new", { vehicle: day.vehicleId, type: "FUEL", cash: custodyId, date }),
    },
    { key: "count", label: "جرد", icon: ClipboardCheck, to: "/stock-counts" },
    { key: "unload", label: "تفريغ", icon: ArrowUpFromLine, to: "/stock-transfers/new" },
  ];

  return (
    <section aria-label="اختصارات اليوم" className="mb-4 rounded-card border border-surface-border bg-surface shadow-card p-4 print:hidden">
      <CardTitle className="mb-1">شغل اليوم</CardTitle>
      <p className="mb-3 text-xs text-slate-500">
        كل حاجة بتتعمل في صفحتها بتاريخ اليومية وبتترحّل هناك؛ الملخص هنا بيتحدّث لوحده (اضغط «تحديث»).
      </p>
      <div className="flex flex-wrap gap-2">
        {shortcuts.map(({ key, label, icon: Icon, to }) => (
          <Button key={key} variant="secondary" to={to}>
            <Icon size={16} />
            {label}
          </Button>
        ))}
      </div>
    </section>
  );
}

export default DayShortcuts;
