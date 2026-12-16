// Usage:
//   if (branches.length === 0) return <EmptyState message="لا توجد فروع بعد" action={<Button onClick={openAdd}>إضافة فرع</Button>} />;
//   Good news (a report with nothing to warn about, e.g. "مفيش أصناف وصلت لحد الطلب ✓"): tone="success" (green).
import { CheckCircle2, Inbox } from "lucide-react";

const TONES = {
  neutral: { box: "border-slate-300 bg-surface", text: "text-slate-500", Icon: Inbox, icon: "text-slate-400" },
  success: { box: "border-green-200 bg-green-50", text: "text-green-700", Icon: CheckCircle2, icon: "text-green-600" },
};

function EmptyState({ message = "لا توجد بيانات لعرضها", action, tone = "neutral" }) {
  const { box, text, Icon, icon } = TONES[tone];
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-card border border-dashed px-4 py-12 text-center ${box}`}>
      <Icon size={32} className={icon} />
      <p className={`text-sm ${text}`}>{message}</p>
      {action}
    </div>
  );
}

export default EmptyState;
