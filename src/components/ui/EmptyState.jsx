// Usage:
//   if (branches.length === 0) return <EmptyState message="لا توجد فروع بعد" action={<Button onClick={openAdd}>إضافة فرع</Button>} />;
//   Good news (a report with nothing to warn about, e.g. "مفيش أصناف وصلت لحد الطلب ✓"): tone="success" (green).
// Look (prompt 103): a big colored icon (IconBadge xl) in a dashed box tinted with the same color: neutral = the
// current page's section color (utils/sectionColors.js) + an inbox, success = green + a check. In print the icon is
// hidden and the box plain.
import { useLocation } from "react-router-dom";
import { CircleCheck, Inbox } from "lucide-react";
import { getPageBadge, tintStyle } from "../../utils/sectionColors";
import IconBadge from "./IconBadge";

const TONES = {
  // slate-600: slate-500 is under 4.5:1 on the tint in «فاتح كلاسيك».
  neutral: { text: "text-slate-600", Icon: Inbox },
  success: { text: "text-green-700", Icon: CircleCheck },
};

function EmptyState({ message = "لا توجد بيانات لعرضها", action, tone = "neutral" }) {
  const { pathname } = useLocation();
  const { text, Icon } = TONES[tone];
  const color = tone === "success" ? "success" : (getPageBadge(pathname)?.color ?? "primary");
  // The tint is a screen style: print:… classes win over it only with !important (print:bg-transparent!).
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed px-4 py-12 text-center print:border-slate-300! print:bg-transparent!"
      style={tintStyle(color, 6, 45)}
    >
      <IconBadge icon={Icon} color={color} size="xl" shape="circle" />
      <p className={`text-sm ${text}`}>{message}</p>
      {action}
    </div>
  );
}

export default EmptyState;
